import { z } from "zod";
import { ROLES } from "@/lib/db/schema";
import type { Messages } from "@/lib/i18n";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-policy";
import { text } from "./fields";

export const roleSchema = (t: Messages) => z.enum(ROLES, { error: t.validation.chooseRole });

const password = (t: Messages) =>
  z
    .string({ error: t.validation.required(t.common.password) })
    .min(MIN_PASSWORD_LENGTH, t.validation.minChars(t.common.password, MIN_PASSWORD_LENGTH))
    .max(MAX_PASSWORD_LENGTH, t.validation.maxChars(t.common.password, MAX_PASSWORD_LENGTH));

/** Form fields arrive as strings; a blank one must fail as "required", never become 0. */
const requiredNumber = (t: Messages, label: string) =>
  z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : Number(v)) : v),
    z.number({ error: t.validation.requiredNumber(label) }),
  );
const coordinate = (t: Messages, label: string, max: number) =>
  requiredNumber(t, label).refine((n) => Math.abs(n) <= max, t.validation.between(label, -max, max));
const wholeNumber = (t: Messages, label: string, min: number, max: number) =>
  requiredNumber(t, label).refine(
    (n) => Number.isInteger(n) && n >= min && n <= max,
    t.validation.wholeBetween(label, min, max),
  );

export const createUserSchema = (t: Messages) =>
  z.object({
    name: text(t, t.common.name, 2),
    email: z.string({ error: t.validation.email }).trim().toLowerCase().pipe(z.email(t.validation.email)),
    password: password(t),
    role: roleSchema(t),
    workerId: z.string().optional(),
  });

export const factorySettingsSchema = (t: Messages) =>
  z.object({
    latitude: coordinate(t, t.validation.fields.latitude, 90),
    longitude: coordinate(t, t.validation.fields.longitude, 180),
    radiusMeters: wholeNumber(t, t.validation.fields.radius, 20, 5000),
    shiftStart: z.string({ error: t.validation.shiftStart }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, t.validation.shiftStart),
    lateGraceMinutes: wholeNumber(t, t.validation.fields.grace, 0, 240),
  });

export const resetPasswordSchema = (t: Messages) => z.object({ newPassword: password(t) });
