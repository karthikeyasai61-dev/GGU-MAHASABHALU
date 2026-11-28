import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const probe = req.nextUrl.searchParams.get("probe");
  try {
    const mod = await import("@/lib/firebase-admin");
    let firestoreOk = false;
    if (probe === "1") {
      const db = mod.getAdminDb();
      const snap = await db.collection("stats").doc("summary").get();
      firestoreOk = snap.exists || true;
    }
    return NextResponse.json({
      ok: true,
      hasFirebaseAdmin: mod.hasFirebaseAdminConfig(),
      firestoreOk,
      nodeVersion: process.version,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : null,
        nodeVersion: process.version,
      },
      { status: 500 }
    );
  }
}
