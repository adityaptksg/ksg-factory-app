import { requireOwner } from "@/lib/guards";
import { listExpenses } from "@/lib/data/finance";
import { resolveRange, type ExpenseCategory } from "@/lib/finance-labels";
import { toDateInput } from "@/lib/orders-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { DateRangeFilter } from "@/components/finance/date-range-filter";
import { AddExpenseButton, ExpenseRowActions } from "@/components/finance/expense-form-dialog";
import { getI18n } from "@/lib/i18n/server";

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; end?: string | string[] }>;
}) {
  const { t, f } = await getI18n();
  await requireOwner();
  const today = toDateInput(new Date());
  const { start, end } = resolveRange(await searchParams, today);
  const rows = await listExpenses(start, end);
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  const defaultDate = today >= start && today <= end ? today : start;

  return (
    <section aria-labelledby="expenses-heading" className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DateRangeFilter start={start} end={end} />
        <AddExpenseButton defaultDate={defaultDate} />
      </div>
      <h2 id="expenses-heading" className="text-sm font-normal text-muted-foreground">
        {t.finance.expensesFor(t.common.period(f.businessDate(start), f.businessDate(end)))}
      </h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t.common.date}</TableHead>
            <TableHead>{t.finance.category}</TableHead>
            <TableHead>{t.common.description}</TableHead>
            <TableHead>{t.finance.paymentMethod}</TableHead>
            <TableHead className="text-right">{t.common.amount}</TableHead>
            <TableHead className="w-12"><span className="sr-only">{t.common.actions}</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty colSpan={6} title={t.finance.noExpenses} hint={t.finance.noExpensesHint} />
          )}
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="whitespace-nowrap">{f.businessDate(r.expenseDate)}</TableCell>
              <TableCell><Badge variant="outline">{t.enums.expenseCategory[r.category as ExpenseCategory] ?? r.category}</Badge></TableCell>
              <TableCell className="font-medium">{r.description}</TableCell>
              <TableCell>{r.paymentMethod || "—"}</TableCell>
              <TableCell className="text-right tabular-nums">{f.idr(r.amount)}</TableCell>
              <TableCell><ExpenseRowActions expense={r} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={4} className="text-right font-medium">
              {t.finance.expenseTotal(rows.length)}
            </TableCell>
            <TableCell className="text-right text-lg font-semibold tabular-nums">{f.idr(total)}</TableCell>
            <TableCell />
          </TableRow>
        </TableFooter>
      </Table>
    </section>
  );
}
