import { requireOwner } from "@/lib/guards";
import { listExpenses } from "@/lib/data/finance";
import { resolveRange } from "@/lib/finance-labels";
import { toDateInput } from "@/lib/orders-labels";
import { formatBusinessDate } from "@/lib/production-labels";
import { formatIDR } from "@/lib/resources-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { DateRangeFilter } from "@/components/finance/date-range-filter";
import { AddExpenseButton, ExpenseRowActions } from "@/components/finance/expense-form-dialog";

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; end?: string | string[] }>;
}) {
  await requireOwner();
  const today = toDateInput(new Date());
  const { start, end } = resolveRange(await searchParams, today);
  const rows = await listExpenses(start, end);
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  const defaultDate = today >= start && today <= end ? today : start;

  return (
    <section aria-labelledby="expenses-heading" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DateRangeFilter start={start} end={end} />
        <AddExpenseButton defaultDate={defaultDate} />
      </div>
      <h2 id="expenses-heading" className="text-sm font-normal text-muted-foreground">
        Expenses from {formatBusinessDate(start)} to {formatBusinessDate(end)}
      </h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Payment Method</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                No expenses in this date range.
              </TableCell>
            </TableRow>
          )}
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="whitespace-nowrap">{formatBusinessDate(r.expenseDate)}</TableCell>
              <TableCell><Badge variant="outline">{r.category}</Badge></TableCell>
              <TableCell className="font-medium">{r.description}</TableCell>
              <TableCell>{r.paymentMethod || "—"}</TableCell>
              <TableCell className="text-right tabular-nums">{formatIDR(r.amount)}</TableCell>
              <TableCell><ExpenseRowActions expense={r} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={4} className="text-right font-medium">
              Total ({rows.length} {rows.length === 1 ? "expense" : "expenses"})
            </TableCell>
            <TableCell className="text-right text-lg font-semibold tabular-nums">{formatIDR(total)}</TableCell>
            <TableCell />
          </TableRow>
        </TableFooter>
      </Table>
    </section>
  );
}
