import "server-only";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { attendance, leaveRequests } from "@/lib/db/schema";
import { eachDate } from "@/lib/attendance-rules";
import type { I18n, Messages } from "@/lib/i18n";
import type { LeaveType } from "@/lib/leave-labels";

export type LeaveInput = { leaveType: LeaveType; startDate: string; endDate: string; reason: string };

/** Files a request for the employee's own worker. Refuses dates already requested or approved. */
export function createLeaveRequest(workerId: string, data: LeaveInput, { t, f }: I18n) {
  return db.transaction((tx) => {
    const clash = tx
      .select({ s: leaveRequests.startDate, e: leaveRequests.endDate })
      .from(leaveRequests)
      .where(and(
        eq(leaveRequests.workerId, workerId),
        inArray(leaveRequests.status, ["PENDING", "APPROVED"]),
        lte(leaveRequests.startDate, data.endDate),
        gte(leaveRequests.endDate, data.startDate),
      ))
      .get();
    if (clash) {
      return { ok: false as const, error: t.portal.leaveClash(f.businessDate(clash.s), f.businessDate(clash.e)) };
    }
    const row = tx.insert(leaveRequests).values({ ...data, workerId }).returning({ id: leaveRequests.id }).get();
    return { ok: true as const, id: row.id };
  }, { behavior: "immediate" });
}

/**
 * Approves or rejects a pending request. Approving writes status LEAVE into `attendance` for
 * each date, so the Timesheet, the Attendance page and payroll all agree. A date already
 * recorded as worked is kept as worked (it is paid); those dates are returned in `keptDates`.
 */
export function decideLeave(
  id: string, decision: "APPROVED" | "REJECTED", note: string | undefined, deciderId: string, t: Messages,
) {
  return db.transaction((tx) => {
    const request = tx.select().from(leaveRequests).where(eq(leaveRequests.id, id)).get();
    if (!request) return { ok: false as const, status: 404, error: t.timesheet.requestNotFound };
    if (request.status !== "PENDING") {
      const error = request.status === "APPROVED" ? t.timesheet.alreadyApproved : t.timesheet.alreadyRejected;
      return { ok: false as const, status: 409, error };
    }
    tx.update(leaveRequests)
      .set({ status: decision, decidedBy: deciderId, decidedAt: new Date(), decisionNote: note ?? null })
      .where(eq(leaveRequests.id, id))
      .run();

    const keptDates: string[] = [];
    if (decision === "APPROVED") {
      for (const date of eachDate(request.startDate, request.endDate)) {
        const written = tx
          .insert(attendance)
          .values({ attendanceDate: date, workerId: request.workerId, status: "LEAVE", hoursWorked: 0, recordedBy: deciderId })
          .onConflictDoUpdate({
            target: [attendance.attendanceDate, attendance.workerId],
            set: { status: "LEAVE", hoursWorked: 0, recordedBy: deciderId },
            setWhere: inArray(attendance.status, ["ABSENT", "LEAVE"]),
          })
          .run();
        if (written.changes === 0) keptDates.push(date);
      }
    }
    return { ok: true as const, workerId: request.workerId, keptDates };
  }, { behavior: "immediate" });
}
