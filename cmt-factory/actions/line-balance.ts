"use server";

import { revalidatePath } from "next/cache";
import { eq, max } from "drizzle-orm";
import { db } from "@/lib/db";
import { lineBalanceOperations, lineBalanceSheets, orders } from "@/lib/db/schema";
import { assertPermission } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { getI18n } from "@/lib/i18n/server";
import { notFound, toActionError, type ActionResult } from "@/lib/action-result";
import { idSchema } from "@/lib/validation/resources";
import { operationSchema, sheetSettingsSchema } from "@/lib/validation/line-balance";

/*
 * Capacity calculator only: nothing here writes to `orders` (quantity, pricing) and
 * no derived metric is stored. Orders are read for their id and PO number only.
 */

/** Returns the order's sheet id, creating the sheet with defaults on first write. */
async function ensureSheet(orderId: string): Promise<string | null> {
  const [order] = await db
    .select({ id: orders.id, poNumber: orders.poNumber })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) return null;
  await db
    .insert(lineBalanceSheets)
    .values({ orderId: order.id, name: order.poNumber })
    .onConflictDoNothing({ target: lineBalanceSheets.orderId });
  const [sheet] = await db
    .select({ id: lineBalanceSheets.id })
    .from(lineBalanceSheets)
    .where(eq(lineBalanceSheets.orderId, order.id))
    .limit(1);
  return sheet.id;
}

export async function updateSheetSettings(
  orderId: unknown, shiftHours: unknown, efficiencyFactor: unknown,
): Promise<ActionResult> {
  try {
    const session = await assertPermission("line_balance.write");
    const { t } = await getI18n();
    const id = idSchema(t).parse(orderId);
    const data = sheetSettingsSchema(t).parse({ shiftHours, efficiencyFactor });
    const sheetId = await ensureSheet(id);
    if (!sheetId) return notFound();
    await db
      .update(lineBalanceSheets)
      .set({ workHoursPerDay: data.shiftHours, efficiencyFactor: data.efficiencyFactor, updatedAt: new Date() })
      .where(eq(lineBalanceSheets.id, sheetId));
    await logAudit(session, "line_balance.update", "line_balance_sheets", sheetId, { orderId: id, ...data });
    revalidatePath("/line-balance");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function createOperation(orderId: unknown, input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("line_balance.write");
    const { t } = await getI18n();
    const id = idSchema(t).parse(orderId);
    const data = operationSchema(t).parse(input);
    const sheetId = await ensureSheet(id);
    if (!sheetId) return notFound();
    const [{ last }] = await db
      .select({ last: max(lineBalanceOperations.seq) })
      .from(lineBalanceOperations)
      .where(eq(lineBalanceOperations.sheetId, sheetId));
    const [row] = await db
      .insert(lineBalanceOperations)
      .values({ ...data, sheetId, seq: (last ?? 0) + 1 })
      .returning({ id: lineBalanceOperations.id });
    await logAudit(session, "line_balance.operation_create", "line_balance_operations", row.id, data);
    revalidatePath("/line-balance");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateOperation(id: unknown, input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("line_balance.write");
    const { t } = await getI18n();
    const opId = idSchema(t).parse(id);
    const data = operationSchema(t).parse(input);
    const rows = await db
      .update(lineBalanceOperations)
      .set(data)
      .where(eq(lineBalanceOperations.id, opId))
      .returning({ id: lineBalanceOperations.id });
    if (rows.length === 0) return notFound();
    await logAudit(session, "line_balance.operation_update", "line_balance_operations", opId, data);
    revalidatePath("/line-balance");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteOperation(id: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("line_balance.write");
    const { t } = await getI18n();
    const opId = idSchema(t).parse(id);
    const rows = await db
      .delete(lineBalanceOperations)
      .where(eq(lineBalanceOperations.id, opId))
      .returning({ name: lineBalanceOperations.name });
    if (rows.length === 0) return notFound();
    await logAudit(session, "line_balance.operation_delete", "line_balance_operations", opId, { name: rows[0].name });
    revalidatePath("/line-balance");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
