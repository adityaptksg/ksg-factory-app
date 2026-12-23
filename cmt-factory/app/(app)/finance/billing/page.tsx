import Link from "next/link";
import { FileText, ReceiptText } from "lucide-react";
import { requireOwner } from "@/lib/guards";
import { listBillingRows } from "@/lib/data/finance";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { RecordPaymentButton } from "@/components/finance/record-payment-dialog";
import { buttonVariants } from "@/components/ui/button";
import { TableEmpty } from "@/components/empty-state";
import { paymentStatus } from "@/lib/status-tones";
import { getI18n } from "@/lib/i18n/server";

export default async function BillingPage() {
  const { t, f } = await getI18n();
  await requireOwner();
  const rows = await listBillingRows();

  return (
    <section aria-labelledby="billing-heading" className="grid grid-cols-1 gap-4">
      <h2 id="billing-heading" className="text-sm font-normal text-muted-foreground">
        {t.finance.billingHint}
      </h2>
      <Table className="xl:[&_td]:px-2 xl:[&_th]:px-2">
        <TableHeader>
          <TableRow>
            <TableHead>{t.common.poNumber}</TableHead>
            <TableHead>{t.common.buyer}</TableHead>
            <TableHead className="text-right">{t.finance.totalValue}</TableHead>
            <TableHead className="w-64">{t.finance.paidVsTotal}</TableHead>
            <TableHead>{t.common.status}</TableHead>
            <TableHead className="text-right">{t.common.actions}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty colSpan={6} icon={ReceiptText} title={t.finance.nothingToBill} hint={t.finance.nothingToBillHint} />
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
                  {f.idr(r.totalValue)}
                  <div className="text-xs text-muted-foreground">
                    {f.number(r.quantity, 0)} × {f.idr(r.cmtRate ?? 0)}
                  </div>
                </TableCell>
                <TableCell>
                  <div
                    role="progressbar"
                    aria-label={t.finance.paidFor(r.poNumber)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(pct)}
                    className="h-2 w-full overflow-hidden rounded-full bg-muted"
                  >
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 text-xs tabular-nums text-muted-foreground">
                    {t.finance.paidOf(f.idr(r.paidAmount), f.idr(r.totalValue), Math.round(pct))}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={status.tone}>{t.enums.paymentStatus[status.key]}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                  <Link
                    href={`/finance/billing/${r.id}/invoice`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                    aria-label={t.finance.printInvoiceFor(r.poNumber)}
                  >
                    <FileText aria-hidden />
                    {t.finance.invoice}
                  </Link>
                  <RecordPaymentButton
                    orderId={r.id}
                    poNumber={r.poNumber}
                    outstanding={outstanding}
                    disabledReason={
                      r.totalValue <= 0
                        ? t.finance.needValue
                        : outstanding <= 0
                          ? t.finance.fullyPaid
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
