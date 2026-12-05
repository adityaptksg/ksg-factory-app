import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { getDailyAttendance } from "@/lib/data/attendance";
import { toDateInput } from "@/lib/orders-labels";
import { WORKER_SECTION_LABELS, formatBusinessDate, parseDateParam } from "@/lib/production-labels";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { DateFilter } from "@/components/production/production-filters";
import { AttendanceControls } from "@/components/production/attendance-controls";

export default async function ProductionAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const session = await requireUser();
  const canWrite = await hasPermission(session.user.role as Role, "production.write");
  const date = parseDateParam((await searchParams).date) ?? toDateInput(new Date());
  const rows = await getDailyAttendance(date);
  const marked = rows.filter((r) => r.status != null).length;

  return (
    <section aria-labelledby="attendance-heading" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DateFilter date={date} />
        <p className="text-sm text-muted-foreground">
          {marked} of {rows.length} workers marked
        </p>
      </div>
      <div>
        <h2 id="attendance-heading" className="mb-3 text-sm font-normal text-muted-foreground">
          Attendance for {formatBusinessDate(date)}
        </h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Worker Name</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-28 text-right">Hours Worked</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  No active workers. Add workers under Resources first.
                </TableCell>
              </TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={r.workerId}>
                <TableCell className="font-medium">
                  {r.workerName}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{r.employeeCode}</span>
                </TableCell>
                <TableCell>{WORKER_SECTION_LABELS[r.section]}</TableCell>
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
          Marking a status fills default hours (Present / Late: 8, Half-Day: 4, Absent: 0). Adjust hours in the last column.
        </p>
      </div>
    </section>
  );
}
