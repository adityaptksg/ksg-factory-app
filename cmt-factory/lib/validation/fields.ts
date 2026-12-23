import { z } from "zod";
import type { Messages } from "@/lib/i18n";
import { parseDateParam } from "@/lib/production-labels";

/*
 * Building blocks for the form schemas. Every schema is a function of the texts `t`, so its
 * errors come out in the caller's language. Form fields arrive as strings.
 */

export const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
export const blankToNull = (v: unknown) => (v == null || (typeof v === "string" && v.trim() === "") ? null : v);

export const text = (t: Messages, label: string, min = 1) =>
  z
    .string({ error: t.validation.required(label) })
    .trim()
    .min(min, min === 1 ? t.validation.required(label) : t.validation.minChars(label, min));

export const optionalText = () => z.preprocess(blankToUndefined, z.string().trim().optional());

export const optionalNote = (t: Messages, label: string, max = 500) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max, t.validation.maxChars(label, max)).optional());

/** "YYYY-MM-DD" that exists on the calendar. */
export const businessDate = (t: Messages, label: string) =>
  z
    .string({ error: t.validation.required(label) })
    .refine((v) => parseDateParam(v) !== null, { message: t.validation.date(label) });

export const number = (t: Messages, label: string) =>
  z.coerce.number({ error: t.validation.number(label) });

export const notNegative = (t: Messages, label: string) => number(t, label).min(0, t.validation.notNegative(label));
export const positive = (t: Messages, label: string) => number(t, label).positive(t.validation.positive(label));
