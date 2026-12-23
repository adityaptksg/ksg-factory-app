import { UserX } from "lucide-react";
import { requireEmployee } from "@/lib/guards";
import { getFactorySettings } from "@/lib/data/factory-settings";
import { getClockState, getLinkedWorker, getOwnLeave, getOwnOperations, getOwnOutput } from "@/lib/data/portal";
import { LEAVE_STATUS_TONES } from "@/lib/leave-labels";
import { toDateInput } from "@/lib/orders-labels";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/empty-state";
import { LiveRefresh } from "@/components/live-refresh";
import { ClockCard } from "@/components/portal/clock-card";
import { LeaveForm } from "@/components/portal/leave-form";
import { getI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

/*
 * EMPLOYEE only. All data comes from lib/data/portal.ts, which only ever reads the worker
 * linked to the signed-in account: no wages, rates, buyers or other workers.
 */
export default async function MyPortalPage() {
  const { t, f } = await getI18n();
  const session = await requireEmployee();
  const worker = getLinkedWorker(session.user.id);
  if (!worker) {
    return (
      <Card>
        <EmptyState
          icon={UserX}
          title={t.portal.notLinkedTitle}
          hint={t.portal.notLinkedHint}
        />
      </Card>
    );
  }

  const today = toDateInput(new Date());
  const settings = getFactorySettings();
  const [todayOutput, ...pastOutput] = getOwnOutput(worker.id, today);
  const operations = getOwnOperations(worker.id);
  const leave = getOwnLeave(worker.id);

  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">{worker.name}</p>
          <p className="text-sm text-muted-foreground">
            <span className="font-mono text-xs">{worker.employeeCode}</span> · {f.businessDate(today)}
          </p>
        </div>
        {/* Also refreshes when the phone is unlocked, so yesterday's status never lingers. */}
        <LiveRefresh intervalMs={60_000} />
      </div>

      <ClockCard
        clock={getClockState(worker.id, today)}
        radiusMeters={settings.radiusMeters}
        ready={settings.latitude != null && settings.longitude != null}
      />

      <Card>
        <CardHeader>
          <CardTitle>{t.portal.outputTitle}</CardTitle>
          <CardDescription>{t.portal.outputHint}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4">
          <dl className="grid grid-cols-3 gap-3">
            <Figure label={t.portal.good} value={f.number(todayOutput.good, 0)} />
            <Figure label={t.common.rework} value={f.number(todayOutput.rework, 0)} />
            <Figure label={t.common.target} value={todayOutput.target == null ? "—" : f.number(todayOutput.target, 0)} />
          </dl>
          {todayOutput.pct != null && (
            <div className="grid gap-1.5">
              <Progress value={Math.min(100, todayOutput.pct)} aria-label={t.portal.targetAchievedToday} />
              <p className={cn("text-sm font-medium", pctTone(todayOutput.pct))}>
                {t.portal.pctOfTarget(f.number(todayOutput.pct, 0))}
              </p>
            </div>
          )}
          {operations.length > 0 && (
            <div>
              <h2 className="mb-1 text-sm font-medium">{t.portal.myOperations}</h2>
              <ul className="divide-y text-sm">
                {operations.map((o) => (
                  <li key={o.id} className="flex justify-between gap-3 py-1.5">
                    <span>{o.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {o.target > 0 ? t.portal.pcsPerDay(f.number(o.target, 0)) : t.portal.noTarget}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <h2 className="mb-2 text-sm font-medium">{t.portal.last7Days}</h2>
            <Table className="max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5">
              <TableHeader>
                <TableRow>
                  <TableHead>{t.common.date}</TableHead>
                  <TableHead className="text-right">{t.portal.good}</TableHead>
                  <TableHead className="text-right">{t.common.rework}</TableHead>
                  <TableHead className="text-right">{t.common.target}</TableHead>
                  <TableHead className="text-right">%</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pastOutput.map((d) => (
                  <TableRow key={d.date}>
                    <TableCell>{f.shortDate(d.date)}</TableCell>
                    <TableCell className="text-right tabular-nums">{f.number(d.good, 0)}</TableCell>
                    <TableCell className="text-right tabular-nums">{f.number(d.rework, 0)}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.target == null ? "—" : f.number(d.target, 0)}</TableCell>
                    <TableCell className={cn("text-right tabular-nums", d.pct != null && pctTone(d.pct))}>
                      {d.pct == null ? "—" : `${f.number(d.pct, 0)}%`}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.portal.applyTitle}</CardTitle>
          <CardDescription>{t.portal.applyHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <LeaveForm today={today} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t.portal.myRequests}</CardTitle></CardHeader>
        <CardContent>
          {leave.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.portal.noRequests}</p>
          ) : (
            <ul className="divide-y">
              {leave.map((l) => (
                <li key={l.id} className="grid gap-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-medium">
                      {l.endDate === l.startDate
                        ? f.businessDate(l.startDate)
                        : t.common.period(f.businessDate(l.startDate), f.businessDate(l.endDate))}
                    </span>
                    <Badge variant={LEAVE_STATUS_TONES[l.status]}>{t.enums.leaveStatus[l.status]}</Badge>
                  </div>
                  <p className="text-sm break-words text-muted-foreground">{t.enums.leaveType[l.leaveType]}: {l.reason}</p>
                  {l.note && <p className="text-sm break-words">{t.portal.officeNote(l.note)}</p>}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function pctTone(pct: number) {
  if (pct >= 100) return "text-emerald-700";
  if (pct >= 80) return "text-amber-700";
  return "text-red-700";
}
