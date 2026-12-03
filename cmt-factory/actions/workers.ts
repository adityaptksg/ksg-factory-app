"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { workers } from "@/lib/db/schema";
import { assertPermission } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { notFound, toActionError, type ActionResult } from "@/lib/action-result";
import { idSchema, workerSchema } from "@/lib/validation/resources";

const DUPLICATE = { message: "A worker with this employee code already exists.", field: "employeeCode" };

function revalidate() {
  revalidatePath("/resources/workers");
  revalidatePath("/resources/machines"); // shows assigned worker names
}

// resources.write is OWNER/ADMIN only, so wage fields are always allowed here.
// If that permission is ever granted to SUPERVISOR, strip wageType/wageRate for them.

export async function createWorker(input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.write");
    const data = workerSchema.parse(input);
    const [row] = await db.insert(workers).values(data).returning({ id: workers.id });
    await logAudit(session, "worker.create", "workers", row.id, data);
    revalidate();
    return { ok: true };
  } catch (err) {
    return toActionError(err, DUPLICATE);
  }
}

export async function updateWorker(id: unknown, input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.write");
    const workerId = idSchema.parse(id);
    const data = workerSchema.parse(input);
    const rows = await db
      .update(workers)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(workers.id, workerId))
      .returning({ id: workers.id });
    if (rows.length === 0) return notFound();
    await logAudit(session, "worker.update", "workers", workerId, data);
    revalidate();
    return { ok: true };
  } catch (err) {
    return toActionError(err, DUPLICATE);
  }
}

export async function archiveWorker(id: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.write");
    const workerId = idSchema.parse(id);
    const rows = await db
      .update(workers)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(workers.id, workerId))
      .returning({ id: workers.id });
    if (rows.length === 0) return notFound();
    await logAudit(session, "worker.archive", "workers", workerId, { isActive: false });
    revalidate();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
