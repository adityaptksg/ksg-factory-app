import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import {
  getDailyProduction, listMachineOptions, listOperationOptions, listProductionOrderOptions, summarizeProduction,
} from "@/lib/data/production";
import { listWorkerOptions } from "@/lib/data/workers";
import { toDateInput } from "@/lib/orders-labels";
import { parseDateParam } from "@/lib/production-labels";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { DateFilter, OrderFilter } from "@/components/production/production-filters";
import { AddEntryButton, EntryRowActions, type EntryFormOptions } from "@/components/production/entry-form-dialog";
import { getI18n } from "@/lib/i18n/server";

/*
 * ZERO FINANCIAL LEAK: every query on this page projects non-financial columns only
 * (lib/data/production.ts, listWorkerOptions). The page is identical for every role.
 */
export default async function ProductionOutputPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[]; orderId?: string | string[] }>;
}) {
  const { t, f } = await getI18n();
  const session = await requireUser();
  const canWrite = await hasPermission(session.user.role as Role, "production.write");
  const params = await searchParams;
  const date = parseDateParam(params.date) ?? toDateInput(new Date());
  const orderId = typeof params.orderId === "string" && params.orderId ? params.orderId : null;

  const [rows, orderOptions] = await Promise.all([getDailyProduction(date, orderId), listProductionOrderOptions()]);
  const summary = summarizeProduction(rows);

  let formOptions: EntryFormOptions | null = null;
  if (canWrite) {
    const [workers, operations, machines] = await Promise.all([
      listWorkerOptions(),
      listOperationOptions(orderOptions.map((o) => o.id)),
      listMachineOptions(),
    ]);
    formOptions = {
      workers,
      orders: orderOptions,
      operations: operations.map((op) => ({ id: op.id, orderId: op.orderId, name: op.name, targetOp: op.targetOp })),
      machines,
    };
  }

  const colCount = canWrite ? 9 : 8;

  return (
    // grid-cols-1 (minmax(0,1fr)): the wide table scrolls inside its box on phones instead of widening the page.
    <section aria-labelledby="output-heading" className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <DateFilter date={date} />
          <OrderFilter options={orderOptions} selectedId={orderId} />
        </div>
        {formOptions && <AddEntryButton date={date} options={formOptions} defaultOrderId={orderId} />}
      </div>

      <h2 id="output-heading" className="sr-only">{t.production.outputFor(f.businessDate(date))}</h2>

      <dl className="grid gap-4 sm:grid-cols-3" aria-label={t.common.summary}>
        <SummaryCard label={t.production.totalGood} value={f.number(summary.good, 0)} />
        <SummaryCard
          label={t.production.totalReworkDefect}
          value={`${f.number(summary.rework, 0)} / ${f.number(summary.defect, 0)}`}
        />
        <SummaryCard
          label={t.production.overallPct}
          value={summary.pctVsTarget == null ? t.common.notAvailable : `${f.number(summary.pctVsTarget, 1)}%`}
          hint={t.production.overallHint}
          tone={pctTone(summary.pctVsTarget)}
        />
      </dl>

      <div>
        <p className="mb-3 text-sm text-muted-foreground">{f.businessDate(date)}</p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.common.worker}</TableHead>
              <TableHead>{t.common.order}</TableHead>
              <TableHead>{t.common.operation}</TableHead>
              <TableHead className="text-right">{t.production.goodQty}</TableHead>
              <TableHead className="text-right">{t.production.reworkCol}</TableHead>
              <TableHead className="text-right">{t.common.defect}</TableHead>
              <TableHead className="text-right">{t.common.target}</TableHead>
              <TableHead className="text-right">{t.production.pctAchieved}</TableHead>
              {canWrite && <TableHead className="w-12"><span className="sr-only">{t.common.actions}</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableEmpty colSpan={colCount} title={orderId ? t.production.noOutputOrder : t.production.noOutput} hint={t.production.noOutputHint} />
            )}
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.workerName ?? "—"}</TableCell>
                <TableCell className="font-mono text-xs">{r.orderPo ?? "—"}</TableCell>
                <TableCell>
                  {r.operationName ?? <span className="text-muted-foreground">{t.production.generalWork}</span>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{f.number(r.qtyStitched, 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{f.number(r.qtyRework, 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{f.number(r.qtyDefect, 0)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {r.target == null ? <span className="text-muted-foreground">—</span> : f.number(r.target)}
                </TableCell>
                <TableCell className={cn("text-right font-medium tabular-nums", pctTone(r.pctAchieved))}>
                  {r.pctAchieved == null ? <span className="font-normal text-muted-foreground">{t.common.notAvailable}</span> : `${f.number(r.pctAchieved, 1)}%`}
                </TableCell>
                {formOptions && (
                  <TableCell>
                    <EntryRowActions
                      date={date}
                      options={formOptions}
                      label={r.workerName ?? t.production.thisWorker}
                      entry={{
                        id: r.id,
                        orderId: r.orderId,
                        workerId: r.workerId,
                        operationId: r.operationId,
                        machineId: r.machineId,
                        qtyStitched: r.qtyStitched,
                        qtyRework: r.qtyRework,
                        qtyDefect: r.qtyDefect,
                        hoursWorked: r.hoursWorked,
                        notes: r.notes,
                      }}
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-3 text-xs text-muted-foreground">
          {t.production.targetNote}
        </p>
      </div>
    </section>
  );
}

function pctTone(pct: number | null) {
  if (pct == null) return undefined;
  if (pct >= 100) return "text-emerald-700 dark:text-emerald-400";
  if (pct >= 80) return "text-amber-700 dark:text-amber-400";
  return "text-red-700 dark:text-red-400";
}

function SummaryCard({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className={cn("mt-1 text-2xl font-semibold tabular-nums", tone)}>{value}</dd>
        {hint && <dd className="mt-1 text-xs text-muted-foreground">{hint}</dd>}
      </CardContent>
    </Card>
  );
}
