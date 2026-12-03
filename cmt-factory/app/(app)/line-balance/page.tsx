import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listActiveOrderOptions } from "@/lib/data/orders";
import { getLineBalance } from "@/lib/data/line-balance";
import { listWorkerOptions } from "@/lib/data/workers";
import { ORDER_STATUS_LABELS, formatNumber } from "@/lib/orders-labels";
import { MACHINE_TYPE_LABELS } from "@/lib/resources-labels";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
      <h1 className="text-2xl font-semibold">Line Balance</h1>
      <div className="mt-4">
        <OrderSelector options={orderOptions} selectedId={data ? data.order.id : null} />
      </div>

      {!data && (
        <Card className="mt-6">
          <CardContent className="pt-6 text-sm text-muted-foreground">
            {orderId
              ? "Order not found. Select an active order above."
              : orderOptions.length === 0
                ? "No active orders. Add a PO on the Orders page first."
                : "Select an order to view and edit its line balance."}
          </CardContent>
        </Card>
      )}

      {data && (
        <section className="mt-6 grid gap-6" aria-labelledby="sheet-heading">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <h2 id="sheet-heading" className="font-mono text-lg font-medium">{data.order.poNumber}</h2>
              <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <div><dt className="inline">Style: </dt><dd className="inline text-foreground">{data.order.styleCode || "—"}</dd></div>
                <div><dt className="inline">Buyer: </dt><dd className="inline text-foreground">{data.order.buyerName ?? "—"}</dd></div>
                <div><dt className="inline">Qty: </dt><dd className="inline tabular-nums text-foreground">{formatNumber(data.order.quantity)} pcs</dd></div>
                <div><dt className="inline">Status: </dt><dd className="inline text-foreground">{ORDER_STATUS_LABELS[data.order.status]}</dd></div>
              </dl>
            </div>
            <SheetSettingsForm
              orderId={data.order.id}
              shiftHours={data.shiftHours}
              efficiencyFactor={data.efficiencyFactor}
              canWrite={canWrite}
            />
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-4">
              <h3 className="font-medium">Operations</h3>
              {canWrite && <AddOperationButton orderId={data.order.id} workerOptions={workerOptions} />}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">Seq</TableHead>
                  <TableHead>Operation Name</TableHead>
                  <TableHead>Machine</TableHead>
                  <TableHead>Worker</TableHead>
                  <TableHead className="text-right">Time (sec)</TableHead>
                  <TableHead className="text-right">PCS/HOUR</TableHead>
                  <TableHead className="text-right">TTL OUTPUT</TableHead>
                  <TableHead className="text-right">TARGET O/P</TableHead>
                  <TableHead className="text-right">DAYS FINISH</TableHead>
                  {canWrite && <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.operations.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={canWrite ? 10 : 9} className="py-8 text-center text-muted-foreground">
                      No operations yet.
                    </TableCell>
                  </TableRow>
                )}
                {data.operations.map((op, i) => {
                  const isBottleneck = op.id === data.bottleneckId;
                  return (
                    <TableRow
                      key={op.id}
                      className={cn(isBottleneck && "bg-red-50 hover:bg-red-100 dark:bg-red-950 dark:hover:bg-red-900")}
                      data-bottleneck={isBottleneck || undefined}
                    >
                      <TableCell className="tabular-nums">{i + 1}</TableCell>
                      <TableCell className="font-medium">
                        {op.name}
                        {isBottleneck && (
                          <Badge variant="destructive" className="ml-2">Bottleneck</Badge>
                        )}
                      </TableCell>
                      <TableCell>{MACHINE_TYPE_LABELS[op.machineType]}</TableCell>
                      <TableCell>{op.workerName ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(op.secondsPerPiece)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(op.metrics.pcsPerHour)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(op.metrics.ttlOutput)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(op.metrics.targetOp)}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{formatNumber(op.metrics.daysFinish)}</TableCell>
                      {canWrite && (
                        <TableCell>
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
              PCS/HOUR = 3600 ÷ time · TTL OUTPUT = PCS/HOUR × shift hours · TARGET O/P = TTL OUTPUT × efficiency ·
              DAYS FINISH = order qty ÷ TARGET O/P. The bottleneck is the operation with the most days to finish.
            </p>
          </div>
        </section>
      )}
    </>
  );
}
