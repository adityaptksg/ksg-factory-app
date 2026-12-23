import { z } from "zod";
import { ORDER_STATUS } from "@/lib/db/schema";
import type { Messages } from "@/lib/i18n";
import { blankToUndefined, notNegative, number, optionalText, text } from "./fields";

/** Checkbox: FormData sends "on" when checked and nothing when unchecked. */
const toBool = (v: unknown) => v === true || v === "on" || v === "true";

/** "YYYY-MM-DD" (factory day, Asia/Jakarta) or a Date → Date at local midnight. */
const deadline = (t: Messages) =>
  z.preprocess(
    (v) => {
      if (v instanceof Date) return v;
      if (typeof v !== "string" || v.trim() === "") return undefined;
      return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00+07:00`) : new Date(v);
    },
    z.date({ error: t.validation.deadline }).optional(),
  );

export const orderSchema = (t: Messages) =>
  z.object({
    poNumber: text(t, t.common.poNumberField, 2),
    buyerId: z.uuid(t.validation.chooseBuyer),
    styleCode: optionalText(),
    quantity: number(t, t.common.quantity)
      .int(t.validation.whole(t.common.quantity))
      .positive(t.validation.positive(t.common.quantity)),
    cmtRate: z.preprocess(blankToUndefined, notNegative(t, t.validation.fields.cmtRate).optional()),
    deadline: deadline(t),
    isFabricReceived: z.preprocess(toBool, z.boolean()),
  });

export const orderStatusSchema = (t: Messages) => z.enum(ORDER_STATUS, { error: t.validation.chooseStatus });
