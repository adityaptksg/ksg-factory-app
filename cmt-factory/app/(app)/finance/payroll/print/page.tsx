import Link from "next/link";
import { ArrowLeft, Scissors } from "lucide-react";
import { requireOwner } from "@/lib/guards";
import { findPayrollPeriod } from "@/lib/data/finance";
import { resolveRange } from "@/lib/finance-labels";
import { toDateInput } from "@/lib/orders-labels";
import type { I18n } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PrintButton } from "@/components/print/print-button";
import { FACTORY_NAME, PrintHeader, PrintSheet, SignatureLines } from "@/components/print/print-parts";

export const dynamic = "force-dynamic";

type Item = NonNullable<Awaited<ReturnType<typeof findPayrollPeriod>>>["items"][number];

function workBasis(item: Item, { t, f }: Pick<I18n, "t" | "f">) {
  return item.wageType === "DAILY"
    ? { measure: t.finance.days(f.number(item.daysWorked, 1)), pay: item.baseAmount, calc: `${f.number(item.daysWorked, 1)} × ${f.idr(item.dailyRate)}` }
    : { measure: `${f.number(item.piecesMade, 0)} pcs`, pay: item.pieceAmount, calc: `${f.number(item.piecesMade, 0)} × ${f.idr(item.pieceRate)}` };
}

/** Printable payroll summary followed by one payslip per worker. OWNER only. */
export default async function PayrollPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; end?: string | string[]; slips?: string | string[] }>;
}) {
  const { t, f } = await getI18n();
  await requireOwner();
  const sp = await searchParams;
  const { start, end } = resolveRange(sp, toDateInput(new Date()));
  const onePerPage = sp.slips === "page";
  const current = await findPayrollPeriod(start, end);
  const period = t.common.period(f.businessDate(start), f.businessDate(end));
  const printedAt = f.printDate();
  const back = `/finance/payroll?start=${start}&end=${end}`;
  const layoutHref = (slips: "cut" | "page") => `/finance/payroll/print?start=${start}&end=${end}${slips === "page" ? "&slips=page" : ""}`;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={back} className={buttonVariants({ variant: "ghost", size: "lg" })}>
          <ArrowLeft aria-hidden />
          {t.payslip.back}
        </Link>
        {current && (
          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label={t.payslip.layout} className="flex rounded-lg bg-muted p-0.5 text-sm">
              <Link
                href={layoutHref("cut")}
                aria-current={!onePerPage ? "true" : undefined}
                className={cn("rounded-md px-3 py-1.5", !onePerPage ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}
              >
                {t.payslip.cut}
              </Link>
              <Link
                href={layoutHref("page")}
                aria-current={onePerPage ? "true" : undefined}
                className={cn("rounded-md px-3 py-1.5", onePerPage ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}
              >
                {t.payslip.perPage}
              </Link>
            </div>
            <PrintButton variant="default" />
          </div>
        )}
      </div>

      {!current ? (
        <div className="rounded-lg bg-card ring-1 ring-border">
          <EmptyState
            title={t.payslip.none}
            hint={t.payslip.noneHint(period)}
          >
            <Link href={back} className={cn(buttonVariants({ variant: "outline" }), "mt-2")}>{t.payslip.go}</Link>
          </EmptyState>
        </div>
      ) : (
        <>
          <PrintSheet>
            <PrintHeader
              onScreen
              title={t.payslip.sheet}
              subtitle={t.payslip.statusLine(t.enums.payrollStatus[current.period.status])}
              reference={t.print.period(period)}
              printedAt={printedAt}
            />
            <table className="w-full text-[0.78rem]">
              <thead>
                <tr className="border-b-2 border-foreground text-left text-xs">
                  <th className="py-1.5 pr-2 text-right font-semibold">{t.payslip.no}</th>
                  <th className="py-1.5 pr-2 font-semibold">{t.common.worker}</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">{t.payslip.worked}</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">{t.payslip.basePiece}</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">{t.common.bonus}</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">{t.common.deduction}</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">{t.payslip.netPay}</th>
                  <th className="w-24 py-1.5 font-semibold">{t.payslip.received}</th>
                </tr>
              </thead>
              <tbody>
                {current.items.map((item, i) => {
                  const basis = workBasis(item, { t, f });
                  return (
                    <tr key={item.id} className="border-b border-border break-inside-avoid">
                      <td className="py-2 pr-2 text-right tabular-nums text-muted-foreground">{i + 1}</td>
                      <td className="py-2 pr-2">
                        <div className="font-medium">{item.workerName}</div>
                        <div className="text-xs text-muted-foreground">
                          <span className="font-mono">{item.employeeCode}</span>, {item.wageType === "DAILY" ? t.payslip.daily : t.payslip.pieceRate}
                        </div>
                      </td>
                      <td className="py-2 pr-2 text-right tabular-nums">{basis.measure}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{f.idr(basis.pay)}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{f.idr(item.bonus)}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{f.idr(item.deduction)}</td>
                      <td className="py-2 pr-2 text-right font-semibold tabular-nums">{f.idr(item.netAmount)}</td>
                      <td className="py-2"><div className="h-6 border-b border-dotted border-foreground/60" /></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-foreground">
                  <td colSpan={6} className="py-2 pr-2 text-right font-semibold">
                    {t.payslip.total(current.items.length)}
                  </td>
                  <td className="py-2 pr-2 text-right text-sm font-bold tabular-nums">{f.idr(current.period.totalAmount)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
            <SignatureLines labels={[t.print.preparedBy, t.print.approvedByOwner]} className="max-w-lg" />
          </PrintSheet>

          <PrintSheet className="break-before-page">
            <h2 className="mb-4 text-sm font-semibold print:hidden">{t.payslip.payslips}</h2>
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

async function Payslip({ item, period, printedAt }: { item: Item; period: string; printedAt: string }) {
  const { t, f } = await getI18n();
  const basis = workBasis(item, { t, f });
  return (
    <section aria-label={t.payslip.slipFor(item.workerName)} className="break-inside-avoid py-1">
      <div className="flex items-start justify-between gap-4 border-b border-foreground pb-2">
        <div>
          <div className="font-bold">{FACTORY_NAME}</div>
          <div className="text-xs text-muted-foreground">{t.payslip.slipLine(period)}</div>
        </div>
        <div className="text-right">
          <div className="font-semibold">{item.workerName}</div>
          <div className="text-xs text-muted-foreground">
            <span className="font-mono">{item.employeeCode}</span>, {item.wageType === "DAILY" ? t.payslip.dailyWage : t.payslip.pieceRate}
          </div>
        </div>
      </div>
      <div className="mt-2 grid gap-6 sm:grid-cols-[1fr_12rem]">
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          <dt>
            {item.wageType === "DAILY" ? t.payslip.basePay : t.payslip.piecePay}
            <span className="ml-1 text-xs text-muted-foreground">({basis.calc})</span>
          </dt>
          <dd className="text-right tabular-nums">{f.idr(basis.pay)}</dd>
          <dt>{t.common.bonus}</dt>
          <dd className="text-right tabular-nums">{f.idr(item.bonus)}</dd>
          <dt>{t.common.deduction}</dt>
          <dd className="text-right tabular-nums">− {f.idr(item.deduction)}</dd>
          <dt className="border-t border-foreground pt-1 font-semibold">{t.payslip.netPay}</dt>
          <dd className="border-t border-foreground pt-1 text-right font-bold tabular-nums">{f.idr(item.netAmount)}</dd>
        </dl>
        <div className="flex flex-col justify-end text-xs">
          <div className="h-10 border-b border-foreground" />
          <div className="mt-1 font-medium">{t.payslip.receivedByWorker}</div>
          <div className="text-muted-foreground">{t.print.printed(printedAt)}</div>
        </div>
      </div>
    </section>
  );
}
