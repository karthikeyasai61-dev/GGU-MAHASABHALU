import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, hasFirebaseAdminConfig } from "@/lib/firebase-admin";

export async function GET(req: NextRequest) {
  const probe = req.nextUrl.searchParams.get("probe");
  let firestoreOk = false;
  let firestoreError: string | null = null;

  if (probe === "1") {
    try {
      const db = getAdminDb();
      const snap = await db.collection("stats").doc("summary").get();
      firestoreOk = snap.exists || true;
    } catch (err) {
      firestoreError = err instanceof Error ? `${err.message}\n${err.stack}` : String(err);
    }
  }

  return NextResponse.json({
    ok: true,
    hasFirebaseAdmin: hasFirebaseAdminConfig(),
    hasProjectId: Boolean(process.env.FIREBASE_PROJECT_ID),
    hasClientEmail: Boolean(process.env.FIREBASE_CLIENT_EMAIL),
    hasPrivateKey: Boolean(process.env.FIREBASE_PRIVATE_KEY),
    firestoreOk,
    firestoreError,
    nodeVersion: process.version,
  });
}
