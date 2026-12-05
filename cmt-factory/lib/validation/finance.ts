import { z } from "zod";
import { EXPENSE_CATEGORIES } from "@/lib/db/schema";
import { parseDateParam } from "@/lib/production-labels";

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const businessDate = (label: string) =>
  z.string({ error: `${label} is required.` }).refine((v) => parseDateParam(v) !== null, {
    message: `${label} must be a valid date (YYYY-MM-DD).`,
  });

const money = (label: string) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .refine(Number.isFinite, `${label} must be a number.`)
    .min(0, `${label} cannot be negative.`);

export const expenseSchema = z.object({
  expenseDate: businessDate("Date"),
  category: z.enum(EXPENSE_CATEGORIES, { error: "Choose a valid category." }),
  description: z.string().trim().min(2, "Description must be at least 2 characters."),
  amount: z.preprocess(blankToUndefined, money("Amount")),
  paymentMethod: z.preprocess(blankToUndefined, z.string().trim().optional()),
});

export const dateRangeSchema = z
  .object({ startDate: businessDate("Start date"), endDate: businessDate("End date") })
  .refine((r) => r.startDate <= r.endDate, {
    message: "End date must be on or after the start date.",
    path: ["endDate"],
  });

export const payrollAdjustmentSchema = z.object({
  bonus: z.preprocess((v) => blankToUndefined(v) ?? 0, money("Bonus")),
  deduction: z.preprocess((v) => blankToUndefined(v) ?? 0, money("Deduction")),
});

export const paymentSchema = z.object({
  amount: z.preprocess(
    blankToUndefined,
    z.coerce
      .number({ error: "Amount must be a number." })
      .refine(Number.isFinite, "Amount must be a number.")
      .positive("Amount must be greater than zero."),
  ),
  paymentNotes: z.preprocess(blankToUndefined, z.string().trim().max(500, "Notes must be 500 characters or fewer.").optional()),
});
