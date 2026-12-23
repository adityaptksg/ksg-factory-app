"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/components/i18n-provider";

/** Same look as the Finance tabs, with the number of leave requests waiting for a decision. */
export function TimesheetTabs({ pendingLeave }: { pendingLeave: number }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const tabs = [
    { href: "/timesheet", label: t.timesheet.title, count: 0 },
    { href: "/timesheet/leave", label: t.timesheet.leaveRequests, count: pendingLeave },
  ];
  return (
    <nav aria-label={t.timesheet.sections} className="flex gap-1 border-b print:hidden">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px flex min-h-10 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            {tab.count > 0 && <Badge variant="warning">{t.timesheet.pendingCount(tab.count)}</Badge>}
          </Link>
        );
      })}
    </nav>
  );
}
