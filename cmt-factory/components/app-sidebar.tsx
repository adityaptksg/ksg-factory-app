"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, ClipboardList, BarChart3, Factory, Boxes, Wallet, Settings, LogOut,
  type LucideIcon,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { PermissionKey } from "@/lib/permissions";
import { NAV_ITEMS } from "@/components/nav-items";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard, ClipboardList, BarChart3, Factory, Boxes, Wallet, Settings,
};

export function AppSidebar({
  allowed,
  user,
}: {
  allowed: PermissionKey[];
  user: { name: string; email: string; role: string };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const items = NAV_ITEMS.filter((i) => allowed.includes(i.permission));

  async function signOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r bg-muted/30">
      <div className="px-4 py-5 text-lg font-semibold">CMT Factory</div>
      <nav className="flex-1 space-y-1 px-2" aria-label="Main navigation">
        {items.map((item) => {
          const Icon = ICONS[item.icon];
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {Icon && <Icon className="size-4" />}
              {item.label}
            </Link>
          );
        })}
      </nav>
      <Separator />
      <div className="space-y-2 p-4">
        <div className="text-sm font-medium leading-tight">{user.name}</div>
        <div className="truncate text-xs text-muted-foreground">{user.email}</div>
        <Badge variant="secondary">{user.role}</Badge>
        <Button variant="outline" className="w-full" onClick={signOut}>
          <LogOut />
          Sign out
        </Button>
      </div>
    </aside>
  );
}
