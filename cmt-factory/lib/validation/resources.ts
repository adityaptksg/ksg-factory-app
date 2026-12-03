import { z } from "zod";
import { MACHINE_STATUS, MACHINE_TYPES, WAGE_TYPES } from "@/lib/db/schema";

/** Form fields arrive as strings; treat "" as "not provided". */
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const optionalText = z.preprocess(blankToUndefined, z.string().trim().optional());

export const idSchema = z.string().min(1, "Missing record id.");

export const workerSchema = z.object({
  employeeCode: z.string().trim().min(2, "Employee code must be at least 2 characters."),
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  skill: z.preprocess((v) => (v == null ? "" : v), z.string().trim()),
  wageType: z.enum(WAGE_TYPES, { error: "Wage type must be Daily or Piece-rate." }),
  wageRate: z.coerce.number({ error: "Wage rate must be a number." }).min(0, "Wage rate cannot be negative."),
});

export const machineSchema = z.object({
  code: z.string().trim().min(1, "Code is required."),
  name: z.string().trim().min(1, "Name is required."),
  type: z.enum(MACHINE_TYPES, { error: "Choose a valid machine type." }),
  status: z.enum(MACHINE_STATUS, { error: "Choose a valid status." }),
  location: optionalText,
  assignedWorkerId: z.preprocess(blankToNull, z.uuid("Choose a valid worker.").nullable().optional()),
});

export const machineStatusSchema = z.enum(MACHINE_STATUS, { error: "Choose a valid status." });

export const buyerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  contactName: optionalText,
  phone: optionalText,
  email: z.preprocess(blankToUndefined, z.email("Enter a valid email address.").optional()),
  defaultCmtRate: z.preprocess(
    blankToUndefined,
    z.coerce.number({ error: "Default CMT rate must be a number." }).min(0, "Default CMT rate cannot be negative.").optional(),
  ),
});
