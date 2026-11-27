import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyBearerRole } from "@/lib/firebase-admin";
import { processEmailQueueBatch } from "@/lib/email";

async function handleProcess(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  const isCronAuthorized = Boolean(
    cronSecret && authHeader === `Bearer ${cronSecret}`
  );
  const staff = isCronAuthorized
    ? null
    : await verifyBearerRole(authHeader, "admin");

  if (!isCronAuthorized && !staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getAdminDb();
  const result = await processEmailQueueBatch(db, { batchSize: 20 });
  return NextResponse.json({ ok: true, ...result });
}

export async function GET(req: NextRequest) {
  return handleProcess(req);
}

export async function POST(req: NextRequest) {
  return handleProcess(req);
}
