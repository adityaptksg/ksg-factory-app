/**
 * Display labels and date helpers for orders. Client-safe: type-only imports from the schema.
 */
import type { ORDER_STATUS } from "@/lib/db/schema";

export type OrderStatus = (typeof ORDER_STATUS)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Pending",
  CUTTING: "Cutting",
  STITCHING: "Stitching",
  FINISHING: "Finishing",
  DELIVERED: "Delivered",
};

const TZ = "Asia/Jakarta";

/** Date → "YYYY-MM-DD" in factory time, for <input type="date">. */
export function toDateInput(value: Date | null | undefined): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
}

/** Date → "12 Jan 2025" in factory time. */
export function formatDate(value: Date | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(value);
}

export function formatNumber(value: number, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits }).format(value);
}
