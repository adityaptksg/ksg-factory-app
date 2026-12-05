import Link from "next/link";
import { AlertTriangle, ArrowRight, ClipboardCheck, ClipboardList, PenLine } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { getFinancialSnapshot, getOperationsData } from "@/lib/data/dashboard";
import { ORDER_STATUS_LABELS, formatDate, formatNumber, toDateInput } from "@/lib/orders-labels";
import { formatBusinessDate } from "@/lib/production-labels";
import { MACHINE_STATUS_LABELS } from "@/lib/resources-labels";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

// Live data on every request: no static rendering, no data cache.
export const dynamic = "force-dynamic";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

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
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground">Factory status for {formatBusinessDate(today)}</p>
      </div>

      {denied === "1" && (
        <div
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          Access denied for that page.
        </div>
      )}

      {/* Row 1: KPIs */}
      <section aria-label="Operations overview" className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Today&apos;s Output</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {formatNumber(output.totalGood, 0)} pcs
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Rework/Defect: <span className="tabular-nums">{formatNumber(output.totalReworkDefect, 0)}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Target Achieved</CardDescription>
            <CardTitle className={cn("text-2xl font-semibold tabular-nums", pctTone(output.percentAchieved))}>
              {output.percentAchieved == null ? "N/A" : `${formatNumber(output.percentAchieved, 1)}%`}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Progress
              value={output.percentAchieved ?? 0}
              aria-label="Target achieved"
              indicatorClassName={pctBar(output.percentAchieved)}
            />
            <p className="text-xs text-muted-foreground">
              Target today: <span className="tabular-nums">{formatNumber(output.totalTarget, 0)}</span> pcs
            </p>
          </CardContent>
        </Card>

        <Link
          href="/production/attendance"
          className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Card className="h-full transition-colors hover:bg-muted/50">
            <CardHeader>
              <CardDescription>Attendance</CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums">
                {presentCount} / {attendance.totalActive} present
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Late {attendance.late} · Half-Day {attendance.halfDay} · Absent {attendance.absent}
              {attendance.leave > 0 && <> · Leave {attendance.leave}</>} · Unmarked {attendance.unmarked}
            </CardContent>
          </Card>
        </Link>
      </section>

      {/* Row 2: Active orders + alerts */}
      <section className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Active Orders Tracker</CardTitle>
            <CardDescription>All orders not yet delivered, soonest deadline first.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PO / Buyer</TableHead>
                  <TableHead>Style</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Deadline</TableHead>
                  <TableHead className="w-40">Progress</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeOrders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                      No active orders.
                    </TableCell>
                  </TableRow>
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
                        <Badge variant="secondary">{ORDER_STATUS_LABELS[o.status]}</Badge>
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-xs",
                            overdue && "bg-red-100 font-medium text-red-700 dark:bg-red-950 dark:text-red-300",
                            dueSoon && "bg-amber-100 font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300",
                          )}
                        >
                          {formatDate(o.deadline)}
                        </span>
                        {overdue && <span className="ml-1 text-xs font-medium text-red-700 dark:text-red-400">Overdue</span>}
                        {dueSoon && <span className="ml-1 text-xs text-amber-700 dark:text-amber-400">Due soon</span>}
                      </TableCell>
                      <TableCell>
                        <div className="grid gap-1">
                          <Progress value={pct} aria-label={`${o.poNumber} progress`} />
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatNumber(o.totalProduced, 0)} / {formatNumber(o.quantity, 0)} ({formatNumber(pct, 0)}%)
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
            <CardTitle>Alerts &amp; Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div>
              <h3 className="mb-2 text-sm font-medium">Machine Alerts</h3>
              {machineAlerts.length === 0 ? (
                <p className="text-sm text-muted-foreground">All machines are working.</p>
              ) : (
                <ul className="grid gap-2">
                  {machineAlerts.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                      <span>
                        <span className="font-mono text-xs">{m.code}</span> {m.name}
                        {m.location && <span className="text-muted-foreground"> · {m.location}</span>}
                      </span>
                      <Badge
                        className={
                          m.status === "BROKEN"
                            ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        }
                      >
                        {MACHINE_STATUS_LABELS[m.status]}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-medium">Bottleneck</h3>
              {bottleneck ? (
                <p className="flex gap-2 text-sm">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
                  <span>
                    <span className="font-medium">{bottleneck.operationName}</span> (PO: {bottleneck.orderPo}) taking{" "}
                    <span className="font-medium tabular-nums">{formatNumber(bottleneck.daysFinish)}</span> days
                  </span>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">No line balance data for active orders.</p>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-medium">Quick Actions</h3>
              <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
                <Link href="/production/output" className={buttonVariants({ variant: "outline" })}>
                  <PenLine aria-hidden /> Log Output
                </Link>
                <Link href="/production/attendance" className={buttonVariants({ variant: "outline" })}>
                  <ClipboardCheck aria-hidden /> Mark Attendance
                </Link>
                <Link href="/orders" className={buttonVariants({ variant: "outline" })}>
                  <ClipboardList aria-hidden /> Manage Orders
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Row 3: OWNER ONLY. finData is null (and its query never ran) for every other role. */}
      {isOwner && finData && (
        <section aria-labelledby="fin-heading" className="mt-2 grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="fin-heading" className="text-lg font-semibold">Financial Snapshot (Month to Date)</h2>
            <Link href="/finance" className={buttonVariants({ variant: "link", className: "px-0" })}>
              Open Finance <ArrowRight aria-hidden />
            </Link>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <FinCard label="Billed" value={finData.billed} />
            <FinCard label="Collected" value={finData.collected} />
            <FinCard label="Receivables" value={finData.receivables} />
            <FinCard label="Expenses" value={finData.expenses} />
            <FinCard label="Payroll" value={finData.payroll} />
            <FinCard
              label="Net Profit"
              value={finData.netProfit}
              tone={finData.netProfit < 0 ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}
            />
          </dl>
          <p className="text-xs text-muted-foreground">
            {formatBusinessDate(startOfMonth)} to {formatBusinessDate(today)} · Net Profit = Collected − Expenses − Payroll.
          </p>
        </section>
      )}
    </div>
  );
}

function FinCard({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <Card size="sm">
      <CardContent>
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className={cn("mt-1 text-lg font-semibold tabular-nums", tone)}>{currency.format(value)}</dd>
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
