import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, hasFirebaseAdminConfig } from "@/lib/firebase-admin";
import { demoGetRegistration, demoMarkCardEmailSent } from "@/lib/demo-store";
import { sendBrevoEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import type { RegistrationDoc } from "@/lib/types";

const MAX_PNG_BYTES = 400 * 1024; // 400 KB

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkRateLimit(`send-card:${ip}`, 20, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
  }

  const code = String(formData.get("code") || "").trim().toUpperCase();
  const token = String(formData.get("token") || "").trim();
  const file = formData.get("file");

  if (!code || !token || !(file instanceof File)) {
    return NextResponse.json({ error: "Missing code, token, or PNG file" }, { status: 400 });
  }

  if (file.type !== "image/png") {
    return NextResponse.json({ error: "Only image/png is accepted" }, { status: 415 });
  }

  if (file.size === 0 || file.size > MAX_PNG_BYTES) {
    return NextResponse.json(
      { error: "PNG must be between 1 byte and 400 KB" },
      { status: 413 }
    );
  }

  if (!hasFirebaseAdminConfig() && process.env.NODE_ENV !== "production") {
    const found = demoGetRegistration(code);
    if (!found) return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    if (found.registration.qrToken !== token) {
      return NextResponse.json({ error: "Invalid token" }, { status: 403 });
    }
    if (!found.registration.email) {
      return NextResponse.json({ error: "No email address on registration" }, { status: 400 });
    }
    const status = demoMarkCardEmailSent(code);
    if (status === "already_sent") {
      return NextResponse.json({ error: "Already sent" }, { status: 409 });
    }
    const arrayBuffer = await file.arrayBuffer();
    const pngBase64 = Buffer.from(arrayBuffer).toString("base64");
    const emailRes = await sendBrevoEmail({
      to: found.registration.email,
      name: found.registration.name,
      code: found.registration.code,
      category: found.registration.category,
      qrToken: found.registration.qrToken,
      pngBase64,
      linkOnly: false,
    });
    return NextResponse.json({ ok: true, status: emailRes.ok ? "sent" : "demo_saved" });
  }

  const db = getAdminDb();
  const regRef = db.collection("registrations").doc(code);

  // Atomically verify token and claim one-send-per-registration
  let regData: RegistrationDoc | null = null;
  try {
    regData = await db.runTransaction(async (tx) => {
      const snap = await tx.get(regRef);
      if (!snap.exists) {
        throw new Error("NOT_FOUND");
      }
      const data = snap.data() as RegistrationDoc;
      if (data.deleted) throw new Error("NOT_FOUND");
      if (data.qrToken !== token) throw new Error("FORBIDDEN");
      if (!data.email) throw new Error("NO_EMAIL");
      if (data.cardEmailSent) throw new Error("ALREADY_SENT");

      tx.update(regRef, {
        cardEmailSent: true,
        updatedAt: new Date().toISOString(),
      });
      return data;
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Invalid token" }, { status: 403 });
    }
    if (msg === "NO_EMAIL") {
      return NextResponse.json({ error: "No email address on registration" }, { status: 400 });
    }
    if (msg === "ALREADY_SENT") {
      return NextResponse.json(
        { error: "Card email has already been sent for this registration" },
        { status: 409 }
      );
    }
    throw err;
  }

  const arrayBuffer = await file.arrayBuffer();
  const pngBase64 = Buffer.from(arrayBuffer).toString("base64");

  const emailRes = await sendBrevoEmail({
    to: regData.email!,
    name: regData.name,
    code: regData.code,
    category: regData.category,
    qrToken: regData.qrToken,
    pngBase64,
    linkOnly: false,
  });

  const nowIso = new Date().toISOString();
  const nowMs = Date.now();

  if (emailRes.ok) {
    await regRef.update({ emailStatus: "sent", updatedAt: nowIso });
    await db
      .collection("email_queue")
      .doc(code)
      .set(
        { status: "sent", lastError: null, updatedAt: nowMs },
        { merge: true }
      );
    await db
      .collection("stats")
      .doc("summary")
      .set(
        {
          email: {
            sent: FieldValue.increment(1),
            pending: FieldValue.increment(-1),
          },
        },
        { merge: true }
      );
    await logAudit(db, {
      action: "email_sent",
      code,
      actor: "system:send-card",
      details: { to: regData.email, withAttachment: true },
    });
    return NextResponse.json({ ok: true, status: "sent" });
  } else {
    // Allow queue retry if Brevo failed
    await db
      .collection("email_queue")
      .doc(code)
      .set(
        {
          status: "pending",
          lastError: emailRes.error || "Send failed",
          nextRetryAt: nowMs + 60_000,
          updatedAt: nowMs,
        },
        { merge: true }
      );
    await logAudit(db, {
      action: "email_failed",
      code,
      actor: "system:send-card",
      details: { to: regData.email, error: emailRes.error },
    });
    return NextResponse.json(
      { ok: false, error: emailRes.error || "Email delivery failed; queued for retry" },
      { status: 502 }
    );
  }
}
