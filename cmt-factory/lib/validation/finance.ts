import { z } from "zod";
import { EXPENSE_CATEGORIES } from "@/lib/db/schema";
import type { Messages } from "@/lib/i18n";
import { blankToUndefined, businessDate, notNegative, optionalNote, optionalText, positive, text } from "./fields";

export const expenseSchema = (t: Messages) =>
  z.object({
    expenseDate: businessDate(t, t.common.date),
    category: z.enum(EXPENSE_CATEGORIES, { error: t.validation.chooseCategory }),
    description: text(t, t.common.description, 2),
    amount: z.preprocess(blankToUndefined, notNegative(t, t.common.amount)),
    paymentMethod: optionalText(),
  });

export const dateRangeSchema = (t: Messages) =>
  z
    .object({ startDate: businessDate(t, t.common.startDate), endDate: businessDate(t, t.common.endDate) })
    .refine((r) => r.startDate <= r.endDate, { message: t.validation.endAfterStart, path: ["endDate"] });

export const payrollAdjustmentSchema = (t: Messages) =>
  z.object({
    bonus: z.preprocess((v) => blankToUndefined(v) ?? 0, notNegative(t, t.common.bonus)),
    deduction: z.preprocess((v) => blankToUndefined(v) ?? 0, notNegative(t, t.common.deduction)),
  });

export const paymentSchema = (t: Messages) =>
  z.object({
    amount: z.preprocess(blankToUndefined, positive(t, t.common.amount)),
    paymentNotes: optionalNote(t, t.validation.fields.notes),
  });
