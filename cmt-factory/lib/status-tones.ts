/**
 * Badge tone per status, so the same state always reads in the same colour.
 * Client-safe: type-only imports.
 */
import type { OrderStatus } from "@/lib/orders-labels";
import type { MachineStatus } from "@/lib/resources-labels";
import type { PayrollStatus } from "@/lib/finance-labels";

export type Tone = "neutral" | "info" | "progress" | "violet" | "success" | "warning" | "danger";

export const ORDER_STATUS_TONES: Record<OrderStatus, Tone> = {
  PENDING: "neutral",
  CUTTING: "info",
  STITCHING: "progress",
  FINISHING: "violet",
  DELIVERED: "success",
};

export const MACHINE_STATUS_TONES: Record<MachineStatus, Tone> = {
  WORKING: "success",
  MAINTENANCE: "warning",
  BROKEN: "danger",
};

export const PAYROLL_STATUS_TONES: Record<PayrollStatus, Tone> = {
  DRAFT: "neutral",
  FINALIZED: "info",
  PAID: "success",
};

export const fabricTone = (received: boolean): Tone => (received ? "success" : "warning");

/** Billing: paid against the order's total value (qty × CMT rate). */
export function paymentStatus(paid: number, total: number): { key: "PAID" | "PARTIAL" | "UNPAID"; tone: Tone } {
  if (total > 0 && paid >= total) return { key: "PAID", tone: "success" };
  if (paid > 0) return { key: "PARTIAL", tone: "warning" };
  return { key: "UNPAID", tone: "danger" };
}
