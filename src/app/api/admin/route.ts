import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyBearerRole } from "@/lib/firebase-admin";
import { logAudit } from "@/lib/audit";
import { sendBrevoEmail } from "@/lib/email";
import { EMPTY_SUMMARY_STATS } from "@/lib/stats";
import type { CategoryCode } from "../../../../event.config";
import type { RegistrationDoc } from "@/lib/types";

function escapeCsv(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: NextRequest) {
  const admin = await verifyBearerRole(req.headers.get("authorization"), "admin");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const view = req.nextUrl.searchParams.get("view") || "summary";
  const db = getAdminDb();

  if (view === "summary") {
    const snap = await db.collection("stats").doc("summary").get();
    return NextResponse.json({
      stats: snap.exists ? snap.data() : EMPTY_SUMMARY_STATS,
    });
  }

  if (view === "registrations") {
    const pageSize = 25;
    const category = req.nextUrl.searchParams.get("category") || "";
    const cursor = req.nextUrl.searchParams.get("cursor") || "";
    const search = (req.nextUrl.searchParams.get("search") || "").trim();

    // Direct code lookup if search looks like TM27-...
    if (search.toUpperCase().startsWith("TM27-")) {
      const docSnap = await db
        .collection("registrations")
        .doc(search.toUpperCase())
        .get();
      if (!docSnap.exists || docSnap.data()?.deleted) {
        return NextResponse.json({ rows: [], nextCursor: null });
      }
      return NextResponse.json({ rows: [docSnap.data()], nextCursor: null });
    }

    // Single-field orderBy('createdAt', 'desc') works out of the box without composite indexes
    let query = db
      .collection("registrations")
      .orderBy("createdAt", "desc")
      .limit(pageSize * 2);

    if (cursor) {
      const cursorSnap = await db.collection("registrations").doc(cursor).get();
      if (cursorSnap.exists) {
        query = query.startAfter(cursorSnap);
      }
    }

    const snap = await query.get();
    let rows = snap.docs
      .map((d) => d.data() as RegistrationDoc)
      .filter((r) => !r.deleted);

    if (category && category !== "ALL") {
      rows = rows.filter((r) => r.category === category);
    }

    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          (r.email && r.email.toLowerCase().includes(q)) ||
          (r.phone && r.phone.includes(q)) ||
          r.cardFromLine.toLowerCase().includes(q)
      );
    }

    rows = rows.slice(0, pageSize);

    const nextCursor =
      snap.docs.length === pageSize * 2 ? snap.docs[snap.docs.length - 1].id : null;

    return NextResponse.json({ rows, nextCursor });
  }

  if (view === "audit") {
    const snap = await db
      .collection("audit_logs")
      .orderBy("timestamp", "desc")
      .limit(25)
      .get();

    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return NextResponse.json({ rows });
  }

  if (view === "venue") {
    const snap = await db.collection("settings").doc("venue").get();
    return NextResponse.json({
      venue: snap.exists ? snap.data() : null,
    });
  }

  return NextResponse.json({ error: "Unknown view" }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const staff = await verifyBearerRole(req.headers.get("authorization"), "volunteer");
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const action = String(body?.action || "");
  const db = getAdminDb();

  // Allow volunteers and admins to log their login
  if (action === "log_login") {
    await logAudit(db, {
      action: "login",
      code: null,
      actor: staff.email,
      details: { role: staff.role },
    });
    return NextResponse.json({ ok: true });
  }

  // All other actions require admin
  if (staff.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  if (action === "edit") {
    const code = String(body?.code || "").trim().toUpperCase();
    const updates = body?.updates as Partial<RegistrationDoc> | undefined;
    if (!code || !updates) {
      return NextResponse.json({ error: "Missing code or updates" }, { status: 400 });
    }

    const allowed: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    if (typeof updates.name === "string" && updates.name.trim()) {
      allowed.name = updates.name.trim();
    }
    if (typeof updates.email === "string") {
      allowed.email = updates.email.trim().toLowerCase() || null;
    }
    if (typeof updates.cardDetailsLine === "string") {
      allowed.cardDetailsLine = updates.cardDetailsLine.trim();
    }
    if (typeof updates.cardFromLine === "string") {
      allowed.cardFromLine = updates.cardFromLine.trim();
    }

    await db.collection("registrations").doc(code).update(allowed);
    await logAudit(db, {
      action: "admin_edit",
      code,
      actor: staff.email,
      details: { fields: Object.keys(allowed) },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "soft_delete") {
    const code = String(body?.code || "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "Missing code" }, { status: 400 });
    }

    const regRef = db.collection("registrations").doc(code);
    const snap = await regRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const reg = snap.data() as RegistrationDoc;
    if (reg.deleted) {
      return NextResponse.json({ ok: true });
    }

    const nowIso = new Date().toISOString();
    await regRef.update({
      deleted: true,
      deletedAt: nowIso,
      deletedBy: staff.email,
      updatedAt: nowIso,
    });

    if (reg.phoneDigits) {
      await db.collection("unique_phones").doc(reg.phoneDigits).delete().catch(() => {});
    }
    if (reg.email) {
      await db.collection("unique_emails").doc(reg.email.toLowerCase()).delete().catch(() => {});
    }

    await db
      .collection("stats")
      .doc("summary")
      .set(
        {
          totalRegistrations: FieldValue.increment(-1),
          byCategory: { [reg.category]: FieldValue.increment(-1) },
          updatedAt: nowIso,
        },
        { merge: true }
      );

    await logAudit(db, {
      action: "soft_delete",
      code,
      actor: staff.email,
      details: { category: reg.category },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "resend_email") {
    const code = String(body?.code || "").trim().toUpperCase();
    const snap = await db.collection("registrations").doc(code).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const reg = snap.data() as RegistrationDoc;
    if (!reg.email) {
      return NextResponse.json({ error: "No email address on registration" }, { status: 400 });
    }

    // Admin resend ALWAYS sends link-only version
    const res = await sendBrevoEmail({
      to: reg.email,
      name: reg.name,
      code: reg.code,
      category: reg.category,
      qrToken: reg.qrToken,
      linkOnly: true,
    });

    const nowIso = new Date().toISOString();
    if (res.ok) {
      await snap.ref.update({ emailStatus: "link_only_sent", updatedAt: nowIso });
      await logAudit(db, {
        action: "email_link_only",
        code,
        actor: staff.email,
        details: { to: reg.email, triggeredBy: "admin_resend" },
      });
      return NextResponse.json({ ok: true });
    } else {
      await snap.ref.update({ emailStatus: "failed", updatedAt: nowIso });
      await logAudit(db, {
        action: "email_failed",
        code,
        actor: staff.email,
        details: { to: reg.email, error: res.error },
      });
      return NextResponse.json({ error: res.error || "Send failed" }, { status: 502 });
    }
  }

  if (action === "close_day") {
    const day = body?.day === "day2" ? "day2" : "day1";
    const nowIso = new Date().toISOString();
    let markedAbsent = 0;

    let lastDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;
    while (true) {
      let q = db
        .collection("registrations")
        .orderBy("createdAt", "asc")
        .limit(200);
      if (lastDoc) q = q.startAfter(lastDoc);

      const snap = await q.get();
      if (snap.empty) break;

      const batch = db.batch();
      let batchCount = 0;

      for (const doc of snap.docs) {
        const reg = doc.data() as RegistrationDoc;
        if (!reg.deleted && !reg.attendance?.[day]) {
          batch.update(doc.ref, {
            [`attendance.${day}`]: { status: "absent" },
            updatedAt: nowIso,
          });
          batchCount++;
          markedAbsent++;
        }
      }

      if (batchCount > 0) {
        await batch.commit();
      }
      lastDoc = snap.docs[snap.docs.length - 1];
      if (snap.docs.length < 200) break;
    }

    const absentField = day === "day1" ? "day1Absent" : "day2Absent";
    if (markedAbsent > 0) {
      await db
        .collection("stats")
        .doc("summary")
        .set(
          {
            attendance: { [absentField]: FieldValue.increment(markedAbsent) },
            updatedAt: nowIso,
          },
          { merge: true }
        );
    }

    await logAudit(db, {
      action: "day_closed",
      code: null,
      actor: staff.email,
      details: { day, markedAbsent },
    });

    return NextResponse.json({ ok: true, day, markedAbsent });
  }

  if (action === "export_csv") {
    const exportType = String(body?.exportType || "registrations");
    const category = body?.category as CategoryCode | "ALL" | undefined;
    const day = body?.day === "day2" ? "day2" : "day1";

    let csv = "";

    if (exportType === "audit") {
      const snap = await db
        .collection("audit_logs")
        .orderBy("timestamp", "desc")
        .limit(1000)
        .get();
      const lines = ["timestamp,action,code,actor,details"];
      for (const d of snap.docs) {
        const data = d.data();
        lines.push(
          [
            escapeCsv(data.createdAtIso || ""),
            escapeCsv(data.action),
            escapeCsv(data.code || ""),
            escapeCsv(data.actor),
            escapeCsv(JSON.stringify(data.details || {})),
          ].join(",")
        );
      }
      csv = lines.join("\n");
    } else {
      const snap = await db
        .collection("registrations")
        .orderBy("createdAt", "desc")
        .limit(5000)
        .get();
      const activeDocs = snap.docs
        .map((d) => d.data() as RegistrationDoc)
        .filter((r) => !r.deleted && (!category || category === "ALL" || r.category === category));

      if (exportType === "attendance") {
        const lines = [
          "code,category,name,from,phone,day,status,scannedAt,scannedBy,arrivedCount",
        ];
        for (const r of activeDocs) {
          const att = r.attendance?.[day];
          lines.push(
            [
              escapeCsv(r.code),
              escapeCsv(r.category),
              escapeCsv(r.name),
              escapeCsv(r.cardFromLine),
              escapeCsv(r.phone || ""),
              escapeCsv(day),
              escapeCsv(att?.status || "unmarked"),
              escapeCsv(att?.scannedAt || ""),
              escapeCsv(att?.scannedBy || ""),
              escapeCsv(att?.arrivedCount ?? ""),
            ].join(",")
          );
        }
        csv = lines.join("\n");
      } else if (exportType === "email_status") {
        const lines = ["code,category,name,email,emailStatus,cardEmailSent"];
        for (const r of activeDocs) {
          lines.push(
            [
              escapeCsv(r.code),
              escapeCsv(r.category),
              escapeCsv(r.name),
              escapeCsv(r.email || ""),
              escapeCsv(r.emailStatus),
              escapeCsv(r.cardEmailSent),
            ].join(",")
          );
        }
        csv = lines.join("\n");
      } else {
        const lines = [
          "code,category,name,email,phone,detailsLine,fromLine,emailStatus,createdAt",
        ];
        for (const r of activeDocs) {
          lines.push(
            [
              escapeCsv(r.code),
              escapeCsv(r.category),
              escapeCsv(r.name),
              escapeCsv(r.email || ""),
              escapeCsv(r.phone || ""),
              escapeCsv(r.cardDetailsLine),
              escapeCsv(r.cardFromLine),
              escapeCsv(r.emailStatus),
              escapeCsv(r.createdAt),
            ].join(",")
          );
        }
        csv = lines.join("\n");
      }
    }

    await logAudit(db, {
      action: "export",
      code: null,
      actor: staff.email,
      details: { exportType, category: category || "ALL", day },
    });

    return NextResponse.json({ csv });
  }

  if (action === "save_venue") {
    const venue = body?.venue as {
      day1?: { lat?: number; lng?: number; radiusMeters?: number };
      day2?: { lat?: number; lng?: number; radiusMeters?: number };
      activeTestDay?: "auto" | "day1" | "day2";
    };
    if (!venue?.day1 || !venue?.day2) {
      return NextResponse.json({ error: "Missing day1 or day2 coordinates" }, { status: 400 });
    }
    const nowIso = new Date().toISOString();
    const payload = {
      day1: {
        lat: Number(venue.day1.lat),
        lng: Number(venue.day1.lng),
        radiusMeters: Math.max(50, Number(venue.day1.radiusMeters) || 500),
      },
      day2: {
        lat: Number(venue.day2.lat),
        lng: Number(venue.day2.lng),
        radiusMeters: Math.max(50, Number(venue.day2.radiusMeters) || 500),
      },
      activeTestDay:
        venue.activeTestDay === "day1" || venue.activeTestDay === "day2"
          ? venue.activeTestDay
          : "auto",
      updatedAt: nowIso,
      updatedBy: staff.email,
    };
    await db.collection("settings").doc("venue").set(payload, { merge: true });
    await logAudit(db, {
      action: "admin_edit",
      code: null,
      actor: staff.email,
      details: { updated: "venue_coordinates", activeTestDay: payload.activeTestDay },
    });
    return NextResponse.json({ ok: true, venue: payload });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
