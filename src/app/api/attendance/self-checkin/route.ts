import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { EVENT_CONFIG } from "../../../../../event.config";
import { getAdminDb } from "@/lib/firebase-admin";
import { logAudit } from "@/lib/audit";
import { distanceMeters } from "@/lib/utils";
import type { RegistrationDoc } from "@/lib/types";

function getCurrentIstDate(): string {
  // Format YYYY-MM-DD in Asia/Kolkata
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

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

  let db;
  try {
    db = getAdminDb();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database unavailable" },
      { status: 503 }
    );
  }

  const venueSnap = await db.collection("settings").doc("venue").get();
  const venueData = venueSnap.exists ? venueSnap.data() : null;
  const activeMode = venueData?.activeTestDay || "auto";

  let day: "day1" | "day2" | null = null;
  if (activeMode === "day1" || activeMode === "day2") {
    day = activeMode;
  } else {
    const todayIst = getCurrentIstDate();
    if (todayIst === EVENT_CONFIG.dates.day1.isoDate) day = "day1";
    else if (todayIst === EVENT_CONFIG.dates.day2.isoDate) day = "day2";
  }

  if (!day) {
    return NextResponse.json(
      { skipped: true, reason: "Auto check-in is only active on event days (or when test mode is enabled in Admin)." },
      { status: 200 }
    );
  }

  const fallback = EVENT_CONFIG.venue.coordinates;
  const targetCoords = venueData?.[day] || fallback;
  const targetLat = Number(targetCoords.lat ?? fallback.lat);
  const targetLng = Number(targetCoords.lng ?? fallback.lng);
  const radiusMeters = Number(targetCoords.radiusMeters ?? fallback.radiusMeters);

  const dist = Math.round(distanceMeters(lat, lng, targetLat, targetLng));
  if (dist > radiusMeters) {
    return NextResponse.json(
      {
        error: `You are ${dist}m away from ${EVENT_CONFIG.venue.name}. Please check in when you arrive at the venue (within ${radiusMeters}m).`,
        distanceMeters: dist,
      },
      { status: 403 }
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
        { error: `Already marked attended for ${day.toUpperCase()} (${code}).`, day },
        { status: 409 }
      );
    }
    throw err;
  }

  await regSnap.ref.update({
    [`attendance.${day}`]: {
      status: "present",
      scannedAt,
      scannedBy: "self-checkin:geo",
    },
    updatedAt: scannedAt,
  });

  const statField = day === "day1" ? "day1Present" : "day2Present";
  await db
    .collection("stats")
    .doc("summary")
    .set(
      {
        attendance: { [statField]: FieldValue.increment(1) },
        updatedAt: scannedAt,
      },
      { merge: true }
    );

  await logAudit(db, {
    action: "scan",
    code,
    actor: "self-checkin:geo",
    details: { day, distanceMeters: dist, scannedAt },
  });

  return NextResponse.json({
    ok: true,
    day,
    status: "present",
    distanceMeters: dist,
  });
}
