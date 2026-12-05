import { z } from "zod";

/** Form fields arrive as strings; treat "" (and the Select "none" sentinel) as "not provided". */
const blankToNull = (v: unknown) =>
  v == null || (typeof v === "string" && (v.trim() === "" || v === "none")) ? null : v;
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const businessDateSchema = z.iso.date("Enter a valid date (YYYY-MM-DD).");

const qty = (label: string) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? 0 : v),
    z.coerce.number({ error: `${label} must be a number.` })
      .int(`${label} must be a whole number.`)
      .min(0, `${label} cannot be negative.`),
  );

export const productionEntrySchema = z.object({
  entryDate: businessDateSchema,
  orderId: z.uuid("Choose an order."),
  workerId: z.uuid("Choose a worker."),
  operationId: z.preprocess(blankToNull, z.uuid("Choose a valid operation.").nullable()),
  machineId: z.preprocess(blankToNull, z.uuid("Choose a valid machine.").nullable()),
  qtyStitched: qty("Good qty"),
  qtyRework: qty("Rework"),
  qtyDefect: qty("Defect"),
  hoursWorked: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? 0 : v),
    z.coerce.number({ error: "Hours must be a number." })
      .min(0, "Hours cannot be negative.")
      .max(24, "Hours cannot exceed 24."),
  ),
  notes: z.preprocess(blankToUndefined, z.string().trim().max(500, "Notes are too long.").optional()),
});

export const ATTENDANCE_INPUT_STATUS = ["PRESENT", "LATE", "HALF_DAY", "ABSENT"] as const;

export const attendanceSchema = z.object({
  attendanceDate: businessDateSchema,
  workerId: z.uuid("Choose a worker."),
  status: z.enum(ATTENDANCE_INPUT_STATUS, { error: "Choose Present, Late, Half-Day or Absent." }),
  hoursWorked: z.preprocess(
    blankToUndefined,
    z.coerce.number({ error: "Hours must be a number." })
      .min(0, "Hours cannot be negative.")
      .max(24, "Hours cannot exceed 24.")
      .optional(),
  ),
});
