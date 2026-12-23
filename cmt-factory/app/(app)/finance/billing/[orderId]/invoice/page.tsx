import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireOwner } from "@/lib/guards";
import { getInvoiceStatement } from "@/lib/data/finance";
import { toDateInput } from "@/lib/orders-labels";
import { paymentStatus } from "@/lib/status-tones";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PrintButton } from "@/components/print/print-button";
import { FACTORY_NAME, PrintHeader, PrintSheet, SignatureLines } from "@/components/print/print-parts";
import { getI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

/** Payment log lines are written as "YYYY-MM-DD: Rp 1,000 (note)" by recordInvoicePayment. */
function parsePaymentLine(line: string) {
  const m = /^(\d{4}-\d{2}-\d{2}): (.+?)(?: \((.*)\))?$/.exec(line.trim());
  return m
    ? { date: m[1], amount: Number(m[2].replace(/\D/g, "")), note: m[3] ?? "" }
    : { date: null, amount: null, note: line.trim() };
}

/** Printable buyer invoice / billing statement for one order. OWNER only. */
export default async function InvoicePrintPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { t, f } = await getI18n();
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
          {t.invoice.back}
        </Link>
        <PrintButton variant="default" />
      </div>

      <PrintSheet>
        <PrintHeader
          onScreen
          title={t.invoice.title}
          subtitle={t.invoice.subtitle}
          reference={first ? t.invoice.reference(first.invoiceNumber) : t.invoice.noNumber}
          printedAt={f.printDate()}
        />

        <div className="grid gap-6 sm:grid-cols-2">
          <section aria-label={t.invoice.billTo}>
            <h2 className="text-xs text-muted-foreground">{t.invoice.billTo}</h2>
            <p className="mt-1 text-base font-semibold">{order.buyerName ?? "—"}</p>
            <div className="mt-1 grid gap-0.5 text-sm">
              {order.buyerContact && <span>{t.invoice.attn(order.buyerContact)}</span>}
              {order.buyerAddress && <span className="whitespace-pre-line">{order.buyerAddress}</span>}
              {order.buyerPhone && <span>{order.buyerPhone}</span>}
              {order.buyerEmail && <span>{order.buyerEmail}</span>}
            </div>
          </section>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 self-start text-sm sm:justify-self-end">
            <dt className="text-muted-foreground">{t.invoice.number}</dt>
            <dd className="font-mono font-medium">{first?.invoiceNumber ?? t.invoice.notIssued}</dd>
            <dt className="text-muted-foreground">{t.common.poNumberField}</dt>
            <dd className="font-mono font-medium">{order.poNumber}</dd>
            <dt className="text-muted-foreground">{t.invoice.issueDate}</dt>
            <dd>{f.businessDate(first?.issueDate ?? toDateInput(new Date()))}</dd>
            <dt className="text-muted-foreground">{t.invoice.dueDate}</dt>
            <dd>{first?.dueDate ? f.businessDate(first.dueDate) : t.invoice.onReceipt}</dd>
            <dt className="text-muted-foreground">{t.common.status}</dt>
            <dd><Badge variant={status.tone}>{t.enums.paymentStatus[status.key]}</Badge></dd>
          </dl>
        </div>

        <table className="mt-8 w-full text-sm">
          <thead>
            <tr className="border-b-2 border-foreground text-left text-xs">
              <th className="py-1.5 font-semibold">{t.common.description}</th>
              <th className="py-1.5 text-right font-semibold">{t.common.quantity}</th>
              <th className="py-1.5 text-right font-semibold">{t.orders.cmtRateField}</th>
              <th className="py-1.5 text-right font-semibold">{t.invoice.lineAmount}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border">
              <td className="py-2.5">
                {t.invoice.service}
                <div className="text-xs text-muted-foreground">
                  {t.invoice.styleLine(order.styleCode || "—")}{order.description ? `, ${order.description}` : ""}
                </div>
              </td>
              <td className="py-2.5 text-right tabular-nums">{f.number(order.quantity, 0)} pcs</td>
              <td className="py-2.5 text-right tabular-nums">{f.idr(order.cmtRate ?? 0)}</td>
              <td className="py-2.5 text-right tabular-nums">{f.idr(order.totalValue)}</td>
            </tr>
          </tbody>
        </table>

        <dl className="mt-4 ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm break-inside-avoid">
          <dt>{t.orders.totalValueField}</dt>
          <dd className="text-right tabular-nums">{f.idr(order.totalValue)}</dd>
          <dt>{t.invoice.paymentsReceived}</dt>
          <dd className="text-right tabular-nums">− {f.idr(paidAmount)}</dd>
          <dt className="mt-1 border-t-2 border-foreground pt-2 text-base font-semibold">{t.invoice.balanceDue}</dt>
          <dd className="mt-1 border-t-2 border-foreground pt-2 text-right text-base font-semibold tabular-nums">
            {f.idr(balance)}
          </dd>
        </dl>

        <section aria-labelledby="payments-heading" className="mt-8 break-inside-avoid">
          <h2 id="payments-heading" className="text-xs font-semibold">{t.invoice.paymentsReceived}</h2>
          {payments.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t.invoice.noPayments}</p>
          ) : (
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="border-b border-foreground text-left text-xs">
                  <th className="py-1 font-semibold">{t.common.date}</th>
                  <th className="py-1 font-semibold">{t.invoice.refCol}</th>
                  <th className="py-1 font-semibold">{t.common.note}</th>
                  <th className="py-1 text-right font-semibold">{t.common.amount}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="py-1.5">{p.date ? f.businessDate(p.date) : "—"}</td>
                    <td className="py-1.5 font-mono text-xs">{p.invoice}</td>
                    <td className="py-1.5">{p.note || "—"}</td>
                    <td className="py-1.5 text-right tabular-nums">{f.idr(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <p className="mt-8 text-xs text-muted-foreground">
          {t.invoice.quote}
        </p>
        <SignatureLines className="max-w-xs" labels={[t.invoice.signature(FACTORY_NAME)]} />
      </PrintSheet>
    </div>
  );
}
