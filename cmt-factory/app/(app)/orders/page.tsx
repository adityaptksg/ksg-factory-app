import Link from "next/link";
import { ClipboardList, Printer } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listOrders } from "@/lib/data/orders";
import { listBuyerOptions } from "@/lib/data/buyers";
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
import { getI18n } from "@/lib/i18n/server";

export default async function OrdersPage() {
  const { t, f } = await getI18n();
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
          {t.orders.count(rows.length)}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <LiveRefresh />
          {canWrite && <AddOrderButton buyerOptions={buyerOptions} canSeePrices={canSeePrices} />}
        </div>
      </div>
      <Table className="mt-4 xl:[&_td]:px-2 xl:[&_th]:px-2">
        <TableHeader>
          <TableRow>
            <TableHead>{t.common.poNumber}</TableHead>
            <TableHead>{t.common.buyer}</TableHead>
            <TableHead>{t.common.style}</TableHead>
            <TableHead className="text-right">{t.common.qty}</TableHead>
            <TableHead>{t.orders.fabric}</TableHead>
            <TableHead>{t.common.deadline}</TableHead>
            {canSeePrices && <TableHead className="text-right">{t.orders.cmtRate}</TableHead>}
            {canSeePrices && <TableHead className="text-right">{t.orders.totalValue}</TableHead>}
            <TableHead>{t.common.status}</TableHead>
            <TableHead className="w-24 text-right"><span className="sr-only">{t.common.actions}</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty
              colSpan={colCount}
              icon={ClipboardList}
              title={t.orders.emptyTitle}
              hint={canWrite ? t.orders.emptyWrite : t.orders.emptyRead}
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
                <TableCell className="text-right tabular-nums">{f.number(o.quantity)}</TableCell>
                <TableCell>
                  <Badge variant={fabricTone(o.isFabricReceived)}>
                    {o.isFabricReceived ? t.orders.received : t.orders.fabricPending}
                  </Badge>
                </TableCell>
                <TableCell className="tabular-nums">{f.date(o.deadline)}</TableCell>
                {pricing && (
                  <>
                    <TableCell className="text-right tabular-nums">{f.idr(pricing.cmtRate)}</TableCell>
                    <TableCell className="text-right tabular-nums">{f.idr(pricing.totalValue)}</TableCell>
                  </>
                )}
                <TableCell>
                  {canUpdateStatus ? (
                    <OrderStatusSelect orderId={o.id} poNumber={o.poNumber} status={o.status} />
                  ) : (
                    <Badge variant={ORDER_STATUS_TONES[o.status]}>{t.enums.orderStatus[o.status]}</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href={`/orders/${o.id}/print`}
                      title={t.orders.printOne(o.poNumber)}
                      aria-label={t.orders.printOne(o.poNumber)}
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
