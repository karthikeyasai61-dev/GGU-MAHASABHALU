import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyBearerRole } from "@/lib/firebase-admin";
import { logAudit } from "@/lib/audit";
import type { RegistrationDoc } from "@/lib/types";

export async function GET(req: NextRequest) {
  const staff = await verifyBearerRole(req.headers.get("authorization"), "volunteer");
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const code = (req.nextUrl.searchParams.get("code") || "").trim().toUpperCase();
  const token = (req.nextUrl.searchParams.get("token") || "").trim();
  const day = req.nextUrl.searchParams.get("day") === "day2" ? "day2" : "day1";

  if (!code) {
    return NextResponse.json({ error: "Missing code" }, { status: 400 });
  }

  const db = getAdminDb();
  // Minimise reads: 1 registration read + 1 photo read
  const [regSnap, photoSnap] = await Promise.all([
    db.collection("registrations").doc(code).get(),
    db.collection("photos").doc(code).get(),
  ]);

  if (!regSnap.exists) {
    return NextResponse.json({ error: "Registration not found" }, { status: 404 });
  }

  const reg = regSnap.data() as RegistrationDoc;
  if (reg.deleted) {
    return NextResponse.json({ error: "Registration has been cancelled/deleted" }, { status: 404 });
  }

  if (token && token !== reg.qrToken) {
    return NextResponse.json({ error: "Invalid QR token" }, { status: 403 });
  }

  const existingDay = reg.attendance?.[day];
  const photoDataUrl = photoSnap.exists ? (photoSnap.data()?.dataUrl as string) : "";

  return NextResponse.json({
    registration: {
      code: reg.code,
      category: reg.category,
      name: reg.name,
      cardDetailsLine: reg.cardDetailsLine,
      cardFromLine: reg.cardFromLine,
      details: reg.details,
      alreadyScanned: existingDay?.status === "present",
      existingScan: existingDay || null,
    },
    photoDataUrl,
  });
}

export async function POST(req: NextRequest) {
  const staff = await verifyBearerRole(req.headers.get("authorization"), "volunteer");
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const code = String(body?.code || "").trim().toUpperCase();
  const day = body?.day === "day2" ? "day2" : "day1";
  const arrivedCount =
    typeof body?.arrivedCount === "number" && body.arrivedCount > 0
      ? Math.floor(body.arrivedCount)
      : undefined;
  const scannedAt = typeof body?.scannedAt === "string" ? body.scannedAt : new Date().toISOString();

  if (!code) {
    return NextResponse.json({ error: "Missing code" }, { status: 400 });
  }

  const db = getAdminDb();
  const historyId = `${day}_${code}`;

  try {
    // 1 immutable attendance write using create()
    await db.collection("attendance_history").doc(historyId).create({
      code,
      day,
      status: "present",
      arrivedCount: arrivedCount ?? null,
      scannedAt,
      scannedBy: staff.email,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err: unknown) {
    const errCode = (err as { code?: number | string })?.code;
    if (errCode === 6 || errCode === "already-exists") {
      return NextResponse.json(
        { error: `Duplicate scan: ${code} is already marked present for ${day.toUpperCase()}.` },
        { status: 409 }
      );
    }
    throw err;
  }

  const regRef = db.collection("registrations").doc(code);
  await regRef.update({
    [`attendance.${day}`]: {
      status: "present",
      scannedAt,
      scannedBy: staff.email,
      ...(arrivedCount !== undefined ? { arrivedCount } : {}),
    },
    updatedAt: new Date().toISOString(),
  });

  const statField = day === "day1" ? "day1Present" : "day2Present";
  await db
    .collection("stats")
    .doc("summary")
    .set(
      {
        attendance: {
          [statField]: FieldValue.increment(1),
        },
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

  await logAudit(db, {
    action: "scan",
    code,
    actor: staff.email,
    details: { day, arrivedCount: arrivedCount ?? null, scannedAt },
  });

  return NextResponse.json({ ok: true, code, day, status: "present" });
}
