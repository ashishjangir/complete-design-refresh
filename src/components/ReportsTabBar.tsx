import { Link, useLocation } from "@tanstack/react-router";
import { TrendingUp, AlertCircle, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Deliveries", to: "/admin/reports/deliveries", icon: TrendingUp },
  { label: "Outstanding", to: "/admin/reports/outstanding", icon: AlertCircle },
  { label: "Ledger", to: "/admin/reports/ledger", icon: BookOpen },
] as const;

export function ReportsTabBar() {
  const location = useLocation();

  return (
    <div className="mb-4 flex gap-1 rounded-2xl border border-border bg-card p-1 shadow-[var(--shadow-soft)] lg:hidden">
      {TABS.map(({ label, to, icon: Icon }) => {
        const active = location.pathname === to;
        return (
          <Link
            key={to}
            to={to}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-[var(--shadow-soft)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </div>
  );
}
