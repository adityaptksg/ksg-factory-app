/**
 * Display labels for resource enums. Client-safe: type-only imports from the schema,
 * so drizzle never lands in the browser bundle.
 */
import type { MACHINE_STATUS, MACHINE_TYPES, WAGE_TYPES } from "@/lib/db/schema";

export type MachineType = (typeof MACHINE_TYPES)[number];
export type MachineStatus = (typeof MACHINE_STATUS)[number];
export type WageType = (typeof WAGE_TYPES)[number];

export const MACHINE_TYPE_LABELS: Record<MachineType, string> = {
  SINGLE_NEEDLE: "Single needle",
  OVERLOCK: "Overlock",
  COVERSTITCH: "Coverstitch",
  BUTTONHOLE: "Buttonhole",
  CUTTING: "Cutting",
};

export const MACHINE_STATUS_LABELS: Record<MachineStatus, string> = {
  WORKING: "Working",
  MAINTENANCE: "Maintenance",
  BROKEN: "Broken",
};

export const WAGE_TYPE_LABELS: Record<WageType, string> = {
  DAILY: "Daily",
  PIECE_RATE: "Piece-rate",
};

/** e.g. 85000 → "Rp 85,000" */
const idr = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "IDR",
  currencyDisplay: "narrowSymbol",
  maximumFractionDigits: 0,
});
export function formatIDR(value: number | null | undefined): string {
  return value == null ? "—" : idr.format(value);
}

export function toItems<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}
