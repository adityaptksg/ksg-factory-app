import Link from "next/link";
import { Printer } from "lucide-react";
import { requireOwner } from "@/lib/guards";
import { findPayrollPeriod, listPayrollPeriods } from "@/lib/data/finance";
import { resolveRange } from "@/lib/finance-labels";
import { toDateInput } from "@/lib/orders-labels";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PAYROLL_STATUS_TONES } from "@/lib/status-tones";
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { DateRangeFilter } from "@/components/finance/date-range-filter";
import {
  FinalizePayrollButton, GeneratePayrollButton, PayrollRow,
} from "@/components/finance/payroll-controls";
import { getI18n } from "@/lib/i18n/server";

export default async function PayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; end?: string | string[] }>;
}) {
  const { t, f } = await getI18n();
  await requireOwner();
  const { start, end } = resolveRange(await searchParams, toDateInput(new Date()));
  const [current, recent] = await Promise.all([findPayrollPeriod(start, end), listPayrollPeriods()]);
  const status = current?.period.status;

  return (
    <section aria-labelledby="payroll-heading" className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DateRangeFilter start={start} end={end} />
        <div className="flex flex-wrap items-center gap-2">
          {current && (
            <Link
              href={`/finance/payroll/print?start=${start}&end=${end}`}
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              <Printer aria-hidden />
              {t.finance.printPayroll}
            </Link>
          )}
          {(!current || status === "DRAFT") && (
            <GeneratePayrollButton start={start} end={end} recalculate={status === "DRAFT"} />
          )}
        </div>
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 id="payroll-heading" className="text-sm font-normal text-muted-foreground">
            {t.finance.payrollFor(t.common.period(f.businessDate(start), f.businessDate(end)))}
          </h2>
          {status && (
            <Badge variant={PAYROLL_STATUS_TONES[status]}>{t.enums.payrollStatus[status]}</Badge>
          )}
        </div>

        {!current ? (
          <div className="rounded-lg bg-card ring-1 ring-border">
            <EmptyState
              title={t.finance.noPayroll}
              hint={t.finance.noPayrollHint}
            />
          </div>
        ) : (
          <>
            <Table className="xl:[&_td]:px-2 xl:[&_th]:px-2">
              <TableHeader>
                <TableRow>
                  <TableHead>{t.common.worker}</TableHead>
                  <TableHead>{t.finance.daysPieces}</TableHead>
                  <TableHead className="text-right">{t.finance.basePiece}</TableHead>
                  <TableHead className="text-right">{t.common.bonus}</TableHead>
                  <TableHead className="text-right">{t.common.deduction}</TableHead>
                  <TableHead className="text-right">{t.finance.netPay}</TableHead>
                  <TableHead>{t.common.status}</TableHead>
                  <TableHead className="text-right">{t.common.actions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {current.items.map((item) => (
                  <PayrollRow key={`${item.id}-${item.bonus}-${item.deduction}`} item={item} status={current.period.status} />
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={5} className="text-right font-medium">{t.finance.totalNetPay}</TableCell>
                  <TableCell className="text-right text-lg font-semibold tabular-nums">
                    {f.idr(current.period.totalAmount)}
                  </TableCell>
                  <TableCell colSpan={2} />
                </TableRow>
              </TableFooter>
            </Table>
            <div className="mt-4 flex items-center justify-between gap-4">
              <p className="text-xs text-muted-foreground">
                {t.finance.payrollRule}
                {status === "DRAFT" && ` ${t.finance.autosave}`}
              </p>
              {status === "DRAFT" && <FinalizePayrollButton periodId={current.period.id} />}
            </div>
          </>
        )}
      </div>

      {recent.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-medium">{t.finance.recentPeriods}</h2>
          <ul className="grid gap-1 text-sm">
            {recent.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <Link
                  className="underline-offset-4 hover:underline"
                  href={`/finance/payroll?start=${p.periodStart}&end=${p.periodEnd}`}
                >
                  {t.common.period(f.businessDate(p.periodStart), f.businessDate(p.periodEnd))}
                </Link>
                <Badge variant={PAYROLL_STATUS_TONES[p.status]}>{t.enums.payrollStatus[p.status]}</Badge>
                <span className="tabular-nums text-muted-foreground">{f.idr(p.totalAmount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
