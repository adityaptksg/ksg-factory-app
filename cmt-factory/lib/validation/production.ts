import { z } from "zod";
import type { Messages } from "@/lib/i18n";
import { blankToUndefined, businessDate, notNegative, number, optionalNote } from "./fields";

/** The Select sentinel "none" also means "not provided". */
const noneToNull = (v: unknown) => (v == null || (typeof v === "string" && (v.trim() === "" || v === "none")) ? null : v);
const blankToZero = (v: unknown) => (typeof v === "string" && v.trim() === "" ? 0 : v);

const qty = (t: Messages, label: string) =>
  z.preprocess(
    blankToZero,
    number(t, label).int(t.validation.whole(label)).min(0, t.validation.notNegative(label)),
  );

const hours = (t: Messages) => notNegative(t, t.common.hours).max(24, t.validation.max(t.common.hours, 24));

export const productionEntrySchema = (t: Messages) =>
  z.object({
    entryDate: businessDate(t, t.common.date),
    orderId: z.uuid(t.validation.chooseOrder),
    workerId: z.uuid(t.validation.chooseWorker),
    operationId: z.preprocess(noneToNull, z.uuid(t.validation.chooseOperation).nullable()),
    machineId: z.preprocess(noneToNull, z.uuid(t.validation.chooseMachine).nullable()),
    qtyStitched: qty(t, t.production.goodQtyField),
    qtyRework: qty(t, t.common.rework),
    qtyDefect: qty(t, t.common.defect),
    hoursWorked: z.preprocess(blankToZero, hours(t)),
    notes: optionalNote(t, t.validation.fields.notes),
  });

export const ATTENDANCE_INPUT_STATUS = ["PRESENT", "LATE", "HALF_DAY", "ABSENT"] as const;

export const attendanceSchema = (t: Messages) =>
  z.object({
    attendanceDate: businessDate(t, t.common.date),
    workerId: z.uuid(t.validation.chooseWorker),
    status: z.enum(ATTENDANCE_INPUT_STATUS, { error: t.validation.chooseAttendance }),
    hoursWorked: z.preprocess(blankToUndefined, hours(t).optional()),
  });
