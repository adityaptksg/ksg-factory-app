"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, ClipboardList, ChartNoAxesGantt, Factory, UsersRound, Wallet, Settings, LogOut, CalendarClock,
  type LucideIcon,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { PermissionKey } from "@/lib/permissions";
import { NAV_ITEMS } from "@/components/nav-items";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard, ClipboardList, ChartNoAxesGantt, Factory, UsersRound, Wallet, Settings, CalendarClock,
};

export type SidebarUser = { name: string; email: string; role: string };

/** Factory mark + name. Shared by the desktop sidebar and the tablet/phone drawer. */
export function BrandMark() {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-md bg-thread font-mono text-[0.7rem] font-semibold tracking-tight text-sidebar"
      >
        KSG
      </span>
      <div className="leading-tight">
        <div className="text-[0.95rem] font-semibold text-white">PT KSG</div>
        <div className="text-xs text-sidebar-foreground/70">{t.common.brand}</div>
      </div>
    </div>
  );
}

/**
 * Navigation list, filtered by the caller's permissions. Scrolls on its own when the screen
 * is too short (phones in landscape). `touch` gives taller rows for fingers in the drawer.
 */
export function SidebarNav({
  allowed, onNavigate, touch = false,
}: { allowed: PermissionKey[]; onNavigate?: () => void; touch?: boolean }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((i) => allowed.includes(i.permission));
  return (
    <nav className="grid min-h-0 content-start gap-0.5 overflow-y-auto px-3" aria-label={t.shell.mainNavigation}>
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-md px-3 text-sm font-medium outline-none transition-colors",
              touch ? "min-h-12 text-[0.95rem]" : "min-h-10",
              "focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground before:absolute before:inset-y-2 before:-left-3 before:w-1 before:rounded-r before:bg-thread"
                : "text-sidebar-foreground/85 hover:bg-white/8 hover:text-white",
            )}
          >
            {Icon && <Icon className={cn("size-[1.1rem]", active ? "text-thread" : "text-sidebar-foreground/70")} aria-hidden />}
            {t.shell.nav[item.label]}
          </Link>
        );
      })}
    </nav>
  );
}

export function SidebarFooter({ user }: { user: SidebarUser }) {
  const { t } = useI18n();
  const router = useRouter();
  async function signOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }
  return (
    <div className="mt-auto border-t border-sidebar-border px-5 py-4">
      <div className="truncate text-sm font-medium text-white">{user.name}</div>
      <div className="truncate text-xs text-sidebar-foreground/70">{user.email}</div>
      <button
        type="button"
        onClick={signOut}
        className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-md border border-sidebar-border text-sm font-medium text-sidebar-foreground outline-none transition-colors hover:bg-white/8 hover:text-white focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      >
        <LogOut className="size-4" aria-hidden />
        {t.shell.signOut}
      </button>
    </div>
  );
}

/** Fixed sidebar for laptops and desktops (xl and up); tablets use the header drawer. Never printed. */
export function AppSidebar({ allowed, user }: { allowed: PermissionKey[]; user: SidebarUser }) {
  return (
    <aside className="seam-edge sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground xl:flex print:hidden">
      <BrandMark />
      <SidebarNav allowed={allowed} />
      <SidebarFooter user={user} />
    </aside>
  );
}
