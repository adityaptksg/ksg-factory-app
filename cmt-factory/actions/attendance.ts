"use server";

import { revalidatePath } from "next/cache";
import { attendance } from "@/lib/db/schema";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { getI18n } from "@/lib/i18n/server";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { attendanceSchema } from "@/lib/validation/production";
import { DEFAULT_SHIFT_HOURS } from "@/lib/data/line-balance";

/** Hours recorded when a status is toggled without an explicit hours value. */
const DEFAULT_HOURS = {
  PRESENT: DEFAULT_SHIFT_HOURS,
  LATE: DEFAULT_SHIFT_HOURS,
  HALF_DAY: DEFAULT_SHIFT_HOURS / 2,
  ABSENT: 0,
} as const;

export async function upsertAttendance(raw: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("production.write");
    const { t } = await getI18n();
    const data = attendanceSchema(t).parse(raw);
    const hoursWorked = data.status === "ABSENT" ? 0 : (data.hoursWorked ?? DEFAULT_HOURS[data.status]);

    // `attendance` has no updated_at column (Loop 0 schema); recorded_by marks the last editor.
    const [row] = await db
      .insert(attendance)
      .values({
        attendanceDate: data.attendanceDate,
        workerId: data.workerId,
        status: data.status,
        hoursWorked,
        recordedBy: session.user.id,
      })
      .onConflictDoUpdate({
        target: [attendance.attendanceDate, attendance.workerId],
        set: { status: data.status, hoursWorked, recordedBy: session.user.id },
      })
      .returning({ id: attendance.id });

    await logAudit(session, "attendance.upsert", "attendance", row.id, { ...data, hoursWorked });
    revalidatePath("/production/attendance");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
