/**
 * Types for resource enums. Client-safe: type-only imports from the schema,
 * so drizzle never lands in the browser bundle.
 */
import type { MACHINE_STATUS, MACHINE_TYPES, WAGE_TYPES } from "@/lib/db/schema";

export type MachineType = (typeof MACHINE_TYPES)[number];
export type MachineStatus = (typeof MACHINE_STATUS)[number];
export type WageType = (typeof WAGE_TYPES)[number];

/** Label map → items for a Select. */
export function toItems<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}
