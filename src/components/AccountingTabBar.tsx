import { Link, useLocation } from "@tanstack/react-router";
import { ListTree, Receipt, BookOpen, Scale, TrendingUp, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Heads", to: "/admin/accounting/account-heads", icon: ListTree },
  { label: "Vouchers", to: "/admin/accounting/vouchers", icon: Receipt },
  { label: "Ledger", to: "/admin/accounting/ledger", icon: BookOpen },
  { label: "Trial Bal.", to: "/admin/accounting/trial-balance", icon: Scale },
  { label: "P & L", to: "/admin/accounting/pnl", icon: TrendingUp },
  { label: "Bal. Sheet", to: "/admin/accounting/balance-sheet", icon: Layers },
] as const;

export function AccountingTabBar() {
  const location = useLocation();
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1 shadow-[var(--shadow-soft)] [scrollbar-width:none] lg:hidden">
      {TABS.map(({ label, to, icon: Icon }) => {
        const active = location.pathname === to;
        return (
          <Link
            key={to}
            to={to}
            className={cn(
              "flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-[var(--shadow-soft)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{label}</span>
          </Link>
        );
      })}
    </div>
  );
}
