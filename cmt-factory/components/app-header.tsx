"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, HandCoins, Menu, PenLine, X, type LucideIcon } from "lucide-react";
import type { PermissionKey } from "@/lib/permissions";
import { NAV_ITEMS } from "@/components/nav-items";
import { BrandMark, SidebarFooter, SidebarNav, type SidebarUser } from "@/components/app-sidebar";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** Pages below a section get their own title and a link back to the section. */
const SUB_PAGES: { match: RegExp; title: string; parent: string }[] = [
  { match: /^\/orders\/[^/]+\/print$/, title: "Print work order", parent: "/orders" },
  { match: /^\/finance\/billing\/[^/]+\/invoice$/, title: "Print invoice", parent: "/finance/billing" },
  { match: /^\/finance\/payroll\/print$/, title: "Print payroll", parent: "/finance/payroll" },
];

type QuickAction = { href: string; label: string; icon: LucideIcon; permission: PermissionKey };

const QUICK_ACTIONS: Record<string, QuickAction[]> = {
  "/dashboard": [
    { href: "/production/output", label: "Log output", icon: PenLine, permission: "production.write" },
    { href: "/production/attendance", label: "Mark attendance", icon: ClipboardCheck, permission: "production.write" },
    { href: "/finance/billing", label: "Record payment", icon: HandCoins, permission: "finance.write" },
  ],
};

const ROLE_BADGE: Record<string, { label: string; className: string }> = {
  OWNER: { label: "Owner", className: "bg-thread text-sidebar ring-amber-600/30" },
  ADMIN: { label: "Admin", className: "bg-violet-50 text-violet-800 ring-violet-600/25" },
  SUPERVISOR: { label: "Supervisor", className: "bg-sky-50 text-sky-800 ring-sky-600/25" },
};

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
}

export function AppHeader({ allowed, user }: { allowed: PermissionKey[]; user: SidebarUser }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const section = NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  const sub = SUB_PAGES.find((p) => p.match.test(pathname));
  const title = sub?.title ?? section?.label ?? "CMT Factory";
  const actions = (QUICK_ACTIONS[pathname] ?? []).filter((a) => allowed.includes(a.permission));
  const role = ROLE_BADGE[user.role] ?? { label: user.role || "User", className: "bg-muted text-foreground ring-border" };

  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur supports-backdrop-filter:bg-card/85 print:hidden">
      <div className="flex min-h-16 items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open navigation"
          className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "-ml-1 xl:hidden")}
        >
          <Menu />
        </button>

        <div className="min-w-0 flex-1">
          {sub && section && (
            <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
              <Link href={sub.parent} className="underline-offset-4 hover:text-foreground hover:underline">
                {section.label}
              </Link>
            </nav>
          )}
          <h1 className="truncate text-lg font-semibold leading-tight sm:text-xl">{title}</h1>
        </div>

        {actions.length > 0 && (
          <div className="flex items-center gap-2">
            {actions.map((a) => (
              <Link
                key={a.href}
                href={a.href}
                title={a.label}
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "max-md:w-9 max-md:px-0")}
              >
                <a.icon aria-hidden />
                <span className="max-md:sr-only">{a.label}</span>
              </Link>
            ))}
          </div>
        )}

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
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex items-center justify-between pr-3">
            <BrandMark />
            <SheetClose
              aria-label="Close navigation"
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
