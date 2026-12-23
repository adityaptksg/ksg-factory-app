import "server-only";
import { and, asc, between, count, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { attendance, leaveRequests, timePunches, user, workers } from "@/lib/db/schema";
import { toDateInput } from "@/lib/orders-labels";
import { addDays, eachDate, factoryTime } from "@/lib/attendance-rules";
import type { LeaveStatus, TimesheetStatus } from "@/lib/leave-labels";

/* OWNER and ADMIN only: callers check "timesheet.view" first. Wage columns are never selected. */

/** Longest range shown at once, so the page and printout stay usable. */
export const TIMESHEET_MAX_DAYS = 93;

export type TimesheetRow = {
  date: string;
  workerId: string;
  workerName: string;
  employeeCode: string;
  clockIn: string | null;
  clockOut: string | null;
  /** Null while still clocked in, and when nobody recorded hours. */
  hours: number | null;
  /** Metres from the factory at clock-in / clock-out; null when the day was marked by hand. */
  gps: { in: number; out: number | null } | null;
  status: TimesheetStatus;
};

/**
 * One row per worker per day, newest first. Status and hours come from `attendance`, the same
 * rows payroll uses. A day with no record shows as Absent only if the factory was open that day
 * (someone worked), so Sundays and holidays do not fill up with absences.
 */
export function getTimesheet(range: { start: string; end: string }, workerId: string | null): TimesheetRow[] {
  const { start, end } = range;
  const today = toDateInput(new Date());

  const people = db
    .select({
      id: workers.id, name: workers.name, employeeCode: workers.employeeCode,
      isActive: workers.isActive, joinDate: workers.joinDate, createdAt: workers.createdAt,
    })
    .from(workers)
    .where(workerId ? eq(workers.id, workerId) : undefined)
    .orderBy(asc(workers.name), asc(workers.employeeCode))
    .all();
  const records = db
    .select({
      date: attendance.attendanceDate, workerId: attendance.workerId, status: attendance.status,
      checkIn: attendance.checkIn, checkOut: attendance.checkOut, hours: attendance.hoursWorked,
    })
    .from(attendance)
    .where(and(between(attendance.attendanceDate, start, end), workerId ? eq(attendance.workerId, workerId) : undefined))
    .all();
  const punches = db
    .select({
      date: timePunches.workDate, workerId: timePunches.workerId, clockInAt: timePunches.clockInAt,
      clockOutAt: timePunches.clockOutAt, inDistance: timePunches.clockInDistance, outDistance: timePunches.clockOutDistance,
    })
    .from(timePunches)
    .where(and(between(timePunches.workDate, start, end), workerId ? eq(timePunches.workerId, workerId) : undefined))
    .all();
  const openDays = new Set(
    db
      .selectDistinct({ date: attendance.attendanceDate })
      .from(attendance)
      .where(and(between(attendance.attendanceDate, start, end), inArray(attendance.status, ["PRESENT", "LATE", "HALF_DAY"])))
      .all()
      .map((r) => r.date),
  );

  const key = (date: string, id: string) => `${date}|${id}`;
  const recordBy = new Map(records.map((r) => [key(r.date, r.workerId), r]));
  const punchBy = new Map(punches.map((p) => [key(p.date, p.workerId), p]));

  const rows: TimesheetRow[] = [];
  for (const date of eachDate(start, end).reverse()) {
    for (const w of people) {
      const record = recordBy.get(key(date, w.id));
      const punch = punchBy.get(key(date, w.id));
      let status: TimesheetStatus;
      if (record) status = record.status;
      else {
        const employed = w.isActive && date >= (w.joinDate ?? toDateInput(w.createdAt));
        if (!employed || date > today) continue;
        if (date === today) status = "NOT_IN";
        else if (openDays.has(date)) status = "ABSENT";
        else continue;
      }
      const stillIn = punch != null && punch.clockOutAt == null && date >= addDays(today, -1);
      rows.push({
        date,
        workerId: w.id,
        workerName: w.name,
        employeeCode: w.employeeCode,
        clockIn: punch ? factoryTime(punch.clockInAt) : (record?.checkIn ?? null),
        clockOut: punch ? (punch.clockOutAt ? factoryTime(punch.clockOutAt) : null) : (record?.checkOut ?? null),
        hours: stillIn ? null : record?.hours || null,
        gps: punch ? { in: punch.inDistance, out: punch.outDistance } : null,
        status,
      });
    }
  }
  return rows;
}

/** Everyone who can appear in the timesheet, for the employee filter. */
export function listTimesheetWorkers() {
  return db
    .select({ id: workers.id, name: workers.name, employeeCode: workers.employeeCode })
    .from(workers)
    .orderBy(asc(workers.name))
    .all();
}

export function countPendingLeave(): number {
  return db.select({ n: count() }).from(leaveRequests).where(eq(leaveRequests.status, "PENDING")).get()!.n;
}

export function listLeaveRequests(status: LeaveStatus | null) {
  return db
    .select({
      id: leaveRequests.id,
      workerName: workers.name,
      employeeCode: workers.employeeCode,
      leaveType: leaveRequests.leaveType,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      reason: leaveRequests.reason,
      status: leaveRequests.status,
      note: leaveRequests.decisionNote,
      decidedByName: user.name,
    })
    .from(leaveRequests)
    .innerJoin(workers, eq(leaveRequests.workerId, workers.id))
    .leftJoin(user, eq(leaveRequests.decidedBy, user.id))
    .where(status ? eq(leaveRequests.status, status) : undefined)
    .orderBy(desc(leaveRequests.createdAt), desc(leaveRequests.startDate))
    .limit(200)
    .all();
}
