import { MapPinCheck } from "lucide-react";
import { requireTimesheet } from "@/lib/guards";
import { TIMESHEET_MAX_DAYS, getTimesheet, listTimesheetWorkers } from "@/lib/data/timesheet";
import { resolveTimesheetQuery } from "@/lib/timesheet-query";
import { TIMESHEET_STATUS_TONES } from "@/lib/leave-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { DateRangeFilter } from "@/components/finance/date-range-filter";
import { LiveRefresh } from "@/components/live-refresh";
import { PrintButton } from "@/components/print/print-button";
import { PrintHeader, SignatureLines } from "@/components/print/print-parts";
import { EmployeeFilter } from "@/components/timesheet/employee-filter";
import { getI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const COUNTED = ["PRESENT", "LATE", "HALF_DAY", "LEAVE", "ABSENT"] as const;

/** OWNER and ADMIN only. */
export default async function TimesheetPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; end?: string | string[]; workerId?: string | string[] }>;
}) {
  const { t, f } = await getI18n();
  await requireTimesheet();
  const { start, end, shortened, workerId } = resolveTimesheetQuery(await searchParams);
  const workers = listTimesheetWorkers();
  const selected = workers.find((w) => w.id === workerId) ?? null;
  const rows = getTimesheet({ start, end }, workerId);
  const totalHours = rows.reduce((sum, r) => sum + (r.hours ?? 0), 0);
  const period = t.common.period(f.businessDate(start), f.businessDate(end));

  return (
    <section aria-labelledby="timesheet-heading" className="grid grid-cols-1 gap-6 print:gap-4">
      <PrintHeader
        title={t.timesheet.title}
        subtitle={selected ? t.common.personLabel(selected.name, selected.employeeCode) : t.timesheet.allEmployees}
        reference={t.print.period(period)}
        printedAt={f.printDate()}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-end gap-3">
          <DateRangeFilter start={start} end={end} />
          <EmployeeFilter workers={workers} selectedId={selected?.id ?? null} />
        </div>
        <PrintButton label={t.timesheet.printLabel} />
      </div>
      {shortened && (
        <p role="status" className="text-sm text-amber-800 print:hidden">
          {t.timesheet.shortened(TIMESHEET_MAX_DAYS)}
        </p>
      )}

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 id="timesheet-heading" className="text-sm font-normal text-muted-foreground print:hidden">{period}</h2>
          <p className="text-sm text-muted-foreground tabular-nums">
            {COUNTED.map((s) => `${t.enums.timesheetStatus[s]} ${rows.filter((r) => r.status === s).length}`).join(" · ")}
            {" · "}{t.timesheet.totalHours(f.hours(totalHours))}
          </p>
          <LiveRefresh />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.common.date}</TableHead>
              <TableHead>{t.timesheet.employeeName}</TableHead>
              <TableHead>{t.timesheet.clockIn}</TableHead>
              <TableHead>{t.timesheet.clockOut}</TableHead>
              <TableHead className="text-right">{t.timesheet.totalHoursCol}</TableHead>
              <TableHead>{t.common.location}</TableHead>
              <TableHead>{t.common.status}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableEmpty colSpan={7} title={t.timesheet.emptyTitle} hint={t.timesheet.emptyHint} />
            )}
            {rows.map((r) => (
              <TableRow key={`${r.date}-${r.workerId}`}>
                <TableCell>{f.businessDate(r.date)}</TableCell>
                <TableCell className="font-medium">
                  {r.workerName}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{r.employeeCode}</span>
                </TableCell>
                <TableCell className="tabular-nums">{r.clockIn ?? "—"}</TableCell>
                <TableCell className="tabular-nums">{r.clockOut ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{r.hours == null ? "—" : f.hours(r.hours)}</TableCell>
                <TableCell>
                  {r.gps ? (
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="success"><MapPinCheck aria-hidden />{t.timesheet.gpsVerified}</Badge>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {t.timesheet.gpsIn(f.distance(r.gps.in))}{r.gps.out != null && t.timesheet.gpsOut(f.distance(r.gps.out))}
                      </span>
                    </span>
                  ) : ["PRESENT", "LATE", "HALF_DAY"].includes(r.status) ? (
                    <span className="text-xs text-muted-foreground">{t.timesheet.byHand}</span>
                  ) : "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={TIMESHEET_STATUS_TONES[r.status]}>{t.enums.timesheetStatus[r.status]}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-3 text-xs text-muted-foreground print:hidden">
          {t.timesheet.note}
        </p>
        <SignatureLines className="hidden print:grid" labels={[t.print.preparedBy, t.print.approvedBy]} />
      </div>
    </section>
  );
}
