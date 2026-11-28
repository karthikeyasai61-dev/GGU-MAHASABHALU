import { NextResponse } from "next/server";
import { hasFirebaseAdminConfig } from "@/lib/firebase-admin";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ok: true,
    hasFirebaseAdmin: hasFirebaseAdminConfig(),
    hasProjectId: Boolean(process.env.FIREBASE_PROJECT_ID),
    hasClientEmail: Boolean(process.env.FIREBASE_CLIENT_EMAIL),
    hasPrivateKey: Boolean(process.env.FIREBASE_PRIVATE_KEY),
    nodeVersion: process.version,
  });
}
