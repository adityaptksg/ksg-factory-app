import Link from "next/link";
import { requireOwner } from "@/lib/guards";
import { findPayrollPeriod, listPayrollPeriods } from "@/lib/data/finance";
import { PAYROLL_STATUS_LABELS, resolveRange } from "@/lib/finance-labels";
import { toDateInput } from "@/lib/orders-labels";
import { formatBusinessDate } from "@/lib/production-labels";
import { formatIDR } from "@/lib/resources-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { DateRangeFilter } from "@/components/finance/date-range-filter";
import {
  FinalizePayrollButton, GeneratePayrollButton, PayrollRow,
} from "@/components/finance/payroll-controls";

export default async function PayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; end?: string | string[] }>;
}) {
  await requireOwner();
  const { start, end } = resolveRange(await searchParams, toDateInput(new Date()));
  const [current, recent] = await Promise.all([findPayrollPeriod(start, end), listPayrollPeriods()]);
  const status = current?.period.status;

  return (
    <section aria-labelledby="payroll-heading" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DateRangeFilter start={start} end={end} />
        {(!current || status === "DRAFT") && (
          <GeneratePayrollButton start={start} end={end} recalculate={status === "DRAFT"} />
        )}
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 id="payroll-heading" className="text-sm font-normal text-muted-foreground">
            Payroll for {formatBusinessDate(start)} to {formatBusinessDate(end)}
          </h2>
          {status && (
            <Badge variant={status === "DRAFT" ? "outline" : "secondary"}>{PAYROLL_STATUS_LABELS[status]}</Badge>
          )}
        </div>

        {!current ? (
          <p className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            No payroll period for these dates yet. Choose the dates and select Generate Payroll.
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Worker</TableHead>
                  <TableHead>Days Worked / Pieces</TableHead>
                  <TableHead className="text-right">Base / Piece Pay</TableHead>
                  <TableHead className="text-right">Bonus</TableHead>
                  <TableHead className="text-right">Deduction</TableHead>
                  <TableHead className="text-right">Net Pay</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {current.items.map((item) => (
                  <PayrollRow key={`${item.id}-${item.bonus}-${item.deduction}`} item={item} status={current.period.status} />
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={5} className="text-right font-medium">Total net pay</TableCell>
                  <TableCell className="text-right text-lg font-semibold tabular-nums">
                    {formatIDR(current.period.totalAmount)}
                  </TableCell>
                  <TableCell colSpan={2} />
                </TableRow>
              </TableFooter>
            </Table>
            <div className="mt-4 flex items-center justify-between gap-4">
              <p className="text-xs text-muted-foreground">
                Daily workers: Present or Late = 1 day, Half-Day = 0.5 day. Piece-rate workers: pieces stitched × rate.
                {status === "DRAFT" && " Bonus and deduction save when you leave the field."}
              </p>
              {status === "DRAFT" && <FinalizePayrollButton periodId={current.period.id} />}
            </div>
          </>
        )}
      </div>

      {recent.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-medium">Recent payroll periods</h2>
          <ul className="grid gap-1 text-sm">
            {recent.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <Link
                  className="underline-offset-4 hover:underline"
                  href={`/finance/payroll?start=${p.periodStart}&end=${p.periodEnd}`}
                >
                  {formatBusinessDate(p.periodStart)} to {formatBusinessDate(p.periodEnd)}
                </Link>
                <Badge variant="outline">{PAYROLL_STATUS_LABELS[p.status]}</Badge>
                <span className="tabular-nums text-muted-foreground">{formatIDR(p.totalAmount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
