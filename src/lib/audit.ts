import { FieldValue, type Firestore } from "firebase-admin/firestore";
import type { AuditAction } from "./types";

export async function logAudit(
  db: Firestore,
  entry: {
    action: AuditAction;
    code?: string | null;
    actor: string;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  await db.collection("audit_logs").add({
    timestamp: FieldValue.serverTimestamp(),
    createdAtIso: new Date().toISOString(),
    action: entry.action,
    code: entry.code ?? null,
    actor: entry.actor,
    details: entry.details ?? {},
  });
}
