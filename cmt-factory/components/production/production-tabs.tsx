"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/production/output", label: "Daily Output" },
  { href: "/production/attendance", label: "Attendance" },
];

/** Same look as the Resources tabs; carries the selected date across tabs. */
export function ProductionTabs() {
  const pathname = usePathname();
  const date = useSearchParams().get("date");
  const query = date ? `?date=${encodeURIComponent(date)}` : "";
  return (
    <nav aria-label="Production sections" className="flex gap-1 border-b print:hidden">
      {TABS.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={`${tab.href}${query}`}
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
