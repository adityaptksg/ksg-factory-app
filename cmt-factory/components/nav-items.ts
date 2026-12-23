import type { Messages } from "@/lib/i18n";
import type { PermissionKey } from "@/lib/permissions";

export const NAV_ITEMS: {
  href: string; label: keyof Messages["shell"]["nav"]; icon: string; permission: PermissionKey;
}[] = [
  { href: "/dashboard",    label: "dashboard",   icon: "LayoutDashboard", permission: "dashboard.view" },
  { href: "/orders",       label: "orders",      icon: "ClipboardList",   permission: "orders.view" },
  { href: "/line-balance", label: "lineBalance", icon: "ChartNoAxesGantt", permission: "line_balance.view" },
  { href: "/production",   label: "production",  icon: "Factory",         permission: "production.view" },
  { href: "/resources",    label: "resources",   icon: "UsersRound",      permission: "resources.view" },
  { href: "/timesheet",    label: "timesheet",   icon: "CalendarClock",   permission: "timesheet.view" },
  { href: "/finance",      label: "finance",     icon: "Wallet",          permission: "finance.view" },
  { href: "/settings",     label: "settings",    icon: "Settings",        permission: "settings.view" },
];
