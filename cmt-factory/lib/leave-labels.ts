/** Types and badge tones for leave and the timesheet. Client-safe: type-only imports from the schema. */
import type { LEAVE_STATUS, LEAVE_TYPES } from "@/lib/db/schema";
import type { AttendanceStatus } from "@/lib/production-labels";
import type { Tone } from "@/lib/status-tones";

export type LeaveType = (typeof LEAVE_TYPES)[number];
export type LeaveStatus = (typeof LEAVE_STATUS)[number];

export const LEAVE_STATUS_TONES: Record<LeaveStatus, Tone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

/** NOT_IN: today, no record yet. Everything else is the attendance status payroll uses. */
export type TimesheetStatus = AttendanceStatus | "NOT_IN";

export const TIMESHEET_STATUS_TONES: Record<TimesheetStatus, Tone> = {
  PRESENT: "success",
  LATE: "warning",
  HALF_DAY: "info",
  LEAVE: "violet",
  ABSENT: "danger",
  NOT_IN: "neutral",
};
