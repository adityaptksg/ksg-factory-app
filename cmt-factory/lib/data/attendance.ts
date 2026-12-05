import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { attendance, workers } from "@/lib/db/schema";

/**
 * Every active worker, left-joined to that day's attendance (status null = not yet marked).
 * Wage columns are never selected.
 */
export async function getDailyAttendance(date: string) {
  return db
    .select({
      workerId: workers.id,
      workerName: workers.name,
      employeeCode: workers.employeeCode,
      section: workers.section,
      status: attendance.status,
      hoursWorked: attendance.hoursWorked,
      id: attendance.id,
    })
    .from(workers)
    .leftJoin(attendance, and(eq(attendance.workerId, workers.id), eq(attendance.attendanceDate, date)))
    .where(eq(workers.isActive, true))
    .orderBy(asc(workers.name));
}
