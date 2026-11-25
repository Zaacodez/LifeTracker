import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  Repeat,
  Settings,
  Sparkles,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItemKey =
  | "dashboard"
  | "tasks"
  | "calendar"
  | "finance"
  | "habits"
  | "goals"
  | "reports"
  | "assistant"
  | "settings";

export type NavItem = {
  key: NavItemKey;
  label: string;
  href: string;
  icon: LucideIcon;
  shortcut?: string;
};

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { key: "dashboard", label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, shortcut: "G D" },
  { key: "tasks", label: "Tasks", href: "/tasks", icon: CheckSquare, shortcut: "G T" },
  { key: "calendar", label: "Calendar", href: "/calendar", icon: CalendarDays, shortcut: "G C" },
  { key: "finance", label: "Finance", href: "/finance", icon: Wallet, shortcut: "G F" },
  { key: "habits", label: "Habits", href: "/habits", icon: Repeat, shortcut: "G H" },
  { key: "goals", label: "Goals", href: "/goals", icon: Target, shortcut: "G G" },
  { key: "reports", label: "Reports", href: "/reports", icon: BarChart3, shortcut: "G R" },
];

export const SECONDARY_NAV_ITEMS: NavItem[] = [
  { key: "assistant", label: "AI Assistant", href: "/assistant", icon: Sparkles },
  { key: "settings", label: "Settings", href: "/settings", icon: Settings },
];

export const ALL_NAV_ITEMS: NavItem[] = [...PRIMARY_NAV_ITEMS, ...SECONDARY_NAV_ITEMS];

export function resolvePageTitle(pathname: string): {
  title: string;
  moduleKey: NavItemKey;
  matched: boolean;
} {
  const match = ALL_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  if (match) return { title: match.label, moduleKey: match.key, matched: true };
  return { title: "LifeTracker", moduleKey: "dashboard", matched: false };
}
