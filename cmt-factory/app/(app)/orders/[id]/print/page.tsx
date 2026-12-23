import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { getOrderForPrint } from "@/lib/data/orders";
import { buttonVariants } from "@/components/ui/button";
import { PrintButton } from "@/components/print/print-button";
import { FieldGrid, PrintHeader, PrintSheet, SignatureLines } from "@/components/print/print-parts";
import { getI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

/**
 * Printable PO / work order.
 * With orders.pricing (Owner, Admin): office copy with CMT rate and total value.
 * Without it (Supervisor): "Floor Work Order". Pricing is never selected from the
 * database for that copy, so no money value can reach the page.
 */
export default async function OrderPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { t, f } = await getI18n();
  const session = await requireUser();
  const role = session.user.role as Role;
  if (!(await hasPermission(role, "orders.view"))) notFound();
  const canSeePrices = await hasPermission(role, "orders.pricing");

  const { id } = await params;
  const order = await getOrderForPrint(id, canSeePrices);
  if (!order) notFound();

  const pricing = "cmtRate" in order ? { cmtRate: order.cmtRate, totalValue: order.totalValue } : null;
  const title = pricing ? t.orders.purchaseOrder : t.orders.floorWorkOrder;

  const fields = [
    { label: t.common.poNumberField, value: <span className="font-mono">{order.poNumber}</span> },
    { label: t.common.buyer, value: order.buyerName ?? "—" },
    { label: t.common.style, value: order.styleCode || "—" },
    { label: t.orders.orderQuantity, value: <span className="tabular-nums">{f.number(order.quantity, 0)} pcs</span> },
    {
      label: t.orders.fabric,
      value: order.isFabricReceived
        ? order.fabricReceivedMeters > 0 ? t.orders.receivedMeters(f.number(order.fabricReceivedMeters)) : t.orders.received
        : t.orders.notReceivedYet,
    },
    { label: t.common.deadline, value: f.date(order.deadline) },
    { label: t.orders.orderDate, value: f.date(order.orderDate) },
    { label: t.orders.currentStatus, value: t.enums.orderStatus[order.status] },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/orders" className={buttonVariants({ variant: "ghost", size: "lg" })}>
          <ArrowLeft aria-hidden />
          {t.orders.backToOrders}
        </Link>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">
            {pricing ? t.orders.officeCopyNote : t.orders.floorCopyNote}
          </p>
          <PrintButton variant="default" />
        </div>
      </div>

      <PrintSheet>
        <PrintHeader
          onScreen
          title={title}
          subtitle={pricing ? t.orders.officeCopy : t.orders.forFloor}
          reference={order.poNumber}
          printedAt={f.printDate()}
        />

        <FieldGrid fields={fields} />

        {order.description && (
          <p className="mt-5 text-sm">
            <span className="text-xs text-muted-foreground">{t.common.description}</span>
            <br />
            {order.description}
          </p>
        )}

        {pricing && (
          <section aria-label={t.orders.pricing} className="mt-6 break-inside-avoid">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-foreground text-left text-xs">
                  <th className="py-1.5 font-semibold">{t.orders.item}</th>
                  <th className="py-1.5 text-right font-semibold">{t.common.quantity}</th>
                  <th className="py-1.5 text-right font-semibold">{t.orders.cmtRateField}</th>
                  <th className="py-1.5 text-right font-semibold">{t.orders.totalValueField}</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border">
                  <td className="py-2">{t.orders.cmtServiceStyle(order.styleCode || "—")}</td>
                  <td className="py-2 text-right tabular-nums">{f.number(order.quantity, 0)} pcs</td>
                  <td className="py-2 text-right tabular-nums">{f.idr(pricing.cmtRate)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{f.idr(pricing.totalValue)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        <section aria-label={t.orders.floorNotes} className="mt-8 break-inside-avoid">
          <h2 className="text-xs font-semibold">{t.orders.floorNotes}</h2>
          <div className="mt-2 grid gap-6" aria-hidden>
            <div className="border-b border-border" />
            <div className="border-b border-border" />
            <div className="border-b border-border" />
          </div>
        </section>

        <SignatureLines
          labels={pricing ? [t.print.preparedBy, t.print.approvedByOwner, t.orders.receivedBySupervisor] : [t.orders.issuedBy, t.print.lineSupervisor, t.orders.qcCheck]}
        />
      </PrintSheet>
    </div>
  );
}
