import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { getOrderForPrint } from "@/lib/data/orders";
import { ORDER_STATUS_LABELS, formatDate, formatNumber } from "@/lib/orders-labels";
import { formatIDR } from "@/lib/resources-labels";
import { buttonVariants } from "@/components/ui/button";
import { PrintButton } from "@/components/print/print-button";
import {
  FieldGrid, PrintHeader, PrintSheet, SignatureLines, formatPrintDate,
} from "@/components/print/print-parts";

export const dynamic = "force-dynamic";

/**
 * Printable PO / work order.
 * With orders.pricing (Owner, Admin): office copy with CMT rate and total value.
 * Without it (Supervisor): "Floor Work Order". Pricing is never selected from the
 * database for that copy, so no money value can reach the page.
 */
export default async function OrderPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireUser();
  const role = session.user.role as Role;
  if (!(await hasPermission(role, "orders.view"))) notFound();
  const canSeePrices = await hasPermission(role, "orders.pricing");

  const { id } = await params;
  const order = await getOrderForPrint(id, canSeePrices);
  if (!order) notFound();

  const pricing = "cmtRate" in order ? { cmtRate: order.cmtRate, totalValue: order.totalValue } : null;
  const title = pricing ? "Purchase Order" : "Floor Work Order";

  const fields = [
    { label: "PO number", value: <span className="font-mono">{order.poNumber}</span> },
    { label: "Buyer", value: order.buyerName ?? "—" },
    { label: "Style", value: order.styleCode || "—" },
    { label: "Order quantity", value: <span className="tabular-nums">{formatNumber(order.quantity, 0)} pcs</span> },
    {
      label: "Fabric",
      value: order.isFabricReceived
        ? `Received${order.fabricReceivedMeters > 0 ? ` (${formatNumber(order.fabricReceivedMeters)} m)` : ""}`
        : "Not received yet",
    },
    { label: "Deadline", value: formatDate(order.deadline) },
    { label: "Order date", value: formatDate(order.orderDate) },
    { label: "Current status", value: ORDER_STATUS_LABELS[order.status] },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/orders" className={buttonVariants({ variant: "ghost", size: "lg" })}>
          <ArrowLeft aria-hidden />
          Back to orders
        </Link>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">
            {pricing ? "Office copy, includes pricing." : "Floor copy, no pricing."}
          </p>
          <PrintButton variant="default" />
        </div>
      </div>

      <PrintSheet>
        <PrintHeader
          onScreen
          title={title}
          subtitle={pricing ? "Office copy" : "For the sewing floor"}
          reference={order.poNumber}
          printedAt={formatPrintDate()}
        />

        <FieldGrid fields={fields} />

        {order.description && (
          <p className="mt-5 text-sm">
            <span className="text-xs text-muted-foreground">Description</span>
            <br />
            {order.description}
          </p>
        )}

        {pricing && (
          <section aria-label="Pricing" className="mt-6 break-inside-avoid">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-foreground text-left text-xs">
                  <th className="py-1.5 font-semibold">Item</th>
                  <th className="py-1.5 text-right font-semibold">Quantity</th>
                  <th className="py-1.5 text-right font-semibold">CMT rate</th>
                  <th className="py-1.5 text-right font-semibold">Total value</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border">
                  <td className="py-2">CMT service, style {order.styleCode || "—"}</td>
                  <td className="py-2 text-right tabular-nums">{formatNumber(order.quantity, 0)} pcs</td>
                  <td className="py-2 text-right tabular-nums">{formatIDR(pricing.cmtRate)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{formatIDR(pricing.totalValue)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        <section aria-label="Floor notes" className="mt-8 break-inside-avoid">
          <h2 className="text-xs font-semibold">Floor notes</h2>
          <div className="mt-2 grid gap-6" aria-hidden>
            <div className="border-b border-border" />
            <div className="border-b border-border" />
            <div className="border-b border-border" />
          </div>
        </section>

        <SignatureLines
          labels={pricing ? ["Prepared by", "Approved by (Owner)", "Received by (Supervisor)"] : ["Issued by", "Line supervisor", "QC check"]}
        />
      </PrintSheet>
    </div>
  );
}
