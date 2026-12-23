"use server";

import { revalidatePath } from "next/cache";
import { eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { productionEntries } from "@/lib/db/schema";
import { assertPermission } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import type { Messages } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { notFound, toActionError, type ActionResult } from "@/lib/action-result";
import { idSchema } from "@/lib/validation/resources";
import { productionEntrySchema } from "@/lib/validation/production";
import { operationBelongsToOrder } from "@/lib/data/production";

const DUPLICATE = (t: Messages) => ({ message: t.production.duplicate, field: "workerId" });

/**
 * Create or update a day's output for (date, worker, order, operation).
 * - With `entryId` (Edit): updates that row by id, so key fields can change.
 * - Without (Add): upserts on the partial unique index that matches operationId
 *   being set or NULL. SQLite only accepts ON CONFLICT on a partial index when the
 *   target repeats the index's WHERE, hence `targetWhere`.
 */
export async function upsertProductionEntry(raw: unknown, entryId?: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("production.write");
    const { t } = await getI18n();
    const data = productionEntrySchema(t).parse(raw);
    if (data.operationId && !(await operationBelongsToOrder(data.operationId, data.orderId))) {
      return { ok: false, error: t.production.wrongOperation, field: "operationId" };
    }

    const values = {
      entryDate: data.entryDate,
      orderId: data.orderId,
      workerId: data.workerId,
      operationId: data.operationId,
      machineId: data.machineId,
      qtyStitched: data.qtyStitched,
      qtyRework: data.qtyRework,
      qtyDefect: data.qtyDefect,
      hoursWorked: data.hoursWorked,
      notes: data.notes ?? null,
      recordedBy: session.user.id,
    };
    const updatable = {
      machineId: values.machineId,
      qtyStitched: values.qtyStitched,
      qtyRework: values.qtyRework,
      qtyDefect: values.qtyDefect,
      hoursWorked: values.hoursWorked,
      notes: values.notes,
      recordedBy: values.recordedBy,
      updatedAt: new Date(),
    };

    let id: string;
    if (entryId !== undefined) {
      const rowId = idSchema(t).parse(entryId);
      const rows = await db
        .update(productionEntries)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(productionEntries.id, rowId))
        .returning({ id: productionEntries.id });
      if (rows.length === 0) return notFound();
      id = rowId;
    } else if (data.operationId) {
      const [row] = await db
        .insert(productionEntries)
        .values(values)
        .onConflictDoUpdate({
          target: [productionEntries.entryDate, productionEntries.workerId, productionEntries.orderId, productionEntries.operationId],
          targetWhere: isNotNull(productionEntries.operationId),
          set: updatable,
        })
        .returning({ id: productionEntries.id });
      id = row.id;
    } else {
      const [row] = await db
        .insert(productionEntries)
        .values(values)
        .onConflictDoUpdate({
          target: [productionEntries.entryDate, productionEntries.workerId, productionEntries.orderId],
          targetWhere: isNull(productionEntries.operationId),
          set: updatable,
        })
        .returning({ id: productionEntries.id });
      id = row.id;
    }

    await logAudit(session, "production.upsert", "production_entries", id, data);
    revalidatePath("/production/output");
    return { ok: true };
  } catch (err) {
    return toActionError(err, DUPLICATE);
  }
}

export async function deleteProductionEntry(entryId: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("production.write");
    const { t } = await getI18n();
    const id = idSchema(t).parse(entryId);
    const rows = await db
      .delete(productionEntries)
      .where(eq(productionEntries.id, id))
      .returning({ entryDate: productionEntries.entryDate, workerId: productionEntries.workerId });
    if (rows.length === 0) return notFound();
    await logAudit(session, "production.delete", "production_entries", id, rows[0]);
    revalidatePath("/production/output");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
