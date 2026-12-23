"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

const TABS = [
  { href: "/resources/workers", label: "workers" },
  { href: "/resources/machines", label: "machines" },
  { href: "/resources/buyers", label: "buyers" },
] as const;

export function ResourceTabs() {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <nav aria-label={t.resources.sections} className="flex gap-1 border-b print:hidden">
      {TABS.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px min-h-10 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.resources[tab.label]}
          </Link>
        );
      })}
    </nav>
  );
}
