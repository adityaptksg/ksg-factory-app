import "server-only";
import { and, asc, between, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  attendance, buyers, expenses, invoices, lineBalanceOperations, lineBalanceSheets, machines, orders,
  payrollItems, payrollPeriods, productionEntries, workers,
} from "@/lib/db/schema";
import { ACTIVE_ORDER_STATUS } from "@/lib/data/orders";
import { calculateLineMetrics } from "@/lib/line-balance-math";
import { percentAchieved } from "@/lib/target-math";

/*
 * getOperationsData is safe for every role: it projects explicit, non-financial columns only
 * (never orders.cmtRate, workers.wage*, or any finance table).
 *
 * getFinancialSnapshot reads SENSITIVE finance tables. The caller must check
 * session.user.role === "OWNER" BEFORE calling it, so no finance SQL runs for other roles.
 */

/* ------------------------------ Operations ------------------------------- */

/** Per-entry daily target, rounded like calculateTargetOutput so /dashboard and /production agree. */
const ENTRY_TARGET_SQL = sql<number | null>`CASE
  WHEN ${productionEntries.operationId} IS NOT NULL AND ${lineBalanceOperations.secondsPerPiece} > 0
  THEN ROUND((3600.0 / ${lineBalanceOperations.secondsPerPiece})
             * ${lineBalanceSheets.workHoursPerDay} * ${lineBalanceSheets.efficiencyFactor}, 2)
END`;

async function getTodayOutput(todayDate: string) {
  const [row] = await db
    .select({
      totalGood: sql<number>`COALESCE(SUM(${productionEntries.qtyStitched}), 0)`,
      totalReworkDefect: sql<number>`COALESCE(SUM(${productionEntries.qtyRework} + ${productionEntries.qtyDefect}), 0)`,
      totalTarget: sql<number>`COALESCE(SUM(${ENTRY_TARGET_SQL}), 0)`,
      // Good pieces on entries that have a target, the same basis /production/output uses for "% vs target".
      targetedGood: sql<number>`COALESCE(SUM(CASE WHEN ${ENTRY_TARGET_SQL} > 0 THEN ${productionEntries.qtyStitched} END), 0)`,
    })
    .from(productionEntries)
    .leftJoin(lineBalanceOperations, eq(productionEntries.operationId, lineBalanceOperations.id))
    .leftJoin(lineBalanceSheets, eq(lineBalanceOperations.sheetId, lineBalanceSheets.id))
    .where(eq(productionEntries.entryDate, todayDate));

  const totalTarget = Number(Number(row.totalTarget).toFixed(2));
  return {
    totalGood: Number(row.totalGood),
    totalReworkDefect: Number(row.totalReworkDefect),
    totalTarget,
    /** null when no entry today has a target to compare against. */
    percentAchieved: percentAchieved(Number(row.targetedGood), totalTarget),
  };
}

async function getTodayAttendance(todayDate: string) {
  const counts = await db
    .select({ status: attendance.status, count: sql<number>`COUNT(*)` })
    .from(attendance)
    .innerJoin(workers, eq(attendance.workerId, workers.id))
    .where(and(eq(attendance.attendanceDate, todayDate), eq(workers.isActive, true)))
    .groupBy(attendance.status);
  const [active] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(workers)
    .where(eq(workers.isActive, true));

  const by = new Map(counts.map((c) => [c.status, Number(c.count)]));
  const present = by.get("PRESENT") ?? 0;
  const late = by.get("LATE") ?? 0;
  const halfDay = by.get("HALF_DAY") ?? 0;
  const leave = by.get("LEAVE") ?? 0;
  const absent = by.get("ABSENT") ?? 0;
  const totalActive = Number(active.count);
  const unmarked = Math.max(0, totalActive - (present + late + halfDay + leave + absent));
  return { present, late, halfDay, leave, absent, unmarked, totalActive };
}

async function getActiveOrders() {
  const produced = db
    .select({
      orderId: productionEntries.orderId,
      totalProduced: sql<number>`COALESCE(SUM(${productionEntries.qtyStitched}), 0)`.as("total_produced"),
    })
    .from(productionEntries)
    .groupBy(productionEntries.orderId)
    .as("produced");

  const rows = await db
    .select({
      id: orders.id,
      poNumber: orders.poNumber,
      buyerName: buyers.name,
      styleCode: orders.styleCode,
      status: orders.status,
      deadline: orders.deadline,
      quantity: orders.quantity,
      totalProduced: sql<number>`COALESCE(${produced.totalProduced}, 0)`,
    })
    .from(orders)
    .leftJoin(buyers, eq(orders.buyerId, buyers.id))
    .leftJoin(produced, eq(produced.orderId, orders.id))
    .where(ne(orders.status, "DELIVERED"))
    .orderBy(sql`${orders.deadline} IS NULL`, asc(orders.deadline), asc(orders.poNumber));

  return rows.map((r) => ({
    ...r,
    // A hand-edited deadline that is not a timestamp reads back as an Invalid Date; treat it as unset.
    deadline: r.deadline && !Number.isNaN(r.deadline.getTime()) ? r.deadline : null,
    totalProduced: Number(r.totalProduced),
  }));
}

async function getMachineAlerts() {
  return db
    .select({
      id: machines.id,
      code: machines.code,
      name: machines.name,
      status: machines.status,
      location: machines.location,
    })
    .from(machines)
    .where(inArray(machines.status, ["MAINTENANCE", "BROKEN"]))
    .orderBy(asc(machines.status), asc(machines.code));
}

/** The operation with the highest DAYS FINISH across all active orders (same math as /line-balance). */
async function getBottleneck() {
  const ops = await db
    .select({
      operationName: lineBalanceOperations.name,
      seq: lineBalanceOperations.seq,
      secondsPerPiece: lineBalanceOperations.secondsPerPiece,
      shiftHours: lineBalanceSheets.workHoursPerDay,
      efficiencyFactor: lineBalanceSheets.efficiencyFactor,
      orderPo: orders.poNumber,
      quantity: orders.quantity,
    })
    .from(lineBalanceOperations)
    .innerJoin(lineBalanceSheets, eq(lineBalanceOperations.sheetId, lineBalanceSheets.id))
    .innerJoin(orders, eq(lineBalanceSheets.orderId, orders.id))
    .where(inArray(orders.status, ACTIVE_ORDER_STATUS))
    .orderBy(asc(orders.poNumber), asc(lineBalanceOperations.seq), asc(lineBalanceOperations.name));

  let best: { operationName: string; orderPo: string; daysFinish: number } | null = null;
  for (const op of ops) {
    const { daysFinish } = calculateLineMetrics(op.secondsPerPiece, op.shiftHours, op.efficiencyFactor, op.quantity);
    if (daysFinish > (best?.daysFinish ?? 0)) {
      best = { operationName: op.operationName, orderPo: op.orderPo, daysFinish };
    }
  }
  return best;
}

export async function getOperationsData(todayDate: string) {
  const [output, attendanceSummary, activeOrders, machineAlerts, bottleneck] = await Promise.all([
    getTodayOutput(todayDate),
    getTodayAttendance(todayDate),
    getActiveOrders(),
    getMachineAlerts(),
    getBottleneck(),
  ]);
  return { output, attendance: attendanceSummary, activeOrders, machineAlerts, bottleneck };
}

export type OperationsData = Awaited<ReturnType<typeof getOperationsData>>;

/* ------------------------------- Financial ------------------------------- */

/**
 * OWNER ONLY — month-to-date snapshot over [startOfMonth, todayDate]. VOID invoices are excluded.
 * Payroll counts FINALIZED/PAID periods that start inside the range.
 */
export async function getFinancialSnapshot(startOfMonth: string, todayDate: string) {
  const [inv] = await db
    .select({
      billed: sql<number>`COALESCE(SUM(${invoices.total}), 0)`,
      collected: sql<number>`COALESCE(SUM(${invoices.paidAmount}), 0)`,
    })
    .from(invoices)
    .where(and(ne(invoices.status, "VOID"), between(invoices.issueDate, startOfMonth, todayDate)));
  const [exp] = await db
    .select({ v: sql<number>`COALESCE(SUM(${expenses.amount}), 0)` })
    .from(expenses)
    .where(between(expenses.expenseDate, startOfMonth, todayDate));
  const [pay] = await db
    .select({ v: sql<number>`COALESCE(SUM(${payrollItems.netAmount}), 0)` })
    .from(payrollItems)
    .innerJoin(payrollPeriods, eq(payrollItems.periodId, payrollPeriods.id))
    .where(
      and(
        inArray(payrollPeriods.status, ["FINALIZED", "PAID"]),
        between(payrollPeriods.periodStart, startOfMonth, todayDate),
      ),
    );

  const billed = Number(inv.billed);
  const collected = Number(inv.collected);
  const expensesTotal = Number(exp.v);
  const payroll = Number(pay.v);
  return {
    billed,
    collected,
    receivables: billed - collected,
    expenses: expensesTotal,
    payroll,
    netProfit: collected - expensesTotal - payroll,
  };
}
