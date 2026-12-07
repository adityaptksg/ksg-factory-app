import { ChartNoAxesGantt, ListPlus } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listActiveOrderOptions } from "@/lib/data/orders";
import { getLineBalance } from "@/lib/data/line-balance";
import { listWorkerOptions } from "@/lib/data/workers";
import { ORDER_STATUS_LABELS, formatNumber } from "@/lib/orders-labels";
import { MACHINE_TYPE_LABELS } from "@/lib/resources-labels";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_TONES } from "@/lib/status-tones";
import { EmptyState, TableEmpty } from "@/components/empty-state";
import { PrintButton } from "@/components/print/print-button";
import { PrintHeader, SignatureLines, formatPrintDate } from "@/components/print/print-parts";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { OrderSelector } from "@/components/line-balance/order-selector";
import { SheetSettingsForm } from "@/components/line-balance/sheet-settings-form";
import { AddOperationButton, OperationRowActions } from "@/components/line-balance/operation-form-dialog";

export default async function LineBalancePage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string | string[] }>;
}) {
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
        {data && <PrintButton label="Print chart / PDF" />}
      </div>

      {!data && (
        <div className="mt-6 rounded-lg bg-card ring-1 ring-border">
          <EmptyState
            icon={ChartNoAxesGantt}
            title={orderId ? "Order not found" : orderOptions.length === 0 ? "No active orders" : "Choose an order"}
            hint={
              orderId
                ? "It may have been delivered or removed. Select an active order above."
                : orderOptions.length === 0
                  ? "Add a PO on the Orders page first, then build its line balance here."
                  : "Select an order above to see its operation breakdown, targets and bottleneck."
            }
          />
        </div>
      )}

      {data && (
        <section className="mt-6 grid gap-6 print:mt-0 print:gap-4" aria-labelledby="sheet-heading">
          <PrintHeader
            title="Line Balance Chart"
            subtitle="For the sewing floor"
            reference={data.order.poNumber}
            printedAt={formatPrintDate()}
          />

          <div className="flex flex-wrap items-start justify-between gap-6 rounded-lg bg-card p-4 ring-1 ring-border sm:p-5 print:rounded-none print:p-0 print:ring-0">
            <div>
              <h2 id="sheet-heading" className="font-mono text-lg font-semibold">{data.order.poNumber}</h2>
              <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <div><dt className="inline">Style: </dt><dd className="inline font-medium text-foreground">{data.order.styleCode || "—"}</dd></div>
                <div><dt className="inline">Buyer: </dt><dd className="inline font-medium text-foreground">{data.order.buyerName ?? "—"}</dd></div>
                <div><dt className="inline">Qty: </dt><dd className="inline font-medium tabular-nums text-foreground">{formatNumber(data.order.quantity)} pcs</dd></div>
                <div className="flex items-center gap-1.5">
                  <dt className="inline">Status: </dt>
                  <dd className="inline"><Badge variant={ORDER_STATUS_TONES[data.order.status]}>{ORDER_STATUS_LABELS[data.order.status]}</Badge></dd>
                </div>
                <div className="hidden print:block"><dt className="inline">Shift: </dt><dd className="inline font-medium tabular-nums text-foreground">{formatNumber(data.shiftHours)} h</dd></div>
                <div className="hidden print:block"><dt className="inline">Efficiency: </dt><dd className="inline font-medium tabular-nums text-foreground">{formatNumber(data.efficiencyFactor * 100, 0)}%</dd></div>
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
              <h3 className="text-base font-semibold">Operations</h3>
              {canWrite && <AddOperationButton orderId={data.order.id} workerOptions={workerOptions} />}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12 text-right">Seq</TableHead>
                  <TableHead>Process</TableHead>
                  <TableHead>Machine</TableHead>
                  <TableHead>Worker</TableHead>
                  <TableHead className="text-right">Sec/Pc</TableHead>
                  <TableHead className="text-right">Pcs/Hr</TableHead>
                  <TableHead className="text-right">Total O/P</TableHead>
                  <TableHead className="text-right">Target O/P</TableHead>
                  <TableHead className="text-right">Days Finish</TableHead>
                  {canWrite && <TableHead className="w-12 print:hidden"><span className="sr-only">Actions</span></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.operations.length === 0 && (
                  <TableEmpty
                    colSpan={canWrite ? 10 : 9}
                    icon={ListPlus}
                    title="No operations yet"
                    hint={canWrite ? "Add each sewing step with its machine and seconds per piece." : "Operations appear once a supervisor adds them."}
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
                          <Badge variant="danger" className="ml-2">Bottleneck</Badge>
                        )}
                      </TableCell>
                      <TableCell>{MACHINE_TYPE_LABELS[op.machineType]}</TableCell>
                      <TableCell>{op.workerName ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(op.secondsPerPiece)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(op.metrics.pcsPerHour)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(op.metrics.ttlOutput)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(op.metrics.targetOp)}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{formatNumber(op.metrics.daysFinish)}</TableCell>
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
              Pcs/Hr = 3600 ÷ Sec/Pc. Total O/P = Pcs/Hr × shift hours. Target O/P = Total O/P × efficiency.
              Days Finish = order qty ÷ Target O/P. The bottleneck is the operation with the most days to finish.
            </p>
            <SignatureLines className="hidden print:grid" labels={["Prepared by", "Line supervisor"]} />
          </div>
        </section>
      )}
    </>
  );
}
