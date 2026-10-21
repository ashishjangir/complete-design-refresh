import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, MapPin, Package, ArrowRight, Wallet, Undo2, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/DashboardShell";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { deliveryNav } from "@/lib/nav";
import { deliveryApi } from "@/lib/api-delivery";
import type { StopDto } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";
import { TrialExpiredBanner } from "@/components/TrialExpiredBanner";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/delivery/")({
  head: () => ({ meta: [{ title: "Today · SipTrack Delivery" }] }),
  component: () => (
    <RoleGuard allow={["DeliveryBoy"]}>
      <DeliveryToday />
    </RoleGuard>
  ),
});

function fmtMoney(n: number) {
  return `₹${Number(n ?? 0).toLocaleString("en-IN")}`;
}

function DeliveryToday() {
  const qc = useQueryClient();
  const { trialExpired } = useAuth();
  const todayQ = useQuery({
    queryKey: ["delivery", "today"],
    queryFn: () => deliveryApi.today(),
    retry: false,
  });
  const stopsQ = useQuery({
    queryKey: ["delivery", "stops", { today: true }],
    queryFn: () => deliveryApi.listStops({ status: undefined }),
    retry: false,
  });

  // Undo a previously skipped stop by re-marking it as delivered with the
  // originally planned quantity / amount. Cash is the safe default — the boy
  // can edit the payment from the Queue page if needed.
  const undoSkipM = useMutation({
    mutationFn: (s: StopDto) =>
      deliveryApi.deliverStop(s.id, {
        qty: s.qty,
        collected_amount: (s.qty ?? 0) * (s.rate ?? 0),
        payment_mode: "Cash",
      }),
    onSuccess: () => {
      toast.success("Marked delivered");
      qc.invalidateQueries({ queryKey: ["delivery", "today"] });
      qc.invalidateQueries({ queryKey: ["delivery", "stops"] });
      qc.invalidateQueries({ queryKey: ["delivery", "history"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const today = todayQ.data;
  const kpis = today?.today_kpis;
  const routes = today?.routes ?? [];
  const stops = stopsQ.data ?? [];

  const refreshing = todayQ.isFetching || stopsQ.isFetching;
  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ["delivery", "today"] });
    qc.invalidateQueries({ queryKey: ["delivery", "stops"] });
  };

  // Group stops by route_id for display under each route progress card.
  // Coerce to string so number-vs-string mismatches between the /today and
  // /stops endpoints don't leave stops unreachable. Also collect any stops
  // that have no route_id at all so we can fall them back onto the only
  // route when there's a single one assigned.
  const stopsByRoute = new Map<string, StopDto[]>();
  const orphanStops: StopDto[] = [];
  for (const s of stops) {
    if (s.route_id === null || s.route_id === undefined || s.route_id === 0) {
      orphanStops.push(s);
      continue;
    }
    const k = String(s.route_id);
    const arr = stopsByRoute.get(k) ?? [];
    arr.push(s);
    stopsByRoute.set(k, arr);
  }

  return (
    <DashboardShell
      roleLabel="Field Operations"
      roleSubtitle="Delivery Console"
      items={deliveryNav}
      title="Today's deliveries"
      subtitle={today?.delivery_boy?.name ? `Welcome back, ${today.delivery_boy.name}.` : "Stay on schedule. Tap a stop to mark delivered."}
    >
      <TrialExpiredBanner />
      <div className="mb-4 flex items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={refreshAll}
          disabled={refreshing}
          aria-label="Refresh"
        >
          {refreshing ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-1 h-4 w-4" />
          )}
          Refresh
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {todayQ.isLoading ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
        ) : (
          <>
            <StatCard label="Total stops" value={String(kpis?.total_stops ?? 0)} icon={MapPin} tone="primary" />
            <StatCard
              label="Delivered"
              value={String(kpis?.completed ?? 0)}
              delta={kpis && kpis.total_stops > 0 ? `${Math.round((kpis.completed / kpis.total_stops) * 100)}%` : undefined}
              icon={CheckCircle2}
              tone="success"
            />
            <StatCard label="Pending" value={String(kpis?.pending ?? 0)} icon={Clock} tone="warning" />
            <StatCard label="Collected" value={fmtMoney(kpis?.collected ?? 0)} icon={Wallet} tone="primary" />
          </>
        )}
      </div>

      <div className="mt-6 space-y-5">
        {todayQ.isLoading || stopsQ.isLoading ? (
          [0, 1].map((i) => <Skeleton key={i} className="h-48 rounded-2xl" />)
        ) : routes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
            No routes assigned for today.
          </div>
        ) : (
          routes.map((r) => {
            const total = r.stop_count;
            const completed = r.completed_count;
            const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
            // Match by string key; if this is the only route assigned, also
            // pick up any stops that came back without a route_id.
            const matched = stopsByRoute.get(String(r.id)) ?? [];
            const routeStops = routes.length === 1
              ? [...matched, ...orphanStops].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))
              : matched;
            return (
              <div key={r.id} className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
                <div className="border-b border-border p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-primary" />
                        <h3 className="font-semibold">{r.name ?? `Route ${r.id}`}</h3>
                      </div>
                      <p className="text-xs text-muted-foreground">{routeStops[0]?.route_name ?? ""}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold">{completed} / {total}</div>
                      <div className="text-xs text-muted-foreground">{pct}% done</div>
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundImage: "var(--gradient-primary)" }}
                    />
                  </div>
                </div>

                <ul className="divide-y divide-border">
                  {routeStops.length === 0 ? (
                    <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                      No stops listed for this route.
                    </li>
                  ) : (
                    routeStops.map((s) => {
                      const status = (s.status ?? "").toLowerCase();
                      const isDone = status === "delivered" || status === "completed";
                      const isSkipped = status === "skipped";
                      return (
                        <li
                          key={s.id}
                          className="touch-press flex flex-wrap items-center gap-3 p-4 active:bg-muted/40 transition-colors md:flex-nowrap"
                        >
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                            isDone ? "bg-success/15 text-success" : "bg-primary/10 text-primary"
                          }`}>
                            {isDone ? <CheckCircle2 className="h-4 w-4" /> : s.seq}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-base font-semibold md:text-sm">{s.customer ?? "—"}</span>
                              {isDone && <StatusBadge tone="success">Done</StatusBadge>}
                              {isSkipped && <StatusBadge tone="danger">Skipped</StatusBadge>}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">{s.address ?? ""}</div>
                            <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Package className="h-3 w-3" /> {s.qty} × {s.product ?? "—"}
                            </div>
                          </div>
                          {!isDone && !isSkipped ? (
                            <Button
                              asChild
                              size="sm"
                              disabled={trialExpired}
                              className="h-11 w-full md:h-9 md:w-auto"
                            >
                              <Link to="/delivery/queue">Deliver <ArrowRight className="ml-1 h-4 w-4" /></Link>
                            </Button>
                          ) : isSkipped ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={undoSkipM.isPending || trialExpired}
                              onClick={() => undoSkipM.mutate(s)}
                              className="h-11 w-full md:h-9 md:w-auto"
                            >
                              {undoSkipM.isPending && undoSkipM.variables?.id === s.id ? (
                                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                              ) : (
                                <Undo2 className="mr-1 h-4 w-4" />
                              )}
                              Undo
                            </Button>
                          ) : (
                            <Button size="sm" variant="ghost" disabled className="md:w-auto">Done</Button>
                          )}
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            );
          })
        )}
      </div>
    </DashboardShell>
  );
}
