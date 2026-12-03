import "server-only";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";

export async function logAudit(
  session: { user: { id: string; email: string } },
  action: string,
  entity: string,
  entityId: string,
  diff?: Record<string, unknown>,
) {
  await db.insert(auditLogs).values({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action,
    entity,
    entityId,
    diff: diff ? JSON.stringify(diff) : null,
  });
}
