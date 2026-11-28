import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { EVENT_CONFIG } from "../../../../../event.config";
import { getAdminDb } from "@/lib/firebase-admin";
import { logAudit } from "@/lib/audit";
import { distanceMeters } from "@/lib/utils";
import type { RegistrationDoc } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const code = String(body?.code || "").trim().toUpperCase();
  const token = String(body?.token || "").trim();
  const lat = Number(body?.lat);
  const lng = Number(body?.lng);

  if (!code || !token || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json(
      { error: "Missing code, token, or valid GPS coordinates" },
      { status: 400 }
    );
  }

  const venue = EVENT_CONFIG.venue.coordinates;
  const dist = Math.round(distanceMeters(lat, lng, venue.lat, venue.lng));
  if (dist > venue.radiusMeters) {
    return NextResponse.json(
      {
        error: `You are ${dist}m away from ${EVENT_CONFIG.venue.name}. Please check in when you arrive at the venue (within ${venue.radiusMeters}m).`,
        distanceMeters: dist,
      },
      { status: 403 }
    );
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

  const regSnap = await db.collection("registrations").doc(code).get();
  if (!regSnap.exists) {
    return NextResponse.json({ error: "Registration not found" }, { status: 404 });
  }
  const reg = regSnap.data() as RegistrationDoc;
  if (reg.deleted) {
    return NextResponse.json({ error: "Registration not found" }, { status: 404 });
  }
  if (reg.qrToken !== token) {
    return NextResponse.json({ error: "Invalid pass token" }, { status: 403 });
  }

  const day = "day2";
  const historyId = `${day}_${code}`;
  const scannedAt = new Date().toISOString();

  try {
    await db.collection("attendance_history").doc(historyId).create({
      code,
      day,
      status: "present",
      scannedAt,
      scannedBy: "self-checkin:geo",
      distanceMeters: dist,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err: unknown) {
    const errCode = (err as { code?: number | string })?.code;
    if (errCode === 6 || errCode === "already-exists") {
      return NextResponse.json(
        { error: `Already marked attended for Day 2 (${code}).` },
        { status: 409 }
      );
    }
    throw err;
  }

  await regSnap.ref.update({
    "attendance.day2": {
      status: "present",
      scannedAt,
      scannedBy: "self-checkin:geo",
    },
    updatedAt: scannedAt,
  });

  await db
    .collection("stats")
    .doc("summary")
    .set(
      {
        attendance: { day2Present: FieldValue.increment(1) },
        updatedAt: scannedAt,
      },
      { merge: true }
    );

  await logAudit(db, {
    action: "scan",
    code,
    actor: "self-checkin:geo",
    details: { day: "day2", distanceMeters: dist, scannedAt },
  });

  return NextResponse.json({
    ok: true,
    day: "day2",
    status: "present",
    distanceMeters: dist,
  });
}
