import { addDays } from "@/lib/attendance-rules";
import { TIMESHEET_MAX_DAYS } from "@/lib/data/timesheet";
import { resolveRange } from "@/lib/finance-labels";
import { toDateInput } from "@/lib/orders-labels";

type Param = string | string[] | undefined;

/** ?start=&end=&workerId= → a valid range (default: this month), shortened when it is too long. */
export function resolveTimesheetQuery(params: { start?: Param; end?: Param; workerId?: Param }) {
  const { start, end } = resolveRange(params, toDateInput(new Date()));
  const longest = addDays(start, TIMESHEET_MAX_DAYS - 1);
  const workerId = typeof params.workerId === "string" && params.workerId ? params.workerId : null;
  return { start, end: end > longest ? longest : end, shortened: end > longest, workerId };
}
