import { z } from "zod";
import { MACHINE_STATUS, MACHINE_TYPES, WAGE_TYPES } from "@/lib/db/schema";
import type { Messages } from "@/lib/i18n";
import { blankToNull, blankToUndefined, notNegative, optionalText, text } from "./fields";

export const idSchema = (t: Messages) => z.string({ error: t.validation.recordId }).min(1, t.validation.recordId);

export const workerSchema = (t: Messages) =>
  z.object({
    employeeCode: text(t, t.resources.employeeCode, 2),
    name: text(t, t.common.name, 2),
    skill: z.preprocess((v) => (v == null ? "" : v), z.string().trim()),
    wageType: z.enum(WAGE_TYPES, { error: t.validation.chooseWageType }),
    wageRate: notNegative(t, t.validation.fields.wageRate),
  });

export const machineSchema = (t: Messages) =>
  z.object({
    code: text(t, t.common.code),
    name: text(t, t.common.name),
    type: z.enum(MACHINE_TYPES, { error: t.validation.chooseMachineType }),
    status: machineStatusSchema(t),
    location: optionalText(),
    assignedWorkerId: z.preprocess(blankToNull, z.uuid(t.validation.chooseWorker).nullable()),
  });

export const machineStatusSchema = (t: Messages) => z.enum(MACHINE_STATUS, { error: t.validation.chooseStatus });

export const buyerSchema = (t: Messages) =>
  z.object({
    name: text(t, t.common.name, 2),
    contactName: optionalText(),
    phone: optionalText(),
    email: z.preprocess(blankToUndefined, z.email(t.validation.email).optional()),
    defaultCmtRate: z.preprocess(blankToUndefined, notNegative(t, t.validation.fields.defaultCmtRate).optional()),
  });
