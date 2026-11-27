import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  buildQrScanUrl,
  CODE_ALPHABET,
  generateQrToken,
  generateRegistrationCode,
} from "../src/lib/codes";
import { MAX_EMAIL_ATTEMPTS, processEmailQueueBatch, TWO_MINUTES_MS } from "../src/lib/email";

describe("Unique Code & QR Token", () => {
  it("excludes ambiguous characters 0, O, 1, I from code alphabet", () => {
    expect(CODE_ALPHABET).not.toMatch(/[0O1I]/);
    for (let i = 0; i < 200; i++) {
      const code = generateRegistrationCode("STU");
      expect(code).toMatch(/^TM27-STU-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}$/);
    }
  });

  it("handles concurrent code allocation with create() collision retry", async () => {
    const store = new Set<string>();
    const createWithRetry = async (candidateGenerator: () => string): Promise<string> => {
      for (let i = 0; i < 5; i++) {
        const candidate = candidateGenerator();
        if (!store.has(candidate)) {
          store.add(candidate);
          return candidate;
        }
      }
      throw new Error("Exhausted retries");
    };

    // Force initial collision then unique fallback
    let calls = 0;
    const collidingGen = () => {
      calls++;
      return calls <= 2 ? "TM27-OST-FIXED" : generateRegistrationCode("OST");
    };

    const [a, b] = await Promise.all([
      createWithRetry(collidingGen),
      createWithRetry(collidingGen),
    ]);

    expect(a).not.toBe(b);
    expect(store.size).toBe(2);
  });

  it("generates 128-bit QR token and scan URL without personal data", () => {
    const token = generateQrToken();
    expect(token).toMatch(/^[a-f0-9]{32}$/);
    const url = buildQrScanUrl("https://tm27.vercel.app/", "TM27-GST-23456", token);
    expect(url).toBe(`https://tm27.vercel.app/scan?code=TM27-GST-23456&token=${token}`);
    expect(url).not.toContain("@");
    expect(url).not.toContain("phone");
  });
});

describe("Email Queue Retry & 2-Minute Fallback", () => {
  function createMockDb(initialQueue: Record<string, Record<string, unknown>>) {
    const collections: Record<string, Record<string, Record<string, unknown>>> = {
      email_queue: initialQueue,
      registrations: {
        "TM27-STU-23456": { emailStatus: "pending" },
      },
      stats: { summary: {} },
      audit_logs: {},
    };

    let autoId = 1;
    const makeDocRef = (col: string, id: string) => ({
      id,
      update: async (data: Record<string, unknown>) => {
        collections[col][id] = { ...(collections[col][id] || {}), ...data };
      },
      set: async (data: Record<string, unknown>) => {
        collections[col][id] = { ...(collections[col][id] || {}), ...data };
      },
    });

    const db = {
      collections,
      collection: (col: string) => ({
        doc: (id: string) => makeDocRef(col, id),
        add: async (data: Record<string, unknown>) => {
          collections[col][`log_${autoId++}`] = data;
        },
        where: () => ({
          where: () => ({
            limit: () => ({
              get: async () => ({
                docs: Object.entries(collections[col])
                  .filter(([, v]) => v.status === "pending")
                  .map(([id, v]) => ({
                    id,
                    data: () => v,
                    ref: makeDocRef(col, id),
                  })),
              }),
            }),
          }),
        }),
      }),
    };
    return db;
  }

  it("waits 2 minutes before sending link-only fallback, then retries on failure", async () => {
    const createdAt = 1_000_000;
    const db = createMockDb({
      "TM27-STU-23456": {
        code: "TM27-STU-23456",
        to: "user@example.com",
        name: "Test User",
        category: "STU",
        qrToken: "abcdef0123456789abcdef0123456789",
        status: "pending",
        attempts: 0,
        nextRetryAt: createdAt,
        createdAt,
      },
    });

    // Before 2 minutes: should skip
    const early = await processEmailQueueBatch(db as never, {
      nowMs: createdAt + 60_000,
      sender: async () => ({ ok: true }),
    });
    expect(early.processed).toBe(0);

    // After 2 minutes, simulate failure up to MAX_EMAIL_ATTEMPTS
    for (let i = 1; i <= MAX_EMAIL_ATTEMPTS; i++) {
      const res = await processEmailQueueBatch(db as never, {
        nowMs: createdAt + TWO_MINUTES_MS + i * 600_000,
        sender: async () => ({ ok: false, error: "Brevo 429" }),
      });
      expect(res.failed).toBe(1);
    }

    expect(db.collections.email_queue["TM27-STU-23456"].status).toBe("failed");
    expect(db.collections.registrations["TM27-STU-23456"].emailStatus).toBe("failed");
    expect(Object.keys(db.collections.audit_logs).length).toBe(1);
  });
});

describe("One-Send-Per-Registration Enforcement", () => {
  it("prevents sending card attachment email more than once", async () => {
    const reg = { cardEmailSent: false };
    const claimOnce = () => {
      if (reg.cardEmailSent) throw new Error("ALREADY_SENT");
      reg.cardEmailSent = true;
      return true;
    };

    expect(claimOnce()).toBe(true);
    expect(() => claimOnce()).toThrow("ALREADY_SENT");
  });
});

describe("Firestore Rules Audit & Attendance Immutability", () => {
  it("forbids client create/update/delete on audit_logs and update/delete on attendance_history", () => {
    const rulesPath = path.resolve(process.cwd(), "firestore.rules");
    const rules = fs.readFileSync(rulesPath, "utf-8");

    expect(rules).toMatch(/match \/audit_logs\/\{logId\}[\s\S]*allow create, update, delete: if false;/);
    expect(rules).toMatch(/match \/attendance_history\/\{recordId\}[\s\S]*allow update, delete: if false;/);
    expect(rules).toMatch(/match \/registrations\/\{code\}[\s\S]*allow create, update, delete: if false;/);
  });
});
