"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { machines } from "@/lib/db/schema";
import { assertPermission } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import type { Messages } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { notFound, toActionError, type ActionResult } from "@/lib/action-result";
import { idSchema, machineSchema, machineStatusSchema } from "@/lib/validation/resources";

const DUPLICATE = (t: Messages) => ({ message: t.resources.duplicateMachine, field: "code" });

export async function createMachine(input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.write");
    const { t } = await getI18n();
    const data = machineSchema(t).parse(input);
    const [row] = await db.insert(machines).values(data).returning({ id: machines.id });
    await logAudit(session, "machine.create", "machines", row.id, data);
    revalidatePath("/resources/machines");
    return { ok: true };
  } catch (err) {
    return toActionError(err, DUPLICATE);
  }
}

export async function updateMachine(id: unknown, input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.write");
    const { t } = await getI18n();
    const machineId = idSchema(t).parse(id);
    const data = machineSchema(t).parse(input);
    const rows = await db
      .update(machines)
      .set({ ...data, assignedWorkerId: data.assignedWorkerId ?? null, updatedAt: new Date() })
      .where(eq(machines.id, machineId))
      .returning({ id: machines.id });
    if (rows.length === 0) return notFound();
    await logAudit(session, "machine.update", "machines", machineId, data);
    revalidatePath("/resources/machines");
    return { ok: true };
  } catch (err) {
    return toActionError(err, DUPLICATE);
  }
}

export async function deleteMachine(id: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.write");
    const { t } = await getI18n();
    const machineId = idSchema(t).parse(id);
    const rows = await db.delete(machines).where(eq(machines.id, machineId)).returning({ code: machines.code });
    if (rows.length === 0) return notFound();
    await logAudit(session, "machine.delete", "machines", machineId, { code: rows[0].code });
    revalidatePath("/resources/machines");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

/** Allowed for SUPERVISOR and OWNER/ADMIN via resources.update_machine_status. */
export async function updateMachineStatus(id: unknown, status: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.update_machine_status");
    const { t } = await getI18n();
    const machineId = idSchema(t).parse(id);
    const next = machineStatusSchema(t).parse(status);
    const [current] = await db
      .select({ status: machines.status })
      .from(machines)
      .where(eq(machines.id, machineId))
      .limit(1);
    if (!current) return notFound();
    await db.update(machines).set({ status: next, updatedAt: new Date() }).where(eq(machines.id, machineId));
    await logAudit(session, "machine.update_status", "machines", machineId, { from: current.status, to: next });
    revalidatePath("/resources/machines");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
