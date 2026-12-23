import Link from "next/link";
import { requireTimesheet } from "@/lib/guards";
import { listLeaveRequests } from "@/lib/data/timesheet";
import { eachDate } from "@/lib/attendance-rules";
import { LEAVE_STATUS_TONES } from "@/lib/leave-labels";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { LiveRefresh } from "@/components/live-refresh";
import { LeaveDecision } from "@/components/timesheet/leave-decision";
import { getI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

/** OWNER and ADMIN only. Pending requests first; ?show=all lists the decided ones too. */
export default async function LeaveRequestsPage({
  searchParams,
}: { searchParams: Promise<{ show?: string | string[] }> }) {
  const { t, f } = await getI18n();
  await requireTimesheet();
  const all = (await searchParams).show === "all";
  const requests = listLeaveRequests(all ? null : "PENDING");
  const filters = [
    { href: "/timesheet/leave", label: t.timesheet.pending, active: !all },
    { href: "/timesheet/leave?show=all", label: t.timesheet.allRequests, active: all },
  ];

  return (
    <section aria-label={t.timesheet.leaveRequests} className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t.timesheet.show} className="flex rounded-lg bg-muted p-0.5 text-sm">
          {filters.map((filter) => (
            <Link
              key={filter.href}
              href={filter.href}
              aria-current={filter.active ? "true" : undefined}
              className={cn("rounded-md px-3 py-1.5", filter.active ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {filter.label}
            </Link>
          ))}
        </div>
        <LiveRefresh />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t.common.employee}</TableHead>
            <TableHead>{t.timesheet.dates}</TableHead>
            <TableHead>{t.common.type}</TableHead>
            <TableHead>{t.common.reason}</TableHead>
            <TableHead>{t.timesheet.decision}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.length === 0 && (
            <TableEmpty
              colSpan={5}
              title={all ? t.timesheet.noRequests : t.timesheet.noneWaiting}
              hint={t.timesheet.requestsHint}
            />
          )}
          {requests.map((r) => {
            const days = eachDate(r.startDate, r.endDate).length;
            return (
              <TableRow key={r.id}>
                <TableCell className="font-medium">
                  {r.workerName}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{r.employeeCode}</span>
                </TableCell>
                <TableCell>
                  {days > 1 ? t.common.period(f.businessDate(r.startDate), f.businessDate(r.endDate)) : f.businessDate(r.startDate)}
                  <span className="ml-1 text-muted-foreground">{t.timesheet.dayCount(days)}</span>
                </TableCell>
                <TableCell>{t.enums.leaveType[r.leaveType]}</TableCell>
                <TableCell className="max-w-72 min-w-48 break-words whitespace-normal">{r.reason}</TableCell>
                <TableCell className="whitespace-normal">
                  {r.status === "PENDING" ? (
                    <LeaveDecision id={r.id} workerName={r.workerName} />
                  ) : (
                    <div className="grid justify-items-start gap-1">
                      <Badge variant={LEAVE_STATUS_TONES[r.status]}>{t.enums.leaveStatus[r.status]}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {r.decidedByName && t.timesheet.decidedBy(r.decidedByName)}{r.decidedByName && r.note && ". "}{r.note}
                      </span>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <p className="text-xs text-muted-foreground">
        {t.timesheet.approveNote}
      </p>
    </section>
  );
}
