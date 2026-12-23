import { ChartNoAxesGantt, ListPlus } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listActiveOrderOptions } from "@/lib/data/orders";
import { getLineBalance } from "@/lib/data/line-balance";
import { listWorkerOptions } from "@/lib/data/workers";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_TONES } from "@/lib/status-tones";
import { EmptyState, TableEmpty } from "@/components/empty-state";
import { PrintButton } from "@/components/print/print-button";
import { PrintHeader, SignatureLines } from "@/components/print/print-parts";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { OrderSelector } from "@/components/line-balance/order-selector";
import { SheetSettingsForm } from "@/components/line-balance/sheet-settings-form";
import { AddOperationButton, OperationRowActions } from "@/components/line-balance/operation-form-dialog";
import { getI18n } from "@/lib/i18n/server";

export default async function LineBalancePage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string | string[] }>;
}) {
  const { t, f } = await getI18n();
  const session = await requireUser();
  const canWrite = await hasPermission(session.user.role as Role, "line_balance.write");
  const { orderId: raw } = await searchParams;
  const orderId = typeof raw === "string" && raw ? raw : null;

  const [orderOptions, data, workerOptions] = await Promise.all([
    listActiveOrderOptions(),
    orderId ? getLineBalance(orderId) : Promise.resolve(null),
    canWrite && orderId ? listWorkerOptions() : Promise.resolve([]),
  ]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <OrderSelector options={orderOptions} selectedId={data ? data.order.id : null} />
        {data && <PrintButton label={t.lineBalance.printChart} />}
      </div>

      {!data && (
        <div className="mt-6 rounded-lg bg-card ring-1 ring-border">
          <EmptyState
            icon={ChartNoAxesGantt}
            title={orderId ? t.lineBalance.notFound : orderOptions.length === 0 ? t.dashboard.noActive : t.lineBalance.choose}
            hint={
              orderId
                ? t.lineBalance.notFoundHint
                : orderOptions.length === 0
                  ? t.lineBalance.noneHint
                  : t.lineBalance.chooseHint
            }
          />
        </div>
      )}

      {data && (
        <section className="mt-6 grid gap-6 print:mt-0 print:gap-4" aria-labelledby="sheet-heading">
          <PrintHeader
            title={t.lineBalance.chart}
            subtitle={t.orders.forFloor}
            reference={data.order.poNumber}
            printedAt={f.printDate()}
          />

          <div className="flex flex-wrap items-start justify-between gap-6 rounded-lg bg-card p-4 ring-1 ring-border sm:p-5 print:rounded-none print:p-0 print:ring-0">
            <div>
              <h2 id="sheet-heading" className="font-mono text-lg font-semibold">{data.order.poNumber}</h2>
              <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <div><dt className="inline">{t.common.style}: </dt><dd className="inline font-medium text-foreground">{data.order.styleCode || "—"}</dd></div>
                <div><dt className="inline">{t.common.buyer}: </dt><dd className="inline font-medium text-foreground">{data.order.buyerName ?? "—"}</dd></div>
                <div><dt className="inline">{t.common.qty}: </dt><dd className="inline font-medium tabular-nums text-foreground">{f.number(data.order.quantity)} pcs</dd></div>
                <div className="flex items-center gap-1.5">
                  <dt className="inline">{t.common.status}: </dt>
                  <dd className="inline"><Badge variant={ORDER_STATUS_TONES[data.order.status]}>{t.enums.orderStatus[data.order.status]}</Badge></dd>
                </div>
                <div className="hidden print:block"><dt className="inline">{t.lineBalance.shift}: </dt><dd className="inline font-medium tabular-nums text-foreground">{f.hours(data.shiftHours)}</dd></div>
                <div className="hidden print:block"><dt className="inline">{t.lineBalance.efficiency}: </dt><dd className="inline font-medium tabular-nums text-foreground">{f.number(data.efficiencyFactor * 100, 0)}%</dd></div>
              </dl>
            </div>
            <div className="print:hidden">
              <SheetSettingsForm
                orderId={data.order.id}
                shiftHours={data.shiftHours}
                efficiencyFactor={data.efficiencyFactor}
                canWrite={canWrite}
              />
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-4 print:hidden">
              <h3 className="text-base font-semibold">{t.lineBalance.operations}</h3>
              {canWrite && <AddOperationButton orderId={data.order.id} workerOptions={workerOptions} />}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12 text-right">{t.lineBalance.seq}</TableHead>
                  <TableHead>{t.lineBalance.process}</TableHead>
                  <TableHead>{t.common.machine}</TableHead>
                  <TableHead>{t.common.worker}</TableHead>
                  <TableHead className="text-right">{t.lineBalance.secPc}</TableHead>
                  <TableHead className="text-right">{t.lineBalance.pcsHr}</TableHead>
                  <TableHead className="text-right">{t.lineBalance.totalOp}</TableHead>
                  <TableHead className="text-right">{t.lineBalance.targetOp}</TableHead>
                  <TableHead className="text-right">{t.lineBalance.daysFinish}</TableHead>
                  {canWrite && <TableHead className="w-12 print:hidden"><span className="sr-only">{t.common.actions}</span></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.operations.length === 0 && (
                  <TableEmpty
                    colSpan={canWrite ? 10 : 9}
                    icon={ListPlus}
                    title={t.lineBalance.emptyTitle}
                    hint={canWrite ? t.lineBalance.emptyWrite : t.lineBalance.emptyRead}
                  />
                )}
                {data.operations.map((op, i) => {
                  const isBottleneck = op.id === data.bottleneckId;
                  return (
                    <TableRow
                      key={op.id}
                      className={cn(
                        isBottleneck &&
                          "bg-red-50 even:bg-red-50 hover:bg-red-100 print:font-semibold print:even:bg-red-50 [&>td:first-child]:shadow-[inset_3px_0_0_var(--color-red-600)]",
                      )}
                      data-bottleneck={isBottleneck || undefined}
                    >
                      <TableCell className="text-right tabular-nums text-muted-foreground">{i + 1}</TableCell>
                      <TableCell className="font-medium">
                        {op.name}
                        {isBottleneck && (
                          <Badge variant="danger" className="ml-2">{t.lineBalance.bottleneck}</Badge>
                        )}
                      </TableCell>
                      <TableCell>{t.enums.machineType[op.machineType]}</TableCell>
                      <TableCell>{op.workerName ?? <span className="text-muted-foreground">{t.common.unassigned}</span>}</TableCell>
                      <TableCell className="text-right tabular-nums">{f.number(op.secondsPerPiece)}</TableCell>
                      <TableCell className="text-right tabular-nums">{f.number(op.metrics.pcsPerHour)}</TableCell>
                      <TableCell className="text-right tabular-nums">{f.number(op.metrics.ttlOutput)}</TableCell>
                      <TableCell className="text-right tabular-nums">{f.number(op.metrics.targetOp)}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{f.number(op.metrics.daysFinish)}</TableCell>
                      {canWrite && (
                        <TableCell className="print:hidden">
                          <OperationRowActions
                            orderId={data.order.id}
                            workerOptions={workerOptions}
                            operation={{
                              id: op.id,
                              name: op.name,
                              machineType: op.machineType,
                              workerId: op.workerId,
                              secondsPerPiece: op.secondsPerPiece,
                            }}
                          />
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <p className="mt-3 text-xs text-muted-foreground">
              {t.lineBalance.formula}
            </p>
            <SignatureLines className="hidden print:grid" labels={[t.print.preparedBy, t.print.lineSupervisor]} />
          </div>
        </section>
      )}
    </>
  );
}
