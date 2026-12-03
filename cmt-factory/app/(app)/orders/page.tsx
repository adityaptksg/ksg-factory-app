import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listOrders } from "@/lib/data/orders";
import { listBuyerOptions } from "@/lib/data/buyers";
import { ORDER_STATUS_LABELS, formatDate, formatNumber } from "@/lib/orders-labels";
import { formatIDR } from "@/lib/resources-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { AddOrderButton, EditOrderButton } from "@/components/orders/order-form-dialog";
import { OrderStatusSelect } from "@/components/orders/order-status-select";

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
  const colCount = 7 + (canSeePrices ? 2 : 0) + (canWrite ? 1 : 0);

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Orders</h1>
        {canWrite && <AddOrderButton buyerOptions={buyerOptions} canSeePrices={canSeePrices} />}
      </div>
      <Table className="mt-6">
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
            {canWrite && <TableHead className="w-16"><span className="sr-only">Actions</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={colCount} className="py-8 text-center text-muted-foreground">
                No orders yet.
              </TableCell>
            </TableRow>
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
                  <Badge variant={o.isFabricReceived ? "secondary" : "outline"}>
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
                    <Badge variant="outline">{ORDER_STATUS_LABELS[o.status]}</Badge>
                  )}
                </TableCell>
                {canWrite && (
                  <TableCell>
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
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </>
  );
}
