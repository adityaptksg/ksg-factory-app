/**
 * Types and helpers for /production. Client-safe: type-only imports from the schema.
 */
import type { ATTENDANCE_STATUS, WORKER_SECTIONS } from "@/lib/db/schema";

export type AttendanceStatus = (typeof ATTENDANCE_STATUS)[number];
export type WorkerSection = (typeof WORKER_SECTIONS)[number];

/** Statuses a supervisor can toggle on /production/attendance (LEAVE is shown but not offered). */
export const ATTENDANCE_TOGGLE = ["PRESENT", "LATE", "HALF_DAY", "ABSENT"] as const;
export type AttendanceToggle = (typeof ATTENDANCE_TOGGLE)[number];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** A valid "YYYY-MM-DD" search param, or null. */
export function parseDateParam(value: string | string[] | undefined): string | null {
  if (typeof value !== "string" || !DATE_RE.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value ? null : value;
}
