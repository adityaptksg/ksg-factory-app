import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { getDailyAttendance } from "@/lib/data/attendance";
import { toDateInput } from "@/lib/orders-labels";
import { parseDateParam } from "@/lib/production-labels";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { DateFilter } from "@/components/production/production-filters";
import { AttendanceControls } from "@/components/production/attendance-controls";
import { getI18n } from "@/lib/i18n/server";

export default async function ProductionAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const { t, f } = await getI18n();
  const session = await requireUser();
  const canWrite = await hasPermission(session.user.role as Role, "production.write");
  const date = parseDateParam((await searchParams).date) ?? toDateInput(new Date());
  const rows = await getDailyAttendance(date);
  const marked = rows.filter((r) => r.status != null).length;

  return (
    <section aria-labelledby="attendance-heading" className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DateFilter date={date} />
        <p className="text-sm text-muted-foreground">
          {t.production.marked(marked, rows.length)}
        </p>
      </div>
      <div>
        <h2 id="attendance-heading" className="mb-3 text-sm font-normal text-muted-foreground">
          {t.production.attendanceFor(f.businessDate(date))}
        </h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.production.workerName}</TableHead>
              <TableHead>{t.production.section}</TableHead>
              <TableHead>{t.common.status}</TableHead>
              <TableHead className="w-28 text-right">{t.production.hoursWorked}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableEmpty colSpan={4} title={t.production.noWorkers} hint={t.production.noWorkersHint} />
            )}
            {rows.map((r) => (
              <TableRow key={r.workerId}>
                <TableCell className="font-medium">
                  {r.workerName}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{r.employeeCode}</span>
                </TableCell>
                <TableCell>{t.enums.workerSection[r.section]}</TableCell>
                <AttendanceControls
                  key={`${date}-${r.workerId}-${r.status ?? "none"}`}
                  date={date}
                  workerId={r.workerId}
                  workerName={r.workerName}
                  status={r.status}
                  hoursWorked={r.hoursWorked}
                  canWrite={canWrite}
                />
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-3 text-xs text-muted-foreground">
          {t.production.attendanceNote}
        </p>
      </div>
    </section>
  );
}
