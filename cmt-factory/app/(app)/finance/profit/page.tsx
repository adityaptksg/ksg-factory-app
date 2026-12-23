import { requireOwner } from "@/lib/guards";
import { getProfitSummary } from "@/lib/data/finance";
import { resolveRange } from "@/lib/finance-labels";
import { toDateInput } from "@/lib/orders-labels";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DateRangeFilter } from "@/components/finance/date-range-filter";
import { cn } from "@/lib/utils";
import { getI18n } from "@/lib/i18n/server";

export default async function ProfitPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; end?: string | string[] }>;
}) {
  const { t, f } = await getI18n();
  await requireOwner();
  const { start, end } = resolveRange(await searchParams, toDateInput(new Date()));
  const s = await getProfitSummary(start, end);

  const cards = [
    { title: t.finance.revenue, value: s.revenue, note: t.finance.revenueNote },
    { title: t.finance.totalPayroll, value: s.payroll, note: t.finance.totalPayrollNote },
    { title: t.finance.totalOps, value: s.opsExpenses, note: t.finance.totalOpsNote },
  ];

  return (
    <section aria-labelledby="profit-heading" className="grid gap-6">
      <DateRangeFilter start={start} end={end} />
      <h2 id="profit-heading" className="text-sm font-normal text-muted-foreground">
        {t.finance.profitFor(t.common.period(f.businessDate(start), f.businessDate(end)))}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.title}>
            <CardHeader>
              <CardDescription>{c.title}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{f.idr(c.value)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">{c.note}</CardContent>
          </Card>
        ))}
        <Card className="ring-2 ring-primary/20">
          <CardHeader>
            <CardDescription>{t.finance.netProfit}</CardDescription>
            <CardTitle className={cn("text-2xl tabular-nums", s.netProfit < 0 && "text-red-600")}>
              {f.idr(s.netProfit)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">{t.finance.netProfitNote}</CardContent>
        </Card>
      </div>
    </section>
  );
}
