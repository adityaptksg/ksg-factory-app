import Link from "next/link";
import { ArrowLeft, Scissors } from "lucide-react";
import { requireOwner } from "@/lib/guards";
import { findPayrollPeriod } from "@/lib/data/finance";
import { PAYROLL_STATUS_LABELS, resolveRange } from "@/lib/finance-labels";
import { formatNumber, toDateInput } from "@/lib/orders-labels";
import { formatBusinessDate } from "@/lib/production-labels";
import { formatIDR } from "@/lib/resources-labels";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PrintButton } from "@/components/print/print-button";
import {
  FACTORY_NAME, PrintHeader, PrintSheet, SignatureLines, formatPrintDate,
} from "@/components/print/print-parts";

export const dynamic = "force-dynamic";

type Item = NonNullable<Awaited<ReturnType<typeof findPayrollPeriod>>>["items"][number];

function workBasis(item: Item) {
  return item.wageType === "DAILY"
    ? { measure: `${formatNumber(item.daysWorked, 1)} days`, pay: item.baseAmount, calc: `${formatNumber(item.daysWorked, 1)} × ${formatIDR(item.dailyRate)}` }
    : { measure: `${formatNumber(item.piecesMade, 0)} pcs`, pay: item.pieceAmount, calc: `${formatNumber(item.piecesMade, 0)} × ${formatIDR(item.pieceRate)}` };
}

/** Printable payroll summary followed by one payslip per worker. OWNER only. */
export default async function PayrollPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; end?: string | string[]; slips?: string | string[] }>;
}) {
  await requireOwner();
  const sp = await searchParams;
  const { start, end } = resolveRange(sp, toDateInput(new Date()));
  const onePerPage = sp.slips === "page";
  const current = await findPayrollPeriod(start, end);
  const period = `${formatBusinessDate(start)} to ${formatBusinessDate(end)}`;
  const printedAt = formatPrintDate();
  const back = `/finance/payroll?start=${start}&end=${end}`;
  const layoutHref = (slips: "cut" | "page") => `/finance/payroll/print?start=${start}&end=${end}${slips === "page" ? "&slips=page" : ""}`;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={back} className={buttonVariants({ variant: "ghost", size: "lg" })}>
          <ArrowLeft aria-hidden />
          Back to payroll
        </Link>
        {current && (
          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Payslip layout" className="flex rounded-lg bg-muted p-0.5 text-sm">
              <Link
                href={layoutHref("cut")}
                aria-current={!onePerPage ? "true" : undefined}
                className={cn("rounded-md px-3 py-1.5", !onePerPage ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}
              >
                Payslips with cut lines
              </Link>
              <Link
                href={layoutHref("page")}
                aria-current={onePerPage ? "true" : undefined}
                className={cn("rounded-md px-3 py-1.5", onePerPage ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}
              >
                One payslip per page
              </Link>
            </div>
            <PrintButton variant="default" />
          </div>
        )}
      </div>

      {!current ? (
        <div className="rounded-lg bg-card ring-1 ring-border">
          <EmptyState
            title="No payroll for these dates"
            hint={<>Generate payroll for {period} first, then print it from the Payroll tab.</>}
          >
            <Link href={back} className={cn(buttonVariants({ variant: "outline" }), "mt-2")}>Go to payroll</Link>
          </EmptyState>
        </div>
      ) : (
        <>
          <PrintSheet>
            <PrintHeader
              onScreen
              title="Payroll Sheet"
              subtitle={`Status: ${PAYROLL_STATUS_LABELS[current.period.status]}`}
              reference={`Period ${period}`}
              printedAt={printedAt}
            />
            <table className="w-full text-[0.78rem]">
              <thead>
                <tr className="border-b-2 border-foreground text-left text-xs">
                  <th className="py-1.5 pr-2 text-right font-semibold">No.</th>
                  <th className="py-1.5 pr-2 font-semibold">Worker</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">Worked</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">Base / piece pay</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">Bonus</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">Deduction</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">Net pay</th>
                  <th className="w-24 py-1.5 font-semibold">Received (sign)</th>
                </tr>
              </thead>
              <tbody>
                {current.items.map((item, i) => {
                  const basis = workBasis(item);
                  return (
                    <tr key={item.id} className="border-b border-border break-inside-avoid">
                      <td className="py-2 pr-2 text-right tabular-nums text-muted-foreground">{i + 1}</td>
                      <td className="py-2 pr-2">
                        <div className="font-medium">{item.workerName}</div>
                        <div className="text-xs text-muted-foreground">
                          <span className="font-mono">{item.employeeCode}</span>, {item.wageType === "DAILY" ? "daily" : "piece-rate"}
                        </div>
                      </td>
                      <td className="py-2 pr-2 text-right tabular-nums">{basis.measure}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{formatIDR(basis.pay)}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{formatIDR(item.bonus)}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{formatIDR(item.deduction)}</td>
                      <td className="py-2 pr-2 text-right font-semibold tabular-nums">{formatIDR(item.netAmount)}</td>
                      <td className="py-2"><div className="h-6 border-b border-dotted border-foreground/60" /></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-foreground">
                  <td colSpan={6} className="py-2 pr-2 text-right font-semibold">
                    Total net pay ({current.items.length} {current.items.length === 1 ? "worker" : "workers"})
                  </td>
                  <td className="py-2 pr-2 text-right text-sm font-bold tabular-nums">{formatIDR(current.period.totalAmount)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
            <SignatureLines labels={["Prepared by", "Approved by (Owner)"]} className="max-w-lg" />
          </PrintSheet>

          <PrintSheet className="break-before-page">
            <h2 className="mb-4 text-sm font-semibold print:hidden">Payslips</h2>
            <div className={cn("grid", onePerPage ? "gap-8" : "gap-0")}>
              {current.items.map((item, i) => (
                <div key={item.id} className={cn(onePerPage && i < current.items.length - 1 && "break-after-page")}>
                  {!onePerPage && i > 0 && (
                    <div className="flex items-center gap-2 py-3 text-muted-foreground" aria-hidden>
                      <Scissors className="size-3.5" />
                      <div className="flex-1 border-t border-dashed border-foreground/50" />
                    </div>
                  )}
                  <Payslip item={item} period={period} printedAt={printedAt} />
                </div>
              ))}
            </div>
          </PrintSheet>
        </>
      )}
    </div>
  );
}

function Payslip({ item, period, printedAt }: { item: Item; period: string; printedAt: string }) {
  const basis = workBasis(item);
  return (
    <section aria-label={`Payslip for ${item.workerName}`} className="break-inside-avoid py-1">
      <div className="flex items-start justify-between gap-4 border-b border-foreground pb-2">
        <div>
          <div className="font-bold">{FACTORY_NAME}</div>
          <div className="text-xs text-muted-foreground">Payslip, {period}</div>
        </div>
        <div className="text-right">
          <div className="font-semibold">{item.workerName}</div>
          <div className="text-xs text-muted-foreground">
            <span className="font-mono">{item.employeeCode}</span>, {item.wageType === "DAILY" ? "daily wage" : "piece-rate"}
          </div>
        </div>
      </div>
      <div className="mt-2 grid gap-6 sm:grid-cols-[1fr_12rem]">
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          <dt>
            {item.wageType === "DAILY" ? "Base pay" : "Piece pay"}
            <span className="ml-1 text-xs text-muted-foreground">({basis.calc})</span>
          </dt>
          <dd className="text-right tabular-nums">{formatIDR(basis.pay)}</dd>
          <dt>Bonus</dt>
          <dd className="text-right tabular-nums">{formatIDR(item.bonus)}</dd>
          <dt>Deduction</dt>
          <dd className="text-right tabular-nums">− {formatIDR(item.deduction)}</dd>
          <dt className="border-t border-foreground pt-1 font-semibold">Net pay</dt>
          <dd className="border-t border-foreground pt-1 text-right font-bold tabular-nums">{formatIDR(item.netAmount)}</dd>
        </dl>
        <div className="flex flex-col justify-end text-xs">
          <div className="h-10 border-b border-foreground" />
          <div className="mt-1 font-medium">Received by worker</div>
          <div className="text-muted-foreground">Printed {printedAt}</div>
        </div>
      </div>
    </section>
  );
}
