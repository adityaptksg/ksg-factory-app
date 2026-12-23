/**
 * Types and date helpers for orders. Client-safe: type-only imports from the schema.
 */
import type { ORDER_STATUS } from "@/lib/db/schema";

export type OrderStatus = (typeof ORDER_STATUS)[number];

const TZ = "Asia/Jakarta";

/** Date → "YYYY-MM-DD" in factory time, for <input type="date">. */
export function toDateInput(value: Date | null | undefined): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
}
