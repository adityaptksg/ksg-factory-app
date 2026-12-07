import type { PermissionKey } from "@/lib/permissions";

export const NAV_ITEMS: {
  href: string; label: string; icon: string; permission: PermissionKey;
}[] = [
  { href: "/dashboard",    label: "Dashboard",    icon: "LayoutDashboard", permission: "dashboard.view" },
  { href: "/orders",       label: "Orders",       icon: "ClipboardList",   permission: "orders.view" },
  { href: "/line-balance", label: "Line Balance", icon: "ChartNoAxesGantt", permission: "line_balance.view" },
  { href: "/production",   label: "Production",   icon: "Factory",         permission: "production.view" },
  { href: "/resources",    label: "Resources",    icon: "UsersRound",      permission: "resources.view" },
  { href: "/finance",      label: "Finance",      icon: "Wallet",          permission: "finance.view" },
  { href: "/settings",     label: "Settings",     icon: "Settings",        permission: "settings.view" },
];
