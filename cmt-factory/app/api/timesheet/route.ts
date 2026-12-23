import { handle, json, timesheetApi } from "@/lib/api-guard";
import { getTimesheet } from "@/lib/data/timesheet";
import { resolveTimesheetQuery } from "@/lib/timesheet-query";

export const dynamic = "force-dynamic";

/** OWNER and ADMIN only: the same rows as the Timesheet tab. ?start=&end=&workerId= */
export const GET = (req: Request) =>
  handle(async () => {
    await timesheetApi();
    const { start, end, workerId } = resolveTimesheetQuery(Object.fromEntries(new URL(req.url).searchParams));
    return json({ start, end, rows: getTimesheet({ start, end }, workerId) });
  });
