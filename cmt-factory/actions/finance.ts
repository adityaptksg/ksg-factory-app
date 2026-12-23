"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq, gte, lte, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { expenses, invoices, orders, payrollItems, payrollPeriods } from "@/lib/db/schema";
import { assertOwner } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { i18nFor } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { notFound, toActionError, type ActionResult } from "@/lib/action-result";
import { idSchema } from "@/lib/validation/resources";
import { dateRangeSchema, expenseSchema, paymentSchema, payrollAdjustmentSchema } from "@/lib/validation/finance";
import { computePayrollInputs } from "@/lib/data/finance";
import { toDateInput } from "@/lib/orders-labels";

/*
 * OWNER-only. Every action calls assertOwner() BEFORE its try/catch: for any other
 * role it throws forbidden(), which Next answers with HTTP 403 (never a redirect).
 */

/* -------------------------------- Expenses ------------------------------- */

export async function createExpense(raw: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const data = expenseSchema(t).parse(raw);
    const [row] = await db
      .insert(expenses)
      .values({ ...data, paymentMethod: data.paymentMethod ?? null, recordedBy: session.user.id })
      .returning({ id: expenses.id });
    await logAudit(session, "expense.create", "expenses", row.id, data);
    revalidatePath("/finance", "layout");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateExpense(id: unknown, raw: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const expenseId = idSchema(t).parse(id);
    const data = expenseSchema(t).parse(raw);
    const rows = await db
      .update(expenses)
      .set({ ...data, paymentMethod: data.paymentMethod ?? null, updatedAt: new Date() })
      .where(eq(expenses.id, expenseId))
      .returning({ id: expenses.id });
    if (rows.length === 0) return notFound();
    await logAudit(session, "expense.update", "expenses", expenseId, data);
    revalidatePath("/finance", "layout");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteExpense(id: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const expenseId = idSchema(t).parse(id);
    const rows = await db
      .delete(expenses)
      .where(eq(expenses.id, expenseId))
      .returning({ description: expenses.description, amount: expenses.amount, expenseDate: expenses.expenseDate });
    if (rows.length === 0) return notFound();
    await logAudit(session, "expense.delete", "expenses", expenseId, rows[0]);
    revalidatePath("/finance", "layout");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

/* -------------------------------- Payroll -------------------------------- */

const net = (i: { baseAmount: number; pieceAmount: number; bonus: number; deduction: number }) =>
  i.baseAmount + i.pieceAmount + i.bonus - i.deduction;

function syncPeriodTotal(tx: Pick<typeof db, "update">, periodId: string) {
  return tx
    .update(payrollPeriods)
    .set({
      totalAmount: sql`(SELECT COALESCE(SUM(${payrollItems.netAmount}), 0) FROM ${payrollItems} WHERE ${payrollItems.periodId} = ${periodId})`,
      updatedAt: new Date(),
    })
    .where(eq(payrollPeriods.id, periodId));
}

/**
 * Creates (or recalculates, while still DRAFT) the payroll period for exactly [start, end].
 * DAILY: days (Present/Late = 1, Half-Day = 0.5) × rate. PIECE_RATE: pieces stitched × rate.
 * Recalculating keeps each worker's bonus and deduction.
 */
export async function generatePayroll(startDate: unknown, endDate: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t, f } = await getI18n();
  try {
    const { startDate: start, endDate: end } = dateRangeSchema(t).parse({ startDate, endDate });

    const [existing] = await db
      .select({ id: payrollPeriods.id, status: payrollPeriods.status })
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.periodStart, start), eq(payrollPeriods.periodEnd, end)))
      .limit(1);
    if (existing && existing.status !== "DRAFT") {
      return { ok: false, error: t.finance.errFinalRecalc };
    }
    const [overlap] = await db
      .select({ s: payrollPeriods.periodStart, e: payrollPeriods.periodEnd })
      .from(payrollPeriods)
      .where(and(
        lte(payrollPeriods.periodStart, end),
        gte(payrollPeriods.periodEnd, start),
        existing ? ne(payrollPeriods.id, existing.id) : undefined,
      ))
      .limit(1);
    if (overlap) {
      return { ok: false, error: t.finance.errOverlap(f.businessDate(overlap.s), f.businessDate(overlap.e)) };
    }

    const inputs = await computePayrollInputs(start, end);
    if (inputs.length === 0) return { ok: false, error: t.finance.errNoWorkers };

    const periodId = db.transaction((tx) => {
      const id =
        existing?.id ??
        tx.insert(payrollPeriods)
          .values({ periodStart: start, periodEnd: end, status: "DRAFT", createdBy: session.user.id })
          .returning({ id: payrollPeriods.id })
          .get().id;
      const kept = new Map(
        tx.select({ workerId: payrollItems.workerId, bonus: payrollItems.bonus, deduction: payrollItems.deduction })
          .from(payrollItems).where(eq(payrollItems.periodId, id)).all()
          .map((r) => [r.workerId, r]),
      );
      tx.delete(payrollItems).where(eq(payrollItems.periodId, id)).run();
      tx.insert(payrollItems).values(inputs.map((i) => {
        const bonus = kept.get(i.workerId)?.bonus ?? 0;
        const deduction = kept.get(i.workerId)?.deduction ?? 0;
        return { ...i, periodId: id, bonus, deduction, netAmount: net({ ...i, bonus, deduction }) };
      })).run();
      syncPeriodTotal(tx, id).run();
      return id;
    });

    await logAudit(session, existing ? "payroll.recalculate" : "payroll.generate", "payroll_periods", periodId, { start, end, workers: inputs.length });
    revalidatePath("/finance", "layout");
    return { ok: true };
  } catch (err) {
    return toActionError(err, (t) => ({ message: t.finance.errPeriodExists }));
  }
}

export async function updatePayrollItem(id: unknown, bonus: unknown, deduction: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const itemId = idSchema(t).parse(id);
    const adj = payrollAdjustmentSchema(t).parse({ bonus, deduction });
    const [item] = await db
      .select({
        periodId: payrollItems.periodId,
        status: payrollPeriods.status,
        baseAmount: payrollItems.baseAmount,
        pieceAmount: payrollItems.pieceAmount,
      })
      .from(payrollItems)
      .innerJoin(payrollPeriods, eq(payrollItems.periodId, payrollPeriods.id))
      .where(eq(payrollItems.id, itemId))
      .limit(1);
    if (!item) return notFound();
    if (item.status !== "DRAFT") {
      return { ok: false, error: t.finance.errFinalEdit };
    }
    const netAmount = net({ ...item, ...adj });
    if (netAmount < 0) return { ok: false, error: t.finance.errDeduction, field: "deduction" };

    db.transaction((tx) => {
      tx.update(payrollItems).set({ ...adj, netAmount }).where(eq(payrollItems.id, itemId)).run();
      syncPeriodTotal(tx, item.periodId).run();
    });
    await logAudit(session, "payroll.adjust", "payroll_items", itemId, { ...adj, netAmount });
    revalidatePath("/finance", "layout");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function finalizePayroll(periodId: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const id = idSchema(t).parse(periodId);
    const rows = await db
      .update(payrollPeriods)
      .set({ status: "FINALIZED", finalizedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(payrollPeriods.id, id), eq(payrollPeriods.status, "DRAFT")))
      .returning({ id: payrollPeriods.id });
    if (rows.length === 0) return { ok: false, error: t.finance.errOnlyDraft };
    await logAudit(session, "payroll.finalize", "payroll_periods", id);
    revalidatePath("/finance", "layout");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function markPayrollItemPaid(itemId: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const id = idSchema(t).parse(itemId);
    const [item] = await db
      .select({ periodId: payrollItems.periodId, status: payrollPeriods.status, isPaid: payrollItems.isPaid })
      .from(payrollItems)
      .innerJoin(payrollPeriods, eq(payrollItems.periodId, payrollPeriods.id))
      .where(eq(payrollItems.id, id))
      .limit(1);
    if (!item) return notFound();
    if (item.status === "DRAFT") return { ok: false, error: t.finance.errFinalizeFirst };
    if (item.isPaid) return { ok: true };

    const periodPaid = db.transaction((tx) => {
      tx.update(payrollItems).set({ isPaid: true }).where(eq(payrollItems.id, id)).run();
      const { unpaid } = tx
        .select({ unpaid: count() })
        .from(payrollItems)
        .where(and(eq(payrollItems.periodId, item.periodId), eq(payrollItems.isPaid, false)))
        .get()!;
      if (unpaid === 0) {
        tx.update(payrollPeriods).set({ status: "PAID", updatedAt: new Date() }).where(eq(payrollPeriods.id, item.periodId)).run();
      }
      return unpaid === 0;
    });
    await logAudit(session, "payroll.mark_paid", "payroll_items", id, { periodPaid });
    revalidatePath("/finance", "layout");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

/* -------------------------------- Billing -------------------------------- */

/**
 * Records a buyer payment against an order. The order's invoice is created on the
 * first payment and its total is refreshed from the order (qty × CMT rate) each time.
 * Status becomes PARTIAL, or PAID once paid_amount reaches the total.
 */
export async function recordInvoicePayment(orderId: unknown, raw: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t, f } = await getI18n();
  try {
    const id = idSchema(t).parse(orderId);
    const { amount, paymentNotes } = paymentSchema(t).parse(raw);
    const [order] = await db
      .select({
        id: orders.id, poNumber: orders.poNumber, buyerId: orders.buyerId,
        quantity: orders.quantity, cmtRate: orders.cmtRate,
      })
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);
    if (!order) return notFound();
    const rate = order.cmtRate ?? 0;
    const total = order.quantity * rate;
    if (total <= 0) {
      return { ok: false, error: t.finance.errNoValue };
    }

    const today = toDateInput(new Date());
    type PaymentOutcome = { rejected: true; outstanding: number } | { rejected: false; invoiceId: string };
    const result = db.transaction((tx): PaymentOutcome => {
      let invoice = tx
        .select({ id: invoices.id, paidAmount: invoices.paidAmount, paymentNotes: invoices.paymentNotes })
        .from(invoices)
        .where(and(eq(invoices.orderId, order.id), ne(invoices.status, "VOID")))
        .orderBy(invoices.createdAt)
        .get();
      if (!invoice) {
        const base = `INV-${order.poNumber}`;
        const { n } = tx.select({ n: count() }).from(invoices).where(sql`${invoices.invoiceNumber} LIKE ${base + "%"}`).get()!;
        invoice = tx
          .insert(invoices)
          .values({
            invoiceNumber: n === 0 ? base : `${base}-${n + 1}`,
            orderId: order.id, buyerId: order.buyerId, issueDate: today,
            quantity: order.quantity, rate, subtotal: total, total, createdBy: session.user.id,
          })
          .returning({ id: invoices.id, paidAmount: invoices.paidAmount, paymentNotes: invoices.paymentNotes })
          .get();
      }
      const outstanding = total - invoice.paidAmount;
      if (amount > outstanding) return { rejected: true, outstanding };

      const paidAmount = invoice.paidAmount + amount;
      // Stored text: always in the English format, so the payment log reads the same whoever recorded it.
      const line = `${today}: ${i18nFor("en").f.idr(amount)}${paymentNotes ? ` (${paymentNotes})` : ""}`;
      tx.update(invoices)
        .set({
          quantity: order.quantity, rate, subtotal: total, total, paidAmount,
          status: paidAmount >= total ? "PAID" : "PARTIAL",
          paymentNotes: invoice.paymentNotes ? `${invoice.paymentNotes}\n${line}` : line,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoice.id))
        .run();
      return { rejected: false, invoiceId: invoice.id };
    });

    if (result.rejected) {
      return {
        ok: false,
        field: "amount",
        error: result.outstanding <= 0
          ? t.finance.errFullyPaid
          : t.finance.errOutstanding(f.idr(result.outstanding)),
      };
    }
    await logAudit(session, "invoice.payment", "invoices", result.invoiceId, { orderId: order.id, amount, paymentNotes });
    revalidatePath("/finance", "layout");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
