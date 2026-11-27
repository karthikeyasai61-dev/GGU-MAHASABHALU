import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, hasFirebaseAdminConfig } from "@/lib/firebase-admin";
import { demoGetRegistration, demoRecordDownload } from "@/lib/demo-store";
import type { RegistrationDoc } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const code = String(body?.code || "").trim().toUpperCase();
  const token = String(body?.token || "").trim();

  if (!code || !token) {
    return NextResponse.json({ error: "Missing code or token" }, { status: 400 });
  }

  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

  if (!hasFirebaseAdminConfig() && process.env.NODE_ENV !== "production") {
    const found = demoGetRegistration(code);
    if (!found) return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    if (found.registration.qrToken !== token) {
      return NextResponse.json({ error: "Invalid token" }, { status: 403 });
    }
    const res = demoRecordDownload(code, today);
    if (!res.allowed) {
      return NextResponse.json({ error: res.error }, { status: 429 });
    }
    return NextResponse.json({ ok: true, date: today });
  }

  let db;
  try {
    db = getAdminDb();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database unavailable" },
      { status: 503 }
    );
  }

  const regRef = db.collection("registrations").doc(code);
  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(regRef);
      if (!snap.exists) throw new Error("NOT_FOUND");
      const reg = snap.data() as RegistrationDoc;
      if (reg.deleted) throw new Error("NOT_FOUND");
      if (reg.qrToken !== token) throw new Error("FORBIDDEN");
      if ((reg.downloadDates || []).includes(today)) {
        throw new Error("LIMIT_REACHED");
      }
      tx.update(regRef, {
        downloadDates: FieldValue.arrayUnion(today),
        updatedAt: new Date().toISOString(),
      });
    });
    return NextResponse.json({ ok: true, date: today });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Invalid token" }, { status: 403 });
    if (msg === "LIMIT_REACHED") {
      return NextResponse.json(
        { error: "Pass PNG already downloaded once today. Only 1 download per day is allowed." },
        { status: 429 }
      );
    }
    throw err;
  }
}
