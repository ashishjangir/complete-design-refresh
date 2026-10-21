import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  value: string;
  delta?: string;
  trend?: "up" | "down" | "flat";
  icon: LucideIcon;
  tone?: "primary" | "accent" | "success" | "warning";
};

const toneBg: Record<NonNullable<Props["tone"]>, string> = {
  primary: "bg-primary/10 text-primary",
  accent: "bg-accent text-accent-foreground",
  success: "bg-success/15 text-success",
  warning: "bg-warning/20 text-warning-foreground",
};

export function StatCard({ label, value, delta, trend = "up", icon: Icon, tone = "primary" }: Props) {
  return (
    <div className="group relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-elegant)]">
      <div className="flex items-center justify-between">
        <div className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", toneBg[tone])}>
          <Icon className="h-5 w-5" />
        </div>
        {delta && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-semibold",
              trend === "up" && "bg-success/15 text-success",
              trend === "down" && "bg-destructive/15 text-destructive",
              trend === "flat" && "bg-muted text-muted-foreground",
            )}
          >
            {delta}
          </span>
        )}
      </div>
      <div className="mt-5 font-display text-3xl font-extrabold tracking-tight md:text-4xl">{value}</div>
      <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}
