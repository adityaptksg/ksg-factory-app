import { z } from "zod";
import { MACHINE_TYPES } from "@/lib/db/schema";

const blankToNull = (v: unknown) => (v == null || (typeof v === "string" && v.trim() === "") ? null : v);

export const operationSchema = z.object({
  name: z.string().trim().min(1, "Operation name is required."),
  machineType: z.enum(MACHINE_TYPES, { error: "Choose a valid machine type." }),
  workerId: z.preprocess(blankToNull, z.uuid("Choose a valid worker.").nullable()),
  secondsPerPiece: z.coerce
    .number({ error: "Time must be a number." })
    .positive("Time must be greater than 0 seconds."),
});

export const sheetSettingsSchema = z.object({
  shiftHours: z.coerce
    .number({ error: "Shift hours must be a number." })
    .positive("Shift hours must be greater than 0.")
    .max(24, "Shift hours cannot exceed 24."),
  efficiencyFactor: z.coerce
    .number({ error: "Efficiency factor must be a number." })
    .positive("Efficiency factor must be greater than 0.")
    .max(1, "Efficiency factor cannot exceed 1 (100%)."),
});
