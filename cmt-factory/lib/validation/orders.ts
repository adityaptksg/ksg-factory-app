import { z } from "zod";
import { ORDER_STATUS } from "@/lib/db/schema";

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
/** Checkbox: FormData sends "on" when checked and nothing when unchecked. */
const toBool = (v: unknown) => v === true || v === "on" || v === "true";

/** "YYYY-MM-DD" (factory day, Asia/Jakarta) or a Date → Date at local midnight. */
const deadline = z.preprocess(
  (v) => {
    if (v instanceof Date) return v;
    if (typeof v !== "string" || v.trim() === "") return undefined;
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00+07:00`) : new Date(v);
  },
  z.date({ error: "Enter a valid deadline." }).optional(),
);

export const orderSchema = z.object({
  poNumber: z.string().trim().min(2, "PO number must be at least 2 characters."),
  buyerId: z.uuid("Choose a buyer."),
  styleCode: z.preprocess(blankToUndefined, z.string().trim().optional()),
  quantity: z.coerce
    .number({ error: "Quantity must be a number." })
    .int("Quantity must be a whole number.")
    .positive("Quantity must be greater than 0."),
  cmtRate: z.preprocess(
    blankToUndefined,
    z.coerce.number({ error: "CMT rate must be a number." }).min(0, "CMT rate cannot be negative.").optional(),
  ),
  deadline,
  isFabricReceived: z.preprocess(toBool, z.boolean()),
});

export const orderStatusSchema = z.enum(ORDER_STATUS, { error: "Choose a valid status." });
