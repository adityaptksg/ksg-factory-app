import Link from "next/link";
import { ClipboardList, Printer } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listOrders } from "@/lib/data/orders";
import { listBuyerOptions } from "@/lib/data/buyers";
import { ORDER_STATUS_LABELS, formatDate, formatNumber } from "@/lib/orders-labels";
import { formatIDR } from "@/lib/resources-labels";
import { ORDER_STATUS_TONES, fabricTone } from "@/lib/status-tones";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { TableEmpty } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { AddOrderButton, EditOrderButton } from "@/components/orders/order-form-dialog";
import { OrderStatusSelect } from "@/components/orders/order-status-select";
import { LiveRefresh } from "@/components/live-refresh";

export default async function OrdersPage() {
  const session = await requireUser();
  const role = session.user.role as Role;
  const [canSeePrices, canWrite, canUpdateStatus] = await Promise.all([
    hasPermission(role, "orders.pricing"),
    hasPermission(role, "orders.write"),
    hasPermission(role, "orders.update_status"),
  ]);
  // Projection: cmtRate / totalValue are not even selected without orders.pricing.
  const [rows, buyerOptions] = await Promise.all([
    listOrders(canSeePrices),
    canWrite ? listBuyerOptions() : Promise.resolve([]),
  ]);
  const colCount = 8 + (canSeePrices ? 2 : 0);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {rows.length} {rows.length === 1 ? "order" : "orders"}, newest first. Print any order as a work order for the floor.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <LiveRefresh />
          {canWrite && <AddOrderButton buyerOptions={buyerOptions} canSeePrices={canSeePrices} />}
        </div>
      </div>
      <Table className="mt-4">
        <TableHeader>
          <TableRow>
            <TableHead>PO Number</TableHead>
            <TableHead>Buyer</TableHead>
            <TableHead>Style</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead>Fabric</TableHead>
            <TableHead>Deadline</TableHead>
            {canSeePrices && <TableHead className="text-right">CMT Rate</TableHead>}
            {canSeePrices && <TableHead className="text-right">Total Value</TableHead>}
            <TableHead>Status</TableHead>
            <TableHead className="w-24 text-right"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty
              colSpan={colCount}
              icon={ClipboardList}
              title="No orders yet"
              hint={canWrite ? "Add a PO to start planning cutting, line balance and output." : "Orders appear here once the office adds a PO."}
            />
          )}
          {rows.map((o) => {
            // Present only when the query selected them (canSeePrices).
            const pricing = "cmtRate" in o ? { cmtRate: o.cmtRate, totalValue: o.totalValue } : null;
            return (
              <TableRow key={o.id}>
                <TableCell className="font-mono text-xs font-medium">{o.poNumber}</TableCell>
                <TableCell>{o.buyerName ?? "—"}</TableCell>
                <TableCell>{o.styleCode || "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(o.quantity)}</TableCell>
                <TableCell>
                  <Badge variant={fabricTone(o.isFabricReceived)}>
                    {o.isFabricReceived ? "Received" : "Pending"}
                  </Badge>
                </TableCell>
                <TableCell className="tabular-nums">{formatDate(o.deadline)}</TableCell>
                {pricing && (
                  <>
                    <TableCell className="text-right tabular-nums">{formatIDR(pricing.cmtRate)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIDR(pricing.totalValue)}</TableCell>
                  </>
                )}
                <TableCell>
                  {canUpdateStatus ? (
                    <OrderStatusSelect orderId={o.id} poNumber={o.poNumber} status={o.status} />
                  ) : (
                    <Badge variant={ORDER_STATUS_TONES[o.status]}>{ORDER_STATUS_LABELS[o.status]}</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href={`/orders/${o.id}/print`}
                      title={`Print work order ${o.poNumber}`}
                      aria-label={`Print work order ${o.poNumber}`}
                      className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
                    >
                      <Printer aria-hidden />
                    </Link>
                    {canWrite && (
                    <EditOrderButton
                      buyerOptions={buyerOptions}
                      canSeePrices={canSeePrices}
                      order={{
                        id: o.id,
                        poNumber: o.poNumber,
                        buyerId: o.buyerId,
                        styleCode: o.styleCode,
                        quantity: o.quantity,
                        isFabricReceived: o.isFabricReceived,
                        deadline: o.deadline,
                        ...(pricing ? { cmtRate: pricing.cmtRate } : {}),
                      }}
                    />
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </>
  );
}
