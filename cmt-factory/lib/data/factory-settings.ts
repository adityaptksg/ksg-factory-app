import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { factorySettings } from "@/lib/db/schema";

export const FACTORY_SETTINGS_ID = "factory";

/** The single settings row, or the defaults (no coordinates) when the Owner has not saved any yet. */
export function getFactorySettings() {
  const row = db.select().from(factorySettings).where(eq(factorySettings.id, FACTORY_SETTINGS_ID)).get();
  return {
    latitude: row?.latitude ?? null,
    longitude: row?.longitude ?? null,
    radiusMeters: row?.radiusMeters ?? 150,
    shiftStart: row?.shiftStart ?? "08:00",
    lateGraceMinutes: row?.lateGraceMinutes ?? 15,
  };
}

export type FactorySettings = ReturnType<typeof getFactorySettings>;
