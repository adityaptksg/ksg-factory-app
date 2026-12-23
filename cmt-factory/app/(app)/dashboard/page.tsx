import Link from "next/link";
import { AlertTriangle, ArrowRight, CircleCheck } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { getFinancialSnapshot, getOperationsData } from "@/lib/data/dashboard";
import { toDateInput } from "@/lib/orders-labels";
import { cn } from "@/lib/utils";
import { MACHINE_STATUS_TONES, ORDER_STATUS_TONES } from "@/lib/status-tones";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { LiveRefresh } from "@/components/live-refresh";
import { getI18n } from "@/lib/i18n/server";

// Live data on every request: no static rendering, no data cache.
export const dynamic = "force-dynamic";

/** "2026-12-05" + 3 → "2026-12-08" (pure date arithmetic, no timezone shift). */
function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { t, f } = await getI18n();
  const session = await requireUser();
  const isOwner = session.user.role === "OWNER";
  const { denied } = await searchParams;

  // Factory business day (Asia/Jakarta), the same "today" /production uses for entry_date.
  const today = toDateInput(new Date());
  const startOfMonth = today.slice(0, 7) + "-01";

  const opsData = await getOperationsData(today);
  // Finance SQL runs only for OWNER; for anyone else it is never called.
  const finData = isOwner ? await getFinancialSnapshot(startOfMonth, today) : null;

  const { output, attendance, activeOrders, machineAlerts, bottleneck } = opsData;
  const presentCount = attendance.present + attendance.late + attendance.halfDay;
  const soonLimit = addDays(today, 3);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{t.dashboard.statusFor(f.businessDate(today))}</p>
        <LiveRefresh />
      </div>

      {denied === "1" && (
        <div
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {t.dashboard.denied}
        </div>
      )}

      {/* Row 1: KPIs */}
      <section aria-label={t.dashboard.overview} className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>{t.dashboard.todayOutput}</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {f.number(output.totalGood, 0)} pcs
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {t.dashboard.reworkDefect(f.number(output.totalReworkDefect, 0))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>{t.dashboard.targetAchieved}</CardDescription>
            <CardTitle className={cn("text-2xl font-semibold tabular-nums", pctTone(output.percentAchieved))}>
              {output.percentAchieved == null ? t.common.notAvailable : `${f.number(output.percentAchieved, 1)}%`}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Progress
              value={output.percentAchieved ?? 0}
              aria-label={t.dashboard.targetAchieved}
              indicatorClassName={pctBar(output.percentAchieved)}
            />
            <p className="text-xs text-muted-foreground">
              {t.dashboard.targetToday(f.number(output.totalTarget, 0))}
            </p>
          </CardContent>
        </Card>

        <Link
          href="/production/attendance"
          className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Card className="h-full transition-colors hover:bg-muted/50">
            <CardHeader>
              <CardDescription>{t.dashboard.attendance}</CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums">
                {t.dashboard.present(presentCount, attendance.totalActive)}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {t.dashboard.attendanceDetail(attendance)}
            </CardContent>
          </Card>
        </Link>
      </section>

      {/* Row 2: Active orders + alerts */}
      <section className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>{t.dashboard.tracker}</CardTitle>
            <CardDescription>{t.dashboard.trackerHint}</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.dashboard.poBuyer}</TableHead>
                  <TableHead>{t.common.style}</TableHead>
                  <TableHead>{t.common.status}</TableHead>
                  <TableHead>{t.common.deadline}</TableHead>
                  <TableHead className="w-40">{t.dashboard.progress}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeOrders.length === 0 && (
                  <TableEmpty colSpan={5} title={t.dashboard.noActive} hint={t.dashboard.noActiveHint} />
                )}
                {activeOrders.map((o) => {
                  const pct = o.quantity > 0 ? (o.totalProduced / o.quantity) * 100 : 0;
                  const due = o.deadline ? toDateInput(o.deadline) : null;
                  const overdue = due != null && due < today;
                  const dueSoon = due != null && !overdue && due <= soonLimit;
                  return (
                    <TableRow key={o.id}>
                      <TableCell>
                        <div className="font-mono text-xs">{o.poNumber}</div>
                        <div className="text-xs text-muted-foreground">{o.buyerName ?? "—"}</div>
                      </TableCell>
                      <TableCell>{o.styleCode ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={ORDER_STATUS_TONES[o.status]}>{t.enums.orderStatus[o.status]}</Badge>
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-xs",
                            overdue && "bg-red-100 font-medium text-red-700 dark:bg-red-950 dark:text-red-300",
                            dueSoon && "bg-amber-100 font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300",
                          )}
                        >
                          {f.date(o.deadline)}
                        </span>
                        {overdue && <span className="ml-1 text-xs font-medium text-red-700 dark:text-red-400">{t.dashboard.overdue}</span>}
                        {dueSoon && <span className="ml-1 text-xs text-amber-700 dark:text-amber-400">{t.dashboard.dueSoon}</span>}
                      </TableCell>
                      <TableCell>
                        <div className="grid gap-1">
                          <Progress value={pct} aria-label={t.dashboard.progressFor(o.poNumber)} />
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {f.number(o.totalProduced, 0)} / {f.number(o.quantity, 0)} ({f.number(pct, 0)}%)
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.dashboard.alerts}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div>
              <h3 className="mb-2 text-sm font-medium">{t.dashboard.machineAlerts}</h3>
              {machineAlerts.length === 0 ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CircleCheck className="size-4 text-emerald-600" aria-hidden /> {t.dashboard.allWorking}
                </p>
              ) : (
                <ul className="grid gap-2">
                  {machineAlerts.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                      <span>
                        <span className="font-mono text-xs">{m.code}</span> {m.name}
                        {m.location && <span className="text-muted-foreground"> · {m.location}</span>}
                      </span>
                      <Badge variant={MACHINE_STATUS_TONES[m.status]}>
                        {t.enums.machineStatus[m.status]}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-medium">{t.dashboard.bottleneck}</h3>
              {bottleneck ? (
                <p className="flex gap-2 text-sm">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
                  <span>
                    <span className="font-medium">{bottleneck.operationName}</span> (PO: {bottleneck.orderPo}) {t.dashboard.taking}{" "}
                    <span className="font-medium tabular-nums">{f.number(bottleneck.daysFinish)}</span> {t.dashboard.days}
                  </span>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">{t.dashboard.noLineBalance}</p>
              )}
            </div>

          </CardContent>
        </Card>
      </section>

      {/* Row 3: OWNER ONLY. finData is null (and its query never ran) for every other role. */}
      {isOwner && finData && (
        <section aria-labelledby="fin-heading" className="mt-2 grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="fin-heading" className="text-lg font-semibold">{t.dashboard.finTitle}</h2>
            <Link href="/finance" className={buttonVariants({ variant: "link", className: "px-0" })}>
              {t.dashboard.openFinance} <ArrowRight aria-hidden />
            </Link>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <FinCard label={t.dashboard.billed} value={finData.billed} />
            <FinCard label={t.dashboard.collected} value={finData.collected} />
            <FinCard label={t.dashboard.receivables} value={finData.receivables} />
            <FinCard label={t.dashboard.expenses} value={finData.expenses} />
            <FinCard label={t.dashboard.payroll} value={finData.payroll} />
            <FinCard
              label={t.dashboard.netProfit}
              value={finData.netProfit}
              tone={finData.netProfit < 0 ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}
            />
          </dl>
          <p className="text-xs text-muted-foreground">
            {t.dashboard.finNote(t.common.period(f.businessDate(startOfMonth), f.businessDate(today)))}
          </p>
        </section>
      )}
    </div>
  );
}

async function FinCard({ label, value, tone }: { label: string; value: number; tone?: string }) {
  const { f } = await getI18n();
  return (
    <Card size="sm">
      <CardContent>
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className={cn("mt-1 text-lg font-semibold tabular-nums", tone)}>{f.idr(value)}</dd>
      </CardContent>
    </Card>
  );
}

function pctTone(pct: number | null) {
  if (pct == null) return undefined;
  if (pct >= 100) return "text-emerald-700 dark:text-emerald-400";
  if (pct >= 80) return "text-amber-700 dark:text-amber-400";
  return "text-red-700 dark:text-red-400";
}

function pctBar(pct: number | null) {
  if (pct == null) return undefined;
  if (pct >= 100) return "bg-emerald-600";
  if (pct >= 80) return "bg-amber-500";
  return "bg-red-600";
}
