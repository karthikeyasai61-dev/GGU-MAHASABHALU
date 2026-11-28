import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, hasFirebaseAdminConfig } from "@/lib/firebase-admin";
import { demoFindByContact, demoGetRegistration } from "@/lib/demo-store";
import { lookupSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendBrevoEmail } from "@/lib/email";
import { normalizeLookupPhone } from "@/lib/utils";
import type { RegistrationDoc } from "@/lib/types";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkRateLimit(`pass-lookup:${ip}`, 30, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many lookup requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = lookupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a valid mobile number, email, or registration code" },
      { status: 400 }
    );
  }

  const code = parsed.data.code ? parsed.data.code.toUpperCase() : "";
  const contact = parsed.data.contact ? parsed.data.contact.trim() : "";

  let reg: RegistrationDoc | null = null;
  let photoDataUrl = "";

  if (!hasFirebaseAdminConfig() && process.env.NODE_ENV !== "production") {
    if (code) {
      const found = demoGetRegistration(code);
      if (found) {
        reg = found.registration;
        photoDataUrl = found.photoDataUrl;
      }
    } else if (contact) {
      const found = demoFindByContact(contact);
      if (found) {
        reg = found.registration;
        photoDataUrl = found.photoDataUrl;
      }
    }
  } else {
    let db;
    try {
      db = getAdminDb();
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Firebase Admin is not configured. Set credentials in .env.local.",
        },
        { status: 503 }
      );
    }

    if (code) {
      const regSnap = await db.collection("registrations").doc(code).get();
      if (regSnap.exists && !regSnap.data()?.deleted) {
        reg = regSnap.data() as RegistrationDoc;
      }
    } else if (contact) {
      const lower = contact.toLowerCase();
      const digits = normalizeLookupPhone(contact).replace(/^\+/, "");
      if (lower.includes("@")) {
        const snap = await db
          .collection("registrations")
          .where("deleted", "==", false)
          .where("email", "==", lower)
          .limit(1)
          .get();
        if (!snap.empty) reg = snap.docs[0].data() as RegistrationDoc;
      } else if (digits.length >= 6) {
        // Try exact phoneDigits or with default +91 prefix
        const candidates = [digits, digits.length === 10 ? `91${digits}` : digits];
        for (const cand of candidates) {
          const snap = await db
            .collection("registrations")
            .where("deleted", "==", false)
            .where("phoneDigits", "==", cand)
            .limit(1)
            .get();
          if (!snap.empty) {
            reg = snap.docs[0].data() as RegistrationDoc;
            break;
          }
        }
      }
    }

    if (reg) {
      const photoSnap = await db.collection("photos").doc(reg.code).get();
      photoDataUrl = photoSnap.exists ? (photoSnap.data()?.dataUrl as string) : "";
    }
  }

  if (!reg) {
    return NextResponse.json({ error: "Registration not found" }, { status: 404 });
  }

  // If code was provided directly, verify token OR matching contact
  if (code) {
    let authorized = false;
    if (parsed.data.token && parsed.data.token === reg.qrToken) {
      authorized = true;
    } else if (contact) {
      const lower = contact.toLowerCase();
      const digits = normalizeLookupPhone(contact).replace(/^\+/, "");
      if (reg.email && reg.email.toLowerCase() === lower) {
        authorized = true;
      } else if (
        reg.phoneDigits &&
        digits.length >= 6 &&
        (reg.phoneDigits === digits || reg.phoneDigits.endsWith(digits))
      ) {
        authorized = true;
      }
    }
    if (!authorized) {
      return NextResponse.json(
        { error: "Verification failed. Check your code and mobile/email." },
        { status: 403 }
      );
    }
  }

  // Optional: send pass code & link by email if requested
  let emailed = false;
  if (parsed.data.sendEmail && reg.email) {
    const res = await sendBrevoEmail({
      to: reg.email,
      name: reg.name,
      code: reg.code,
      category: reg.category,
      qrToken: reg.qrToken,
      linkOnly: true,
    });
    emailed = res.ok;
  }

  return NextResponse.json({
    emailed,
    registration: {
      code: reg.code,
      category: reg.category,
      qrToken: reg.qrToken,
      name: reg.name,
      email: reg.email,
      cardDetailsLine: reg.cardDetailsLine,
      cardFromLine: reg.cardFromLine,
      details: reg.details,
      emailStatus: reg.emailStatus,
      cardEmailSent: reg.cardEmailSent,
      downloadDates: reg.downloadDates || [],
      attendance: reg.attendance || {},
      createdAt: reg.createdAt,
    },
    photoDataUrl,
  });
}
