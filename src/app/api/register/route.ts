import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, hasFirebaseAdminConfig } from "@/lib/firebase-admin";
import {
  demoCheckDuplicate,
  demoCreateRegistration,
} from "@/lib/demo-store";
import { registrationSchema } from "@/lib/validation";
import {
  buildCardLines,
  generateQrToken,
  generateRegistrationCode,
} from "@/lib/codes";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { normalizeLookupPhone } from "@/lib/utils";
import type { RegistrationDetails } from "@/lib/types";

const MAX_CODE_RETRIES = 5;

function extractDetails(input: ReturnType<typeof registrationSchema.parse>): RegistrationDetails {
  switch (input.category) {
    case "STU":
      return {
        rollNo: input.rollNo,
        branch: input.branch,
        year: input.year,
        section: input.section,
      };
    case "OST":
      return {
        college: input.college,
        branch: input.branch,
        year: input.year,
        city: input.city,
      };
    case "GST":
      return {
        role: input.role,
        designationOrOrg: input.designationOrOrg || undefined,
        city: input.city,
        country: input.country,
      };
    case "TCH":
      return {
        department: input.department,
        designation: input.designation,
      };
    case "OTC":
      return {
        college: input.college,
        department: input.department,
        designation: input.designation,
        city: input.city,
      };
    case "SCH":
      return {
        schoolName: input.schoolName,
        town: input.town,
        studentCount: input.studentCount,
        teacherCount: input.teacherCount,
      };
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkRateLimit(`register:${ip}`, 15, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const qrToken = generateQrToken();
  const { detailsLine, fromLine } = buildCardLines(input);
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();

  const cleanEmail = input.email ? input.email.trim().toLowerCase() : null;
  const rawPhone = input.phone ? `${input.countryCode || "+91"}${input.phone}` : null;
  const phoneDigits = rawPhone ? normalizeLookupPhone(rawPhone).replace(/^\+/, "") : null;

  const docBase = {
    category: input.category,
    qrToken,
    name: input.name,
    email: cleanEmail,
    phone: rawPhone,
    phoneDigits,
    countryCode: input.phone ? input.countryCode || "+91" : null,
    details: extractDetails(input),
    cardDetailsLine: detailsLine,
    cardFromLine: fromLine,
    emailStatus: (cleanEmail ? "pending" : "none") as "pending" | "none",
    cardEmailSent: false,
    downloadDates: [] as string[],
    attendance: {},
    deleted: false,
    deletedAt: null,
    deletedBy: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Local demo fallback when Firebase Admin credentials are not yet configured in dev
  if (!hasFirebaseAdminConfig() && process.env.NODE_ENV !== "production") {
    const dup = demoCheckDuplicate(phoneDigits, cleanEmail);
    if (dup === "phone") {
      return NextResponse.json(
        { error: "This mobile number is already registered. Duplicate registrations are not allowed." },
        { status: 409 }
      );
    }
    if (dup === "email") {
      return NextResponse.json(
        { error: "This email address is already registered. Duplicate registrations are not allowed." },
        { status: 409 }
      );
    }

    for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt++) {
      const candidate = generateRegistrationCode(input.category);
      if (
        demoCreateRegistration(
          candidate,
          { code: candidate, ...docBase },
          input.photoDataUrl || ""
        )
      ) {
        return NextResponse.json(
          { code: candidate, qrToken, category: input.category, name: input.name },
          { status: 201 }
        );
      }
    }
    return NextResponse.json({ error: "Could not allocate code" }, { status: 503 });
  }

  let db;
  try {
    db = getAdminDb();

    // Enforce unique phone and unique email atomically before creating registration
    if (phoneDigits) {
      try {
        await db.collection("unique_phones").doc(phoneDigits).create({
          createdAt: nowIso,
        });
      } catch (err: unknown) {
        const errCode = (err as { code?: number | string })?.code;
        if (errCode === 6 || errCode === "already-exists") {
          return NextResponse.json(
            { error: "This mobile number is already registered. Duplicate registrations are not allowed." },
            { status: 409 }
          );
        }
        throw err;
      }
    }

    if (cleanEmail) {
      try {
        await db.collection("unique_emails").doc(cleanEmail).create({
          createdAt: nowIso,
        });
      } catch (err: unknown) {
        if (phoneDigits) {
          await db.collection("unique_phones").doc(phoneDigits).delete().catch(() => {});
        }
        const errCode = (err as { code?: number | string })?.code;
        if (errCode === 6 || errCode === "already-exists") {
          return NextResponse.json(
            { error: "This email address is already registered. Duplicate registrations are not allowed." },
            { status: 409 }
          );
        }
        throw err;
      }
    }

    let createdCode: string | null = null;
    for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt++) {
      const candidate = generateRegistrationCode(input.category);
      try {
        await db
          .collection("registrations")
          .doc(candidate)
          .create({ code: candidate, ...docBase });
        createdCode = candidate;
        break;
      } catch (err: unknown) {
        const code = (err as { code?: number | string })?.code;
        if (code === 6 || code === "already-exists") {
          continue;
        }
        throw err;
      }
    }

    if (!createdCode) {
      return NextResponse.json(
        { error: "Could not allocate unique registration code. Please retry." },
        { status: 503 }
      );
    }

    if (input.photoDataUrl) {
      await db.collection("photos").doc(createdCode).set({
        code: createdCode,
        dataUrl: input.photoDataUrl,
        createdAt: nowIso,
      });
    }

    const statsUpdate: Record<string, unknown> = {
      totalRegistrations: FieldValue.increment(1),
      byCategory: { [input.category]: FieldValue.increment(1) },
      updatedAt: nowIso,
    };
    if (cleanEmail) {
      statsUpdate.email = { pending: FieldValue.increment(1) };
    }
    await db.collection("stats").doc("summary").set(statsUpdate, { merge: true });

    if (cleanEmail) {
      await db.collection("email_queue").doc(createdCode).set({
        code: createdCode,
        to: cleanEmail,
        name: input.name,
        category: input.category,
        qrToken,
        status: "pending",
        attempts: 0,
        lastError: null,
        nextRetryAt: nowMs + 2 * 60 * 1000,
        createdAt: nowMs,
        updatedAt: nowMs,
      });
    }

    await logAudit(db, {
      action: "registration",
      code: createdCode,
      actor: `public:${ip}`,
      details: {
        category: input.category,
        hasEmail: Boolean(cleanEmail),
        photoUploaded: Boolean(input.photoDataUrl),
      },
    });

    return NextResponse.json(
      {
        code: createdCode,
        qrToken,
        category: input.category,
        name: input.name,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Registration failed due to server/Firebase configuration error.",
      },
      { status: 500 }
    );
  }
}
