import { requireOwner } from "@/lib/guards";
import { getProfitSummary } from "@/lib/data/finance";
import { resolveRange } from "@/lib/finance-labels";
import { toDateInput } from "@/lib/orders-labels";
import { formatBusinessDate } from "@/lib/production-labels";
import { formatIDR } from "@/lib/resources-labels";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DateRangeFilter } from "@/components/finance/date-range-filter";
import { cn } from "@/lib/utils";

export default async function ProfitPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; end?: string | string[] }>;
}) {
  await requireOwner();
  const { start, end } = resolveRange(await searchParams, toDateInput(new Date()));
  const s = await getProfitSummary(start, end);

  const cards = [
    { title: "Total Revenue", value: s.revenue, note: "Payments received on invoices issued in this range" },
    { title: "Total Payroll", value: s.payroll, note: "Net pay of finalized or paid periods ending in this range" },
    { title: "Total Ops Expenses", value: s.opsExpenses, note: "Expense ledger entries dated in this range" },
  ];

  return (
    <section aria-labelledby="profit-heading" className="grid gap-6">
      <DateRangeFilter start={start} end={end} />
      <h2 id="profit-heading" className="text-sm font-normal text-muted-foreground">
        Profit summary for {formatBusinessDate(start)} to {formatBusinessDate(end)}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.title}>
            <CardHeader>
              <CardDescription>{c.title}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{formatIDR(c.value)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">{c.note}</CardContent>
          </Card>
        ))}
        <Card className="ring-2 ring-primary/20">
          <CardHeader>
            <CardDescription>Net Profit</CardDescription>
            <CardTitle className={cn("text-2xl tabular-nums", s.netProfit < 0 && "text-red-600")}>
              {formatIDR(s.netProfit)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Revenue − Payroll − Ops Expenses</CardContent>
        </Card>
      </div>
    </section>
  );
}
