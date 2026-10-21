import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  IndianRupee,
  Loader2,
  RefreshCw,
  ShoppingBag,
  Zap,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { adminSalesOrdersApi } from "@/lib/api-admin-sales-orders";

import { todayIndiaISO } from "@/lib/utils";

function fmtMoney(n: number) {
  return `₹${Number(n ?? 0).toLocaleString("en-IN")}`;
}

/**
 * Today's sales summary — combines Ad-hoc orders and Walk-in sales for
 * the current IST day. Shows totals, paid vs due, and a per-delivery-boy
 * breakdown so admins can see at a glance who collected what.
 *
 * Walk-ins don't have an assigned delivery boy, so they're rolled up under
 * a single "Walk-in counter" row.
 */
export function TodaySalesWidget() {
  const today = todayIndiaISO();

  const q = useQuery({
    queryKey: ["admin", "sales", "today", today],
    queryFn: () =>
      adminSalesOrdersApi.list({
        from: today,
        to: today,
        page: 1,
        page_size: 200,
      }),
    staleTime: 60_000,
  });

  const orders = q.data?.items ?? [];

  const summary = useMemo(() => {
    let adhocCount = 0;
    let walkInCount = 0;
    let totalRevenue = 0;
    let totalPaid = 0;
    let cancelledRevenue = 0;
    let cancelledCount = 0;
    let pendingCount = 0;
    let deliveredCount = 0;

    type BoyRow = {
      key: string;
      name: string;
      orders: number;
      revenue: number;
      paid: number;
    };
    const boyMap = new Map<string, BoyRow>();

    for (const o of orders) {
      const status = (o.status || "").toLowerCase();
      const cancelled =
        status === "cancelled" || status === "canceled";
      const total = Number(o.total_amount ?? 0);
      const paid = Number(o.paid_amount ?? 0);
      const isWalkIn = o.order_type === "WalkIn";

      if (cancelled) {
        cancelledCount++;
        cancelledRevenue += total;
        continue; // Don't roll cancelled into revenue.
      }
      if (status === "pending") pendingCount++;
      if (status === "delivered" || status === "completed") deliveredCount++;

      if (isWalkIn) walkInCount++;
      else adhocCount++;
      totalRevenue += total;
      totalPaid += paid;

      const key = isWalkIn
        ? "walkin"
        : o.delivery_boy_id != null
          ? `boy:${o.delivery_boy_id}`
          : "unassigned";
      const name = isWalkIn
        ? "Walk-in counter"
        : (o.delivery_boy ?? "Unassigned");
      const row = boyMap.get(key) ?? {
        key,
        name,
        orders: 0,
        revenue: 0,
        paid: 0,
      };
      row.orders += 1;
      row.revenue += total;
      row.paid += paid;
      boyMap.set(key, row);
    }

    const totalDue = Math.max(0, totalRevenue - totalPaid);
    const boys = Array.from(boyMap.values()).sort(
      (a, b) => b.revenue - a.revenue,
    );
    return {
      adhocCount,
      walkInCount,
      totalRevenue,
      totalPaid,
      totalDue,
      cancelledCount,
      cancelledRevenue,
      pendingCount,
      deliveredCount,
      boys,
    };
  }, [orders]);

  const hasAny = orders.length > 0;

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Today's sales</h3>
          <p className="text-xs text-muted-foreground">
            Ad-hoc orders + walk-in counter combined ·{" "}
            {new Date(today).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => q.refetch()}
            disabled={q.isFetching}
            aria-label="Refresh today's sales"
          >
            {q.isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link
              to="/sales"
              search={{} as never}
            >
              View sales
            </Link>
          </Button>
        </div>
      </div>

      {q.isLoading ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      ) : !hasAny ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
          <ShoppingBag className="h-8 w-8 opacity-40" />
          No sales recorded today yet.
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline">
              <Link to="/sales/walk-in">
                <Zap className="mr-1 h-4 w-4" /> Walk-in
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/sales/new">Ad-hoc order</Link>
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <SummaryTile
              label="Revenue"
              value={fmtMoney(summary.totalRevenue)}
              hint={`${summary.adhocCount + summary.walkInCount} order${
                summary.adhocCount + summary.walkInCount === 1 ? "" : "s"
              }`}
              tone="primary"
              icon={IndianRupee}
            />
            <SummaryTile
              label="Collected"
              value={fmtMoney(summary.totalPaid)}
              hint={`${
                summary.totalRevenue > 0
                  ? Math.round(
                      (summary.totalPaid / summary.totalRevenue) * 100,
                    )
                  : 0
              }% of revenue`}
              tone="success"
              icon={IndianRupee}
            />
            <SummaryTile
              label="Outstanding"
              value={fmtMoney(summary.totalDue)}
              hint={`${summary.pendingCount} pending`}
              tone={summary.totalDue > 0 ? "warning" : "muted"}
              icon={Truck}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <span>
              <strong className="text-foreground">
                {summary.adhocCount}
              </strong>{" "}
              ad-hoc
            </span>
            <span>
              <strong className="text-foreground">
                {summary.walkInCount}
              </strong>{" "}
              walk-in
            </span>
            <span>
              <strong className="text-foreground">
                {summary.deliveredCount}
              </strong>{" "}
              delivered
            </span>
            {summary.cancelledCount > 0 && (
              <span>
                <strong className="text-foreground">
                  {summary.cancelledCount}
                </strong>{" "}
                cancelled
                <span className="ml-1 opacity-60">
                  ({fmtMoney(summary.cancelledRevenue)})
                </span>
              </span>
            )}
          </div>

          {summary.boys.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                By channel
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="pb-2">Channel</th>
                      <th className="pb-2 text-right">Orders</th>
                      <th className="pb-2 text-right">Revenue</th>
                      <th className="pb-2 text-right">Collected</th>
                      <th className="pb-2 text-right">Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {summary.boys.map((b) => {
                      const due = Math.max(0, b.revenue - b.paid);
                      return (
                        <tr key={b.key}>
                          <td className="py-2 font-medium">
                            {b.key === "walkin" ? (
                              <span className="inline-flex items-center gap-1">
                                <Zap className="h-3.5 w-3.5 text-warning" />
                                {b.name}
                              </span>
                            ) : (
                              b.name
                            )}
                          </td>
                          <td className="py-2 text-right">{b.orders}</td>
                          <td className="py-2 text-right font-semibold">
                            {fmtMoney(b.revenue)}
                          </td>
                          <td className="py-2 text-right text-success">
                            {fmtMoney(b.paid)}
                          </td>
                          <td className="py-2 text-right">
                            {due > 0 ? (
                              <span className="text-warning">
                                {fmtMoney(due)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function SummaryTile({
  label,
  value,
  hint,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint: string;
  tone: "primary" | "success" | "warning" | "muted";
  icon: typeof IndianRupee;
}) {
  const toneClass =
    tone === "primary"
      ? "bg-primary/10 text-primary"
      : tone === "success"
        ? "bg-success/15 text-success"
        : tone === "warning"
          ? "bg-warning/15 text-warning"
          : "bg-muted text-muted-foreground";
  return (
    <div className="rounded-xl border border-border bg-background/50 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-muted-foreground">
            {label}
          </div>
          <div className="mt-1 text-xl font-bold tracking-tight">{value}</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>
        </div>
        <div className={`rounded-lg p-2 ${toneClass}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
