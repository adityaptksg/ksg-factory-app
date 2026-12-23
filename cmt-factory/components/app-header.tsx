"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, HandCoins, Menu, PenLine, X, type LucideIcon } from "lucide-react";
import type { Messages } from "@/lib/i18n";
import type { PermissionKey, Role } from "@/lib/permissions";
import { NAV_ITEMS } from "@/components/nav-items";
import { BrandMark, SidebarFooter, SidebarNav, type SidebarUser } from "@/components/app-sidebar";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { LocaleSwitch } from "@/components/locale-switch";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

type ShellText = "printWorkOrder" | "printInvoice" | "printPayroll" | "logOutput" | "markAttendance" | "recordPayment";

/** Pages below a section get their own title and a link back to the section. */
const SUB_PAGES: { match: RegExp; title: ShellText; parent: string }[] = [
  { match: /^\/orders\/[^/]+\/print$/, title: "printWorkOrder", parent: "/orders" },
  { match: /^\/finance\/billing\/[^/]+\/invoice$/, title: "printInvoice", parent: "/finance/billing" },
  { match: /^\/finance\/payroll\/print$/, title: "printPayroll", parent: "/finance/payroll" },
];

type QuickAction = { href: string; label: ShellText; icon: LucideIcon; permission: PermissionKey };

const QUICK_ACTIONS: Record<string, QuickAction[]> = {
  "/dashboard": [
    { href: "/production/output", label: "logOutput", icon: PenLine, permission: "production.write" },
    { href: "/production/attendance", label: "markAttendance", icon: ClipboardCheck, permission: "production.write" },
    { href: "/finance/billing", label: "recordPayment", icon: HandCoins, permission: "finance.write" },
  ],
};

const ROLE_BADGE: Record<Role, string> = {
  OWNER: "bg-thread text-sidebar ring-amber-600/30",
  ADMIN: "bg-violet-50 text-violet-800 ring-violet-600/25",
  EMPLOYEE: "bg-muted text-foreground ring-border",
  SUPERVISOR: "bg-sky-50 text-sky-800 ring-sky-600/25",
};

const roleBadge = (role: string, t: Messages) =>
  role in ROLE_BADGE
    ? { label: t.enums.role[role as Role], className: ROLE_BADGE[role as Role] }
    : { label: role || t.shell.user, className: ROLE_BADGE.EMPLOYEE };

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
}

export function AppHeader({ allowed, user }: { allowed: PermissionKey[]; user: SidebarUser }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const section = NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  const sub = SUB_PAGES.find((p) => p.match.test(pathname));
  const title = sub ? t.shell[sub.title] : section ? t.shell.nav[section.label] : t.common.brand;
  const actions = (QUICK_ACTIONS[pathname] ?? []).filter((a) => allowed.includes(a.permission));
  const role = roleBadge(user.role, t);

  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur supports-backdrop-filter:bg-card/85 print:hidden">
      {/* Phones: quick actions move to a second row, so the title and the language switch fit. */}
      <div className="flex min-h-16 flex-wrap items-center gap-3 px-4 max-sm:py-3 sm:flex-nowrap sm:px-6">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label={t.shell.openNavigation}
          className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "-ml-1 xl:hidden")}
        >
          <Menu />
        </button>

        <div className="min-w-0 flex-1">
          {sub && section && (
            <nav aria-label={t.shell.breadcrumb} className="text-xs text-muted-foreground">
              <Link href={sub.parent} className="underline-offset-4 hover:text-foreground hover:underline">
                {t.shell.nav[section.label]}
              </Link>
            </nav>
          )}
          <h1 className="truncate text-lg font-semibold leading-tight sm:text-xl">{title}</h1>
        </div>

        {actions.length > 0 && (
          <div className="flex items-center gap-2 max-sm:order-last max-sm:basis-full">
            {actions.map((a) => (
              <Link
                key={a.href}
                href={a.href}
                title={t.shell[a.label]}
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "max-sm:min-w-0 max-sm:flex-1 max-sm:px-1.5 max-sm:text-xs sm:max-md:w-9 sm:max-md:px-0")}
              >
                <a.icon className="max-sm:hidden" aria-hidden />
                <span className="truncate sm:max-md:sr-only">{t.shell[a.label]}</span>
              </Link>
            ))}
          </div>
        )}

        <LocaleSwitch />

        <div className="flex items-center gap-3 border-l pl-3 sm:pl-4">
          <div className="hidden text-right leading-tight sm:block">
            <div className="max-w-40 truncate text-sm font-medium">{user.name}</div>
            <span
              className={cn(
                "mt-0.5 inline-flex rounded-full px-2 py-px text-[0.7rem] font-semibold ring-1 ring-inset",
                role.className,
              )}
            >
              {role.label}
            </span>
          </div>
          <span
            aria-label={`${user.name}, ${role.label}`}
            role="img"
            className="grid size-9 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
          >
            {initials(user.name)}
          </span>
        </div>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className="seam-edge w-72 gap-0 border-none bg-sidebar p-0 text-sidebar-foreground"
          showCloseButton={false}
        >
          <SheetTitle className="sr-only">{t.shell.navigation}</SheetTitle>
          <div className="flex items-center justify-between pr-3">
            <BrandMark />
            <SheetClose
              aria-label={t.shell.closeNavigation}
              className="grid size-10 place-items-center rounded-md text-sidebar-foreground/80 outline-none transition-colors hover:bg-white/8 hover:text-white focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <X className="size-5" aria-hidden />
            </SheetClose>
          </div>
          <SidebarNav allowed={allowed} onNavigate={() => setMenuOpen(false)} touch />
          <SidebarFooter user={user} />
        </SheetContent>
      </Sheet>
    </header>
  );
}
