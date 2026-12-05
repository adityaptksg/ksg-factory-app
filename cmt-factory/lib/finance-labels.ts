/**
 * Display labels and date helpers for /finance and /settings. Client-safe: type-only schema imports.
 */
import type { EXPENSE_CATEGORIES, INVOICE_STATUS, PAYROLL_STATUS, ROLES } from "@/lib/db/schema";

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type PayrollStatus = (typeof PAYROLL_STATUS)[number];
export type InvoiceStatus = (typeof INVOICE_STATUS)[number];
export type UserRole = (typeof ROLES)[number];

/** Stored values are already English display text. */
export const EXPENSE_CATEGORY_ITEMS: { value: ExpenseCategory; label: string }[] = [
  "Utilities", "Rent", "Machine Repair", "Supplies", "Petty Cash", "Other",
].map((c) => ({ value: c as ExpenseCategory, label: c }));

export const PAYROLL_STATUS_LABELS: Record<PayrollStatus, string> = {
  DRAFT: "Draft",
  FINALIZED: "Finalized",
  PAID: "Paid",
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: "Unpaid",
  SENT: "Sent",
  PARTIAL: "Partially paid",
  PAID: "Paid",
  VOID: "Void",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  SUPERVISOR: "Supervisor",
};

/** First and last day of the month containing `today` ("YYYY-MM-DD"). */
export function monthRange(today: string): { start: string; end: string } {
  const [y, m] = today.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  return { start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(last).padStart(2, "0")}` };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function validDate(v: string | string[] | undefined): string | null {
  if (typeof v !== "string" || !DATE_RE.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
}

/** ?start=&end= from the URL, defaulting to the month containing `today`. */
export function resolveRange(
  params: { start?: string | string[]; end?: string | string[] },
  today: string,
): { start: string; end: string } {
  const month = monthRange(today);
  const start = validDate(params.start) ?? month.start;
  const end = validDate(params.end) ?? month.end;
  return start <= end ? { start, end } : { start: end, end: start };
}
