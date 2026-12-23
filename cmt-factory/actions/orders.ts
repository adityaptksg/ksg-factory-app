"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders, orderStatusLogs } from "@/lib/db/schema";
import { assertPermission } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import type { Messages } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { hasPermission, type Role } from "@/lib/permissions";
import { notFound, toActionError, type ActionResult } from "@/lib/action-result";
import { idSchema } from "@/lib/validation/resources";
import { orderSchema, orderStatusSchema } from "@/lib/validation/orders";

const DUPLICATE = (t: Messages) => ({ message: t.orders.duplicatePo, field: "poNumber" });

function revalidate() {
  revalidatePath("/orders");
  revalidatePath("/line-balance"); // order picker + header
}

/**
 * cmtRate is written only by users who also hold orders.pricing. orders.write is
 * OWNER/ADMIN today, but if it is ever granted to SUPERVISOR they cannot touch pricing.
 */
async function parseOrder(session: { user: { role?: string | null } }, input: unknown, t: Messages) {
  const data = orderSchema(t).parse(input);
  const canPrice = await hasPermission(session.user.role as Role, "orders.pricing");
  if (canPrice) return { ...data, cmtRate: data.cmtRate ?? null };
  const rest = { ...data };
  delete rest.cmtRate; // key absent → insert uses NULL, update leaves the stored rate untouched
  return rest;
}

export async function createOrder(input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("orders.write");
    const { t } = await getI18n();
    const data = await parseOrder(session, input, t);
    const [row] = await db
      .insert(orders)
      .values({ ...data, orderDate: new Date(), createdBy: session.user.id })
      .returning({ id: orders.id });
    await logAudit(session, "order.create", "orders", row.id, data);
    revalidate();
    return { ok: true };
  } catch (err) {
    return toActionError(err, DUPLICATE);
  }
}

export async function updateOrder(id: unknown, input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("orders.write");
    const { t } = await getI18n();
    const orderId = idSchema(t).parse(id);
    const data = await parseOrder(session, input, t);
    const rows = await db
      .update(orders)
      .set({ ...data, deadline: data.deadline ?? null, styleCode: data.styleCode ?? null, updatedAt: new Date() })
      .where(eq(orders.id, orderId))
      .returning({ id: orders.id });
    if (rows.length === 0) return notFound();
    await logAudit(session, "order.update", "orders", orderId, data);
    revalidate();
    return { ok: true };
  } catch (err) {
    return toActionError(err, DUPLICATE);
  }
}

/** Allowed for SUPERVISOR and OWNER/ADMIN via orders.update_status. */
export async function updateOrderStatus(id: unknown, status: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("orders.update_status");
    const { t } = await getI18n();
    const orderId = idSchema(t).parse(id);
    const next = orderStatusSchema(t).parse(status);
    const [current] = await db
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!current) return notFound();
    if (current.status === next) return { ok: true };
    await db.update(orders).set({ status: next, updatedAt: new Date() }).where(eq(orders.id, orderId));
    await db.insert(orderStatusLogs).values({
      orderId, field: "status", fromValue: current.status, toValue: next, changedBy: session.user.id,
    });
    await logAudit(session, "order.update_status", "orders", orderId, { from: current.status, to: next });
    revalidate();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
