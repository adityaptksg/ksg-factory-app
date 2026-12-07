import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireOwner } from "@/lib/guards";
import { getInvoiceStatement } from "@/lib/data/finance";
import { formatNumber, toDateInput } from "@/lib/orders-labels";
import { formatBusinessDate } from "@/lib/production-labels";
import { formatIDR } from "@/lib/resources-labels";
import { paymentStatus } from "@/lib/status-tones";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PrintButton } from "@/components/print/print-button";
import { FACTORY_NAME, PrintHeader, PrintSheet, SignatureLines, formatPrintDate } from "@/components/print/print-parts";

export const dynamic = "force-dynamic";

/** Payment log lines are written as "YYYY-MM-DD: Rp 1,000 (note)" by recordPayment. */
function parsePaymentLine(line: string) {
  const m = /^(\d{4}-\d{2}-\d{2}): (.+?)(?: \((.*)\))?$/.exec(line.trim());
  return m ? { date: m[1], amount: m[2], note: m[3] ?? "" } : { date: null, amount: "", note: line.trim() };
}

/** Printable buyer invoice / billing statement for one order. OWNER only. */
export default async function InvoicePrintPage({ params }: { params: Promise<{ orderId: string }> }) {
  await requireOwner();
  const { orderId } = await params;
  const data = await getInvoiceStatement(orderId);
  if (!data) notFound();

  const { order, invoices, paidAmount } = data;
  const balance = Math.max(0, order.totalValue - paidAmount);
  const status = paymentStatus(paidAmount, order.totalValue);
  const first = invoices[0];
  const payments = invoices.flatMap((inv) =>
    (inv.paymentNotes ?? "").split("\n").filter(Boolean).map((line) => ({ invoice: inv.invoiceNumber, ...parsePaymentLine(line) })),
  );

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/finance/billing" className={buttonVariants({ variant: "ghost", size: "lg" })}>
          <ArrowLeft aria-hidden />
          Back to billing
        </Link>
        <PrintButton variant="default" />
      </div>

      <PrintSheet>
        <PrintHeader
          onScreen
          title="Invoice"
          subtitle="Billing statement"
          reference={first ? `Invoice ${first.invoiceNumber}` : "Invoice number assigned at first payment"}
          printedAt={formatPrintDate()}
        />

        <div className="grid gap-6 sm:grid-cols-2">
          <section aria-label="Bill to">
            <h2 className="text-xs text-muted-foreground">Bill to</h2>
            <p className="mt-1 text-base font-semibold">{order.buyerName ?? "—"}</p>
            <div className="mt-1 grid gap-0.5 text-sm">
              {order.buyerContact && <span>Attn: {order.buyerContact}</span>}
              {order.buyerAddress && <span className="whitespace-pre-line">{order.buyerAddress}</span>}
              {order.buyerPhone && <span>{order.buyerPhone}</span>}
              {order.buyerEmail && <span>{order.buyerEmail}</span>}
            </div>
          </section>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 self-start text-sm sm:justify-self-end">
            <dt className="text-muted-foreground">Invoice no.</dt>
            <dd className="font-mono font-medium">{first?.invoiceNumber ?? "Not issued"}</dd>
            <dt className="text-muted-foreground">PO number</dt>
            <dd className="font-mono font-medium">{order.poNumber}</dd>
            <dt className="text-muted-foreground">Issue date</dt>
            <dd>{formatBusinessDate(first?.issueDate ?? toDateInput(new Date()))}</dd>
            <dt className="text-muted-foreground">Due date</dt>
            <dd>{first?.dueDate ? formatBusinessDate(first.dueDate) : "On receipt"}</dd>
            <dt className="text-muted-foreground">Status</dt>
            <dd><Badge variant={status.tone}>{status.label}</Badge></dd>
          </dl>
        </div>

        <table className="mt-8 w-full text-sm">
          <thead>
            <tr className="border-b-2 border-foreground text-left text-xs">
              <th className="py-1.5 font-semibold">Description</th>
              <th className="py-1.5 text-right font-semibold">Quantity</th>
              <th className="py-1.5 text-right font-semibold">CMT rate</th>
              <th className="py-1.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border">
              <td className="py-2.5">
                CMT service (cut, make, trim)
                <div className="text-xs text-muted-foreground">
                  Style {order.styleCode || "—"}{order.description ? `, ${order.description}` : ""}
                </div>
              </td>
              <td className="py-2.5 text-right tabular-nums">{formatNumber(order.quantity, 0)} pcs</td>
              <td className="py-2.5 text-right tabular-nums">{formatIDR(order.cmtRate ?? 0)}</td>
              <td className="py-2.5 text-right tabular-nums">{formatIDR(order.totalValue)}</td>
            </tr>
          </tbody>
        </table>

        <dl className="mt-4 ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm break-inside-avoid">
          <dt>Total value</dt>
          <dd className="text-right tabular-nums">{formatIDR(order.totalValue)}</dd>
          <dt>Payments received</dt>
          <dd className="text-right tabular-nums">− {formatIDR(paidAmount)}</dd>
          <dt className="mt-1 border-t-2 border-foreground pt-2 text-base font-semibold">Balance due</dt>
          <dd className="mt-1 border-t-2 border-foreground pt-2 text-right text-base font-semibold tabular-nums">
            {formatIDR(balance)}
          </dd>
        </dl>

        <section aria-labelledby="payments-heading" className="mt-8 break-inside-avoid">
          <h2 id="payments-heading" className="text-xs font-semibold">Payments received</h2>
          {payments.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No payments recorded yet.</p>
          ) : (
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="border-b border-foreground text-left text-xs">
                  <th className="py-1 font-semibold">Date</th>
                  <th className="py-1 font-semibold">Reference</th>
                  <th className="py-1 font-semibold">Note</th>
                  <th className="py-1 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="py-1.5">{p.date ? formatBusinessDate(p.date) : "—"}</td>
                    <td className="py-1.5 font-mono text-xs">{p.invoice}</td>
                    <td className="py-1.5">{p.note || "—"}</td>
                    <td className="py-1.5 text-right tabular-nums">{p.amount || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <p className="mt-8 text-xs text-muted-foreground">
          Please quote the invoice number or PO number with your payment.
        </p>
        <SignatureLines className="max-w-xs" labels={[`Authorized signature, ${FACTORY_NAME}`]} />
      </PrintSheet>
    </div>
  );
}
