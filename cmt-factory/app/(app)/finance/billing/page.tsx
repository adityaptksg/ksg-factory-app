import { requireOwner } from "@/lib/guards";
import { listBillingRows } from "@/lib/data/finance";
import { formatNumber } from "@/lib/orders-labels";
import { formatIDR } from "@/lib/resources-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { RecordPaymentButton } from "@/components/finance/record-payment-dialog";

function paymentStatus(paid: number, total: number) {
  if (total > 0 && paid >= total) return { label: "Paid", variant: "secondary" as const };
  if (paid > 0) return { label: "Partially paid", variant: "outline" as const };
  return { label: "Unpaid", variant: "outline" as const };
}

export default async function BillingPage() {
  await requireOwner();
  const rows = await listBillingRows();

  return (
    <section aria-labelledby="billing-heading" className="grid gap-4">
      <h2 id="billing-heading" className="text-sm font-normal text-muted-foreground">
        Order value is quantity × CMT rate. Payments are recorded against each order&apos;s invoice.
      </h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>PO Number</TableHead>
            <TableHead>Buyer</TableHead>
            <TableHead className="text-right">Total Value</TableHead>
            <TableHead className="w-64">Paid vs Total</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                No orders yet.
              </TableCell>
            </TableRow>
          )}
          {rows.map((r) => {
            const pct = r.totalValue > 0 ? Math.min(100, (r.paidAmount / r.totalValue) * 100) : 0;
            const outstanding = Math.max(0, r.totalValue - r.paidAmount);
            const status = paymentStatus(r.paidAmount, r.totalValue);
            return (
              <TableRow key={r.id}>
                <TableCell className="font-medium">
                  {r.poNumber}
                  {r.styleCode && <div className="text-xs text-muted-foreground">{r.styleCode}</div>}
                </TableCell>
                <TableCell>{r.buyerName ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatIDR(r.totalValue)}
                  <div className="text-xs text-muted-foreground">
                    {formatNumber(r.quantity, 0)} × {formatIDR(r.cmtRate ?? 0)}
                  </div>
                </TableCell>
                <TableCell>
                  <div
                    role="progressbar"
                    aria-label={`Paid for ${r.poNumber}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(pct)}
                    className="h-2 w-full overflow-hidden rounded-full bg-muted"
                  >
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 text-xs tabular-nums text-muted-foreground">
                    {formatIDR(r.paidAmount)} of {formatIDR(r.totalValue)} ({Math.round(pct)}%)
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <RecordPaymentButton
                    orderId={r.id}
                    poNumber={r.poNumber}
                    outstanding={outstanding}
                    disabledReason={
                      r.totalValue <= 0
                        ? "Set a quantity and CMT rate on this order first"
                        : outstanding <= 0
                          ? "This order is fully paid"
                          : undefined
                    }
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}
