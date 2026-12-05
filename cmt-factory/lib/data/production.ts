import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  lineBalanceOperations, lineBalanceSheets, machines, orders, productionEntries, workers,
} from "@/lib/db/schema";
import { calculateTargetOutput, percentAchieved } from "@/lib/target-math";
import { ACTIVE_ORDER_STATUS } from "@/lib/data/orders";

/*
 * ZERO FINANCIAL LEAK: every query here projects explicit, non-financial columns.
 * Never select orders.cmtRate, workers.wageType/wageRate, or any finance table.
 */

/** Entries for one business day (optionally one order), each with its target and % achieved. */
export async function getDailyProduction(date: string, orderId?: string | null) {
  const where = orderId
    ? and(eq(productionEntries.entryDate, date), eq(productionEntries.orderId, orderId))
    : eq(productionEntries.entryDate, date);

  const rows = await db
    .select({
      id: productionEntries.id,
      entryDate: productionEntries.entryDate,
      orderId: productionEntries.orderId,
      orderPo: orders.poNumber,
      operationId: productionEntries.operationId,
      operationName: lineBalanceOperations.name,
      secondsPerPiece: lineBalanceOperations.secondsPerPiece,
      shiftHours: lineBalanceSheets.workHoursPerDay,
      efficiencyFactor: lineBalanceSheets.efficiencyFactor,
      workerId: productionEntries.workerId,
      workerName: workers.name,
      machineId: productionEntries.machineId,
      machineName: machines.name,
      qtyStitched: productionEntries.qtyStitched,
      qtyRework: productionEntries.qtyRework,
      qtyDefect: productionEntries.qtyDefect,
      hoursWorked: productionEntries.hoursWorked,
      notes: productionEntries.notes,
    })
    .from(productionEntries)
    .leftJoin(orders, eq(productionEntries.orderId, orders.id))
    .leftJoin(lineBalanceOperations, eq(productionEntries.operationId, lineBalanceOperations.id))
    .leftJoin(lineBalanceSheets, eq(lineBalanceOperations.sheetId, lineBalanceSheets.id))
    .leftJoin(workers, eq(productionEntries.workerId, workers.id))
    .leftJoin(machines, eq(productionEntries.machineId, machines.id))
    .where(where)
    .orderBy(desc(productionEntries.createdAt), asc(workers.name));

  return rows.map(({ secondsPerPiece, shiftHours, efficiencyFactor, ...row }) => {
    const target =
      row.operationId && secondsPerPiece != null && shiftHours != null && efficiencyFactor != null
        ? calculateTargetOutput(secondsPerPiece, shiftHours, efficiencyFactor)
        : null;
    return { ...row, target, pctAchieved: percentAchieved(row.qtyStitched, target) };
  });
}

export type DailyProductionRow = Awaited<ReturnType<typeof getDailyProduction>>[number];

/**
 * Summary strip. % vs target only counts entries that have a target (an operation
 * with a time); general work has no target and is left out of both sums.
 */
export function summarizeProduction(rows: DailyProductionRow[]) {
  let good = 0, rework = 0, defect = 0, targetedGood = 0, targetSum = 0;
  for (const r of rows) {
    good += r.qtyStitched;
    rework += r.qtyRework;
    defect += r.qtyDefect;
    if (r.target != null && r.target > 0) {
      targetedGood += r.qtyStitched;
      targetSum += r.target;
    }
  }
  return { good, rework, defect, pctVsTarget: percentAchieved(targetedGood, targetSum) };
}

/** Operations for one order with their Target O/P (same math as /line-balance). */
export async function getOrderOperationsWithTargets(orderId: string) {
  return (await listOperationOptions([orderId])).map((op) => ({
    id: op.id,
    name: op.name,
    secondsPerPiece: op.secondsPerPiece,
    targetOp: op.targetOp,
  }));
}

/** Operations (with Target O/P) for several orders at once, for the entry form's Operation picker. */
export async function listOperationOptions(orderIds: string[]) {
  if (orderIds.length === 0) return [];
  const rows = await db
    .select({
      id: lineBalanceOperations.id,
      orderId: lineBalanceSheets.orderId,
      name: lineBalanceOperations.name,
      secondsPerPiece: lineBalanceOperations.secondsPerPiece,
      shiftHours: lineBalanceSheets.workHoursPerDay,
      efficiencyFactor: lineBalanceSheets.efficiencyFactor,
    })
    .from(lineBalanceOperations)
    .innerJoin(lineBalanceSheets, eq(lineBalanceOperations.sheetId, lineBalanceSheets.id))
    .where(inArray(lineBalanceSheets.orderId, orderIds))
    .orderBy(asc(lineBalanceOperations.seq), asc(lineBalanceOperations.name));

  return rows.map((r) => ({
    id: r.id,
    orderId: r.orderId as string,
    name: r.name,
    secondsPerPiece: r.secondsPerPiece,
    targetOp: calculateTargetOutput(r.secondsPerPiece, r.shiftHours, r.efficiencyFactor),
  }));
}

/** Orders a supervisor can log output against. PO number only; never pricing. */
export async function listProductionOrderOptions() {
  return db
    .select({ id: orders.id, poNumber: orders.poNumber, styleCode: orders.styleCode })
    .from(orders)
    .where(inArray(orders.status, ACTIVE_ORDER_STATUS))
    .orderBy(desc(orders.createdAt), asc(orders.poNumber));
}

export async function listMachineOptions() {
  return db
    .select({ id: machines.id, code: machines.code, name: machines.name })
    .from(machines)
    .orderBy(asc(machines.code));
}

/** True when the operation belongs to the order's line balance sheet. */
export async function operationBelongsToOrder(operationId: string, orderId: string) {
  const [row] = await db
    .select({ id: lineBalanceOperations.id })
    .from(lineBalanceOperations)
    .innerJoin(lineBalanceSheets, eq(lineBalanceOperations.sheetId, lineBalanceSheets.id))
    .where(and(eq(lineBalanceOperations.id, operationId), eq(lineBalanceSheets.orderId, orderId)))
    .limit(1);
  return Boolean(row);
}
