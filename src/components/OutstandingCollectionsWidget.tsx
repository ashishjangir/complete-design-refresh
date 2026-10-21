import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { adminSalesOrdersApi } from "@/lib/api-admin-sales-orders";
import type { SalesOrderDto } from "@/lib/api-types";

function fmtMoney(n: number | null | undefined) {
  return `₹${Number(n ?? 0).toLocaleString("en-IN")}`;
}

function outstanding(o: SalesOrderDto) {
  if (o.outstanding != null) return Number(o.outstanding);
  return Math.max(0, Number(o.total_amount ?? 0) - Number(o.paid_amount ?? 0));
}

/**
 * Outstanding collections — shows unpaid + partial sales orders so admins
 * can see at a glance how much money is still owed and which orders to chase.
 */
export function OutstandingCollectionsWidget() {
  const unpaidQ = useQuery({
    queryKey: ["admin", "sales", "outstanding", "unpaid"],
    queryFn: () =>
      adminSalesOrdersApi.list({
        payment_status: "Unpaid",
        page: 1,
        page_size: 100,
      }),
    staleTime: 60_000,
  });

  const partialQ = useQuery({
    queryKey: ["admin", "sales", "outstanding", "partial"],
    queryFn: () =>
      adminSalesOrdersApi.list({
        payment_status: "Partial",
        page: 1,
        page_size: 100,
      }),
    staleTime: 60_000,
  });

  const isLoading = unpaidQ.isLoading || partialQ.isLoading;
  const isFetching = unpaidQ.isFetching || partialQ.isFetching;

  const unpaidOrders = unpaidQ.data?.items ?? [];
  const partialOrders = partialQ.data?.items ?? [];

  const stats = useMemo(() => {
    let totalOutstanding = 0;
    let unpaidAmt = 0;
    let partialAmt = 0;

    for (const o of unpaidOrders) {
      const owed = outstanding(o);
      totalOutstanding += owed;
      unpaidAmt += owed;
    }
    for (const o of partialOrders) {
      const owed = outstanding(o);
      totalOutstanding += owed;
      partialAmt += owed;
    }

    const all = [...unpaidOrders, ...partialOrders]
      .sort((a, b) => outstanding(b) - outstanding(a))
      .slice(0, 8);

    return {
      totalOutstanding,
      unpaidCount: unpaidOrders.length,
      partialCount: partialOrders.length,
      unpaidAmt,
      partialAmt,
      top: all,
    };
  }, [unpaidOrders, partialOrders]);

  const hasAny = stats.unpaidCount + stats.partialCount > 0;

  function refetchAll() {
    unpaidQ.refetch();
    partialQ.refetch();
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Outstanding collections</h3>
          <p className="text-xs text-muted-foreground">
            Unpaid &amp; partially paid sales orders
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={refetchAll}
            disabled={isFetching}
            aria-label="Refresh outstanding"
          >
            {isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/sales">
              View all <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      ) : !hasAny ? (
        <div className="mt-6 flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
          <Wallet className="h-8 w-8 opacity-40" />
          <span className="font-medium text-foreground">All clear!</span>
          No outstanding payments on any sales orders.
        </div>
      ) : (
        <>
          {/* Summary tiles */}
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <SummaryTile
              label="Total outstanding"
              value={fmtMoney(stats.totalOutstanding)}
              hint={`${stats.unpaidCount + stats.partialCount} orders`}
              tone="warning"
            />
            <SummaryTile
              label="Fully unpaid"
              value={fmtMoney(stats.unpaidAmt)}
              hint={`${stats.unpaidCount} order${stats.unpaidCount === 1 ? "" : "s"}`}
              tone="danger"
            />
            <SummaryTile
              label="Partially paid"
              value={fmtMoney(stats.partialAmt)}
              hint={`${stats.partialCount} order${stats.partialCount === 1 ? "" : "s"}`}
              tone="muted"
            />
          </div>

          {/* Top orders table */}
          {stats.top.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <AlertCircle className="h-3.5 w-3.5 text-warning" />
                Largest outstanding
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="pb-2 pr-3">Order</th>
                      <th className="pb-2 pr-3">Customer</th>
                      <th className="pb-2 pr-3">Type</th>
                      <th className="pb-2 pr-3">Status</th>
                      <th className="pb-2 text-right">Outstanding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {stats.top.map((o) => {
                      const owed = outstanding(o);
                      return (
                        <tr key={o.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-2 pr-3">
                            <Link
                              to="/sales/$orderId"
                              params={{ orderId: String(o.id) }}
                              className="font-mono text-xs text-primary hover:underline"
                            >
                              {o.code || `#${o.id}`}
                            </Link>
                          </td>
                          <td className="py-2 pr-3">
                            <div className="font-medium leading-tight">
                              {o.customer_name ?? "—"}
                            </div>
                            {o.mobile && (
                              <div className="text-[11px] text-muted-foreground">
                                {o.mobile}
                              </div>
                            )}
                          </td>
                          <td className="py-2 pr-3">
                            <StatusBadge tone="info">
                              {o.order_type === "WalkIn" ? "Walk-in" : "Ad-hoc"}
                            </StatusBadge>
                          </td>
                          <td className="py-2 pr-3">
                            <StatusBadge
                              tone={
                                (o.payment_status ?? "").toLowerCase() === "unpaid"
                                  ? "danger"
                                  : "warning"
                              }
                            >
                              {o.payment_status ?? "—"}
                            </StatusBadge>
                          </td>
                          <td className="py-2 text-right font-semibold text-warning">
                            {fmtMoney(owed)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {stats.unpaidCount + stats.partialCount > 8 && (
                <div className="mt-3 text-center">
                  <Button asChild variant="outline" size="sm">
                    <Link to="/sales">
                      View all {stats.unpaidCount + stats.partialCount} orders
                      <ArrowRight className="ml-1 h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              )}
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
}: {
  label: string;
  value: string;
  hint: string;
  tone: "warning" | "danger" | "muted";
}) {
  const toneClass =
    tone === "warning"
      ? "text-warning"
      : tone === "danger"
        ? "text-destructive"
        : "text-muted-foreground";
  const bgClass =
    tone === "warning"
      ? "bg-warning/10"
      : tone === "danger"
        ? "bg-destructive/10"
        : "bg-muted/60";
  return (
    <div className={`rounded-xl border border-border ${bgClass} p-3`}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className={`mt-1 text-xl font-bold tracking-tight ${toneClass}`}>
        {value}
      </div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>
    </div>
  );
}
