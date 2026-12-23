import { z } from "zod";
import { LEAVE_TYPES } from "@/lib/db/schema";
import type { Messages } from "@/lib/i18n";
import { addDays } from "@/lib/attendance-rules";
import { businessDate, optionalNote } from "./fields";

/** No coercion: a missing or null coordinate must fail, never turn into 0. */
export const punchSchema = (t: Messages) => {
  const coordinate = (max: number) =>
    z.number({ error: t.location.needed }).min(-max, t.location.needed).max(max, t.location.needed);
  return z.object({
    action: z.enum(["in", "out"], { error: t.validation.choosePunch }),
    latitude: coordinate(90),
    longitude: coordinate(180),
    accuracy: z.number().min(0).nullish().catch(null),
  });
};

export const LEAVE_MAX_DAYS = 60;
export const LEAVE_MAX_DAYS_BACK = 30;

export const leaveSchema = (t: Messages, today: string) =>
  z
    .object({
      leaveType: z.enum(LEAVE_TYPES, { error: t.validation.chooseLeaveType }),
      startDate: businessDate(t, t.common.startDate),
      endDate: businessDate(t, t.common.endDate),
      reason: z
        .string({ error: t.validation.required(t.common.reason) })
        .trim()
        .min(3, t.validation.shortReason)
        .max(500, t.validation.maxChars(t.common.reason, 500)),
    })
    .refine((v) => v.startDate <= v.endDate, { message: t.validation.endAfterStart, path: ["endDate"] })
    .refine((v) => v.startDate >= addDays(today, -LEAVE_MAX_DAYS_BACK), {
      message: t.validation.leaveTooOld(LEAVE_MAX_DAYS_BACK), path: ["startDate"],
    })
    .refine((v) => v.startDate <= addDays(today, 366), { message: t.validation.leaveTooFar, path: ["startDate"] })
    .refine((v) => v.endDate < addDays(v.startDate, LEAVE_MAX_DAYS), {
      message: t.validation.leaveTooLong(LEAVE_MAX_DAYS), path: ["endDate"],
    });

export const leaveDecisionSchema = (t: Messages) =>
  z.object({
    decision: z.enum(["APPROVED", "REJECTED"], { error: t.validation.chooseDecision }),
    note: optionalNote(t, t.common.note),
  });
