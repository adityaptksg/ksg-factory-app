import "server-only";
import { and, asc, between, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  leaveRequests, lineBalanceOperations, lineBalanceSheets, orders, productionEntries, user, workers,
} from "@/lib/db/schema";
import { ACTIVE_ORDER_STATUS } from "@/lib/data/orders";
import { addDays, eachDate, factoryTime, hoursBetween } from "@/lib/attendance-rules";
import { calculateTargetOutput, percentAchieved } from "@/lib/target-math";
import { currentPunch } from "@/lib/time-clock";

/*
 * Everything an EMPLOYEE can read. Every query is filtered by the worker linked to the
 * signed-in account, never by anything the browser sends, and projects explicit columns:
 * no wages, CMT rates, buyers, order numbers or other workers.
 */

/** The active worker behind this login; null when none is linked or the worker is archived. */
export function getLinkedWorker(userId: string) {
  return (
    db
      .select({ id: workers.id, name: workers.name, employeeCode: workers.employeeCode })
      .from(user)
      .innerJoin(workers, eq(user.workerId, workers.id))
      .where(and(eq(user.id, userId), eq(workers.isActive, true)))
      .get() ?? null
  );
}

export type ClockState =
  | { state: "NONE" }
  | { state: "IN"; since: string; clockInAt: number; startedYesterday: boolean }
  | { state: "OUT"; since: string; until: string; hours: number };

export function getClockState(workerId: string, today: string): ClockState {
  const punch = currentPunch(db, workerId, new Date());
  if (!punch) return { state: "NONE" };
  const since = factoryTime(punch.clockInAt);
  if (!punch.clockOutAt) {
    return { state: "IN", since, clockInAt: punch.clockInAt.getTime(), startedYesterday: punch.workDate !== today };
  }
  return { state: "OUT", since, until: factoryTime(punch.clockOutAt), hours: hoursBetween(punch.clockInAt, punch.clockOutAt) };
}

/** Own output per day for today and the 7 days before it, newest first. */
export function getOwnOutput(workerId: string, today: string) {
  const start = addDays(today, -7);
  const rows = db
    .select({
      date: productionEntries.entryDate,
      good: productionEntries.qtyStitched,
      rework: productionEntries.qtyRework,
      seconds: lineBalanceOperations.secondsPerPiece,
      shiftHours: lineBalanceSheets.workHoursPerDay,
      efficiency: lineBalanceSheets.efficiencyFactor,
    })
    .from(productionEntries)
    .leftJoin(lineBalanceOperations, eq(productionEntries.operationId, lineBalanceOperations.id))
    .leftJoin(lineBalanceSheets, eq(lineBalanceOperations.sheetId, lineBalanceSheets.id))
    .where(and(eq(productionEntries.workerId, workerId), between(productionEntries.entryDate, start, today)))
    .all();

  return eachDate(start, today).reverse().map((date) => {
    let good = 0, rework = 0, target = 0, targetedGood = 0;
    for (const r of rows) {
      if (r.date !== date) continue;
      good += r.good;
      rework += r.rework;
      const t = r.seconds != null && r.shiftHours != null && r.efficiency != null
        ? calculateTargetOutput(r.seconds, r.shiftHours, r.efficiency)
        : 0;
      if (t > 0) {
        target += t;
        targetedGood += r.good; // same basis as /production: work without a target is left out of the %
      }
    }
    return { date, good, rework, target: target > 0 ? Math.round(target) : null, pct: percentAchieved(targetedGood, target) };
  });
}

/** Line-balance operations assigned to this worker on active orders, with the daily target of each. */
export function getOwnOperations(workerId: string) {
  return db
    .select({
      id: lineBalanceOperations.id,
      name: lineBalanceOperations.name,
      seconds: lineBalanceOperations.secondsPerPiece,
      shiftHours: lineBalanceSheets.workHoursPerDay,
      efficiency: lineBalanceSheets.efficiencyFactor,
    })
    .from(lineBalanceOperations)
    .innerJoin(lineBalanceSheets, eq(lineBalanceOperations.sheetId, lineBalanceSheets.id))
    .innerJoin(orders, eq(lineBalanceSheets.orderId, orders.id))
    .where(and(eq(lineBalanceOperations.workerId, workerId), inArray(orders.status, ACTIVE_ORDER_STATUS)))
    .orderBy(asc(lineBalanceOperations.name))
    .all()
    .map((o) => ({ id: o.id, name: o.name, target: Math.round(calculateTargetOutput(o.seconds, o.shiftHours, o.efficiency)) }));
}

export function getOwnLeave(workerId: string) {
  return db
    .select({
      id: leaveRequests.id,
      leaveType: leaveRequests.leaveType,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      reason: leaveRequests.reason,
      status: leaveRequests.status,
      note: leaveRequests.decisionNote,
    })
    .from(leaveRequests)
    .where(eq(leaveRequests.workerId, workerId))
    .orderBy(desc(leaveRequests.startDate), desc(leaveRequests.createdAt))
    .limit(50)
    .all();
}
