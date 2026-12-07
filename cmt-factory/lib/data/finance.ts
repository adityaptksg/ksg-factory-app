import "server-only";
import { and, asc, between, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  attendance, buyers, expenses, invoices, orders, payrollItems, payrollPeriods, productionEntries, workers,
} from "@/lib/db/schema";

/*
 * Every function here reads SENSITIVE finance data. Callers must have passed
 * requireOwner() (pages) or assertOwner() (actions) first.
 */

/* ------------------------------- Expenses -------------------------------- */

export async function listExpenses(start: string, end: string) {
  return db
    .select({
      id: expenses.id,
      expenseDate: expenses.expenseDate,
      category: expenses.category,
      description: expenses.description,
      paymentMethod: expenses.paymentMethod,
      amount: expenses.amount,
    })
    .from(expenses)
    .where(between(expenses.expenseDate, start, end))
    .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt));
}

/* -------------------------------- Payroll -------------------------------- */

/** Attendance weight per status. LATE counts as a full day: the worker was present. */
export const DAY_WEIGHT_SQL = sql<number>`COALESCE(SUM(CASE ${attendance.status}
  WHEN 'PRESENT' THEN 1 WHEN 'LATE' THEN 1 WHEN 'HALF_DAY' THEN 0.5 ELSE 0 END), 0)`;

/** Days worked and pieces stitched per active worker in [start, end]. */
export async function computePayrollInputs(start: string, end: string) {
  const active = await db
    .select({ id: workers.id, wageType: workers.wageType, wageRate: workers.wageRate })
    .from(workers)
    .where(eq(workers.isActive, true))
    .orderBy(asc(workers.employeeCode));
  if (active.length === 0) return [];
  const ids = active.map((w) => w.id);

  const days = await db
    .select({ workerId: attendance.workerId, days: DAY_WEIGHT_SQL })
    .from(attendance)
    .where(and(inArray(attendance.workerId, ids), between(attendance.attendanceDate, start, end)))
    .groupBy(attendance.workerId);
  const pieces = await db
    .select({
      workerId: productionEntries.workerId,
      pieces: sql<number>`COALESCE(SUM(${productionEntries.qtyStitched}), 0)`,
    })
    .from(productionEntries)
    .where(and(inArray(productionEntries.workerId, ids), between(productionEntries.entryDate, start, end)))
    .groupBy(productionEntries.workerId);

  const daysBy = new Map(days.map((d) => [d.workerId, Number(d.days)]));
  const piecesBy = new Map(pieces.map((p) => [p.workerId, Number(p.pieces)]));
  return active.map((w) => {
    const daysWorked = daysBy.get(w.id) ?? 0;
    const piecesMade = piecesBy.get(w.id) ?? 0;
    const daily = w.wageType === "DAILY";
    return {
      workerId: w.id,
      daysWorked,
      piecesMade,
      dailyRate: daily ? w.wageRate : 0,
      pieceRate: daily ? 0 : w.wageRate,
      baseAmount: daily ? daysWorked * w.wageRate : 0,
      pieceAmount: daily ? 0 : piecesMade * w.wageRate,
    };
  });
}

export async function findPayrollPeriod(start: string, end: string) {
  const [period] = await db
    .select()
    .from(payrollPeriods)
    .where(and(eq(payrollPeriods.periodStart, start), eq(payrollPeriods.periodEnd, end)))
    .limit(1);
  if (!period) return null;
  const items = await db
    .select({
      id: payrollItems.id,
      workerName: workers.name,
      employeeCode: workers.employeeCode,
      wageType: workers.wageType,
      daysWorked: payrollItems.daysWorked,
      piecesMade: payrollItems.piecesMade,
      dailyRate: payrollItems.dailyRate,
      pieceRate: payrollItems.pieceRate,
      baseAmount: payrollItems.baseAmount,
      pieceAmount: payrollItems.pieceAmount,
      bonus: payrollItems.bonus,
      deduction: payrollItems.deduction,
      netAmount: payrollItems.netAmount,
      isPaid: payrollItems.isPaid,
    })
    .from(payrollItems)
    .innerJoin(workers, eq(payrollItems.workerId, workers.id))
    .where(eq(payrollItems.periodId, period.id))
    .orderBy(asc(workers.employeeCode));
  return { period, items };
}

export async function listPayrollPeriods(limit = 10) {
  return db
    .select({
      id: payrollPeriods.id,
      periodStart: payrollPeriods.periodStart,
      periodEnd: payrollPeriods.periodEnd,
      status: payrollPeriods.status,
      totalAmount: payrollPeriods.totalAmount,
    })
    .from(payrollPeriods)
    .orderBy(desc(payrollPeriods.periodEnd), desc(payrollPeriods.createdAt))
    .limit(limit);
}

/* -------------------------------- Billing -------------------------------- */

/** One row per order: PO value (qty × CMT rate) against payments recorded on its invoices. */
export async function listBillingRows() {
  const paid = db
    .select({
      orderId: invoices.orderId,
      paidAmount: sql<number>`COALESCE(SUM(${invoices.paidAmount}), 0)`.as("paid_amount"),
      paymentNotes: sql<string | null>`GROUP_CONCAT(${invoices.paymentNotes}, char(10))`.as("payment_notes"),
    })
    .from(invoices)
    .where(ne(invoices.status, "VOID"))
    .groupBy(invoices.orderId)
    .as("paid");

  const rows = await db
    .select({
      id: orders.id,
      poNumber: orders.poNumber,
      styleCode: orders.styleCode,
      buyerName: buyers.name,
      quantity: orders.quantity,
      cmtRate: orders.cmtRate,
      totalValue: sql<number>`(${orders.quantity} * COALESCE(${orders.cmtRate}, 0))`,
      paidAmount: sql<number>`COALESCE(${paid.paidAmount}, 0)`,
      paymentNotes: paid.paymentNotes,
    })
    .from(orders)
    .leftJoin(buyers, eq(orders.buyerId, buyers.id))
    .leftJoin(paid, eq(paid.orderId, orders.id))
    .orderBy(desc(orders.createdAt), asc(orders.poNumber));
  return rows.map((r) => ({ ...r, totalValue: Number(r.totalValue), paidAmount: Number(r.paidAmount) }));
}

/* ----------------------------- Profit summary ---------------------------- */

/**
 * Revenue  = invoices.paid_amount, by invoice issue date.
 * Payroll  = payroll_items.net_amount of FINALIZED/PAID periods whose end date falls in range.
 * Expenses = expenses.amount by expense date.
 */
export async function getProfitSummary(start: string, end: string) {
  const [rev] = await db
    .select({ v: sql<number>`COALESCE(SUM(${invoices.paidAmount}), 0)` })
    .from(invoices)
    .where(and(ne(invoices.status, "VOID"), between(invoices.issueDate, start, end)));
  const [pay] = await db
    .select({ v: sql<number>`COALESCE(SUM(${payrollItems.netAmount}), 0)` })
    .from(payrollItems)
    .innerJoin(payrollPeriods, eq(payrollItems.periodId, payrollPeriods.id))
    .where(and(inArray(payrollPeriods.status, ["FINALIZED", "PAID"]), between(payrollPeriods.periodEnd, start, end)));
  const [exp] = await db
    .select({ v: sql<number>`COALESCE(SUM(${expenses.amount}), 0)` })
    .from(expenses)
    .where(between(expenses.expenseDate, start, end));
  const revenue = Number(rev.v);
  const payroll = Number(pay.v);
  const opsExpenses = Number(exp.v);
  return { revenue, payroll, opsExpenses, netProfit: revenue - payroll - opsExpenses };
}

/**
 * Everything the printed buyer invoice needs for one order: order and buyer details,
 * value (qty × CMT rate) and the non-void invoices with their payment log.
 */
export async function getInvoiceStatement(orderId: string) {
  const [order] = await db
    .select({
      id: orders.id,
      poNumber: orders.poNumber,
      styleCode: orders.styleCode,
      description: orders.description,
      quantity: orders.quantity,
      cmtRate: orders.cmtRate,
      totalValue: sql<number>`(${orders.quantity} * COALESCE(${orders.cmtRate}, 0))`,
      deadline: orders.deadline,
      buyerName: buyers.name,
      buyerContact: buyers.contactName,
      buyerAddress: buyers.address,
      buyerPhone: buyers.phone,
      buyerEmail: buyers.email,
    })
    .from(orders)
    .leftJoin(buyers, eq(orders.buyerId, buyers.id))
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) return null;

  const invoiceRows = await db
    .select({
      id: invoices.id,
      invoiceNumber: invoices.invoiceNumber,
      issueDate: invoices.issueDate,
      dueDate: invoices.dueDate,
      paidAmount: invoices.paidAmount,
      paymentNotes: invoices.paymentNotes,
    })
    .from(invoices)
    .where(and(eq(invoices.orderId, orderId), ne(invoices.status, "VOID")))
    .orderBy(asc(invoices.createdAt));

  const paidAmount = invoiceRows.reduce((sum, r) => sum + Number(r.paidAmount), 0);
  return { order: { ...order, totalValue: Number(order.totalValue) }, invoices: invoiceRows, paidAmount };
}
