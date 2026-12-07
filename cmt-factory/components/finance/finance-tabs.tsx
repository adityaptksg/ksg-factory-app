"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/finance/expenses", label: "Expenses" },
  { href: "/finance/payroll", label: "Payroll" },
  { href: "/finance/billing", label: "Billing" },
  { href: "/finance/profit", label: "Profit Summary" },
];

/** Same look as the Resources/Production tabs; carries ?start=&end= across tabs. */
export function FinanceTabs() {
  const pathname = usePathname();
  const params = useSearchParams();
  const qs = new URLSearchParams();
  for (const k of ["start", "end"]) {
    const v = params.get(k);
    if (v) qs.set(k, v);
  }
  const query = qs.size ? `?${qs}` : "";
  return (
    <nav aria-label="Finance sections" className="flex gap-1 border-b print:hidden">
      {TABS.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href === "/finance/billing" ? tab.href : `${tab.href}${query}`}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px min-h-10 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
