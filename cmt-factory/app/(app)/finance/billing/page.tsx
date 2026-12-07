import Link from "next/link";
import { FileText, ReceiptText } from "lucide-react";
import { requireOwner } from "@/lib/guards";
import { listBillingRows } from "@/lib/data/finance";
import { formatNumber } from "@/lib/orders-labels";
import { formatIDR } from "@/lib/resources-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { RecordPaymentButton } from "@/components/finance/record-payment-dialog";
import { buttonVariants } from "@/components/ui/button";
import { TableEmpty } from "@/components/empty-state";
import { paymentStatus } from "@/lib/status-tones";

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
            <TableEmpty colSpan={6} icon={ReceiptText} title="Nothing to bill yet" hint="Orders appear here once they are added on the Orders page." />
          )}
          {rows.map((r) => {
            const pct = r.totalValue > 0 ? Math.min(100, (r.paidAmount / r.totalValue) * 100) : 0;
            const outstanding = Math.max(0, r.totalValue - r.paidAmount);
            const status = paymentStatus(r.paidAmount, r.totalValue);
            return (
              <TableRow key={r.id}>
                <TableCell className="font-mono text-xs font-medium">
                  {r.poNumber}
                  {r.styleCode && <div className="font-sans text-xs text-muted-foreground">{r.styleCode}</div>}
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
                  <Badge variant={status.tone}>{status.label}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                  <Link
                    href={`/finance/billing/${r.id}/invoice`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                    aria-label={`Print invoice for ${r.poNumber}`}
                  >
                    <FileText aria-hidden />
                    Invoice
                  </Link>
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
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}
