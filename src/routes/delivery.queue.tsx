import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useBackClose } from "@/hooks/useBackClose";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  MapPin,
  Package,
  Loader2,
  RefreshCw,
  Search,
  XCircle,
  Clock,
  ListChecks,
  Navigation,
} from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/DashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { deliveryNav } from "@/lib/nav";
import { deliveryApi } from "@/lib/api-delivery";
import type { StopDto } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";
import { QtyInput } from "@/components/QtyInput";
import { TrialExpiredBanner } from "@/components/TrialExpiredBanner";
import { useAuth } from "@/lib/auth";
import { todayIndiaISO } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

export const Route = createFileRoute("/delivery/queue")({
  head: () => ({ meta: [{ title: "Stops · SipTrack Delivery" }] }),
  component: () => (
    <RoleGuard allow={["DeliveryBoy"]}>
      <StopsPage />
    </RoleGuard>
  ),
});

function fmtMoney(n: number) {
  return `₹${Number(n ?? 0).toLocaleString("en-IN")}`;
}

// Today in IST is sourced from a single shared helper in `lib/utils`
// to avoid the offset-arithmetic bug that flipped to tomorrow after
// ~6:30 PM IST when the browser was already in IST.

const STATUS_OPTIONS = [
  { value: "Pending", label: "Pending" },
  { value: "Delivered", label: "Delivered" },
  { value: "Skipped", label: "Skipped" },
  { value: "all", label: "All" },
];

function statusTone(status: string): "warning" | "success" | "danger" | "muted" {
  const s = (status || "").toLowerCase();
  if (s === "delivered" || s === "completed") return "success";
  if (s === "skipped") return "danger";
  if (s === "pending") return "warning";
  return "muted";
}

function StopsPage() {
  const qc = useQueryClient();

  const [tab, setTab] = useState<string>("list");
  const [date, setDate] = useState<string>(todayIndiaISO());
  const [status, setStatus] = useState<string>("Pending");
  const [mine, setMine] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const debouncedSearch = useDebouncedValue(search.trim(), 600);

  // Roll the default date over when IST midnight passes while this page
  // is left open. Only nudges the user if they're still viewing what
  // *was* "today" — never overrides a manually picked date.
  useEffect(() => {
    const tick = () => {
      const t = todayIndiaISO();
      setDate((prev) => (prev < t ? t : prev));
    };
    const id = window.setInterval(tick, 60_000);
    const onFocus = () => tick();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  const stopsQ = useQuery({
    queryKey: ["delivery", "stops", { date, status, mine, search: debouncedSearch }],
    queryFn: () =>
      deliveryApi.listStops({
        date,
        status: status === "all" ? undefined : status,
        mine: mine || undefined,
        search: debouncedSearch || undefined,
      }),
  });

  const stops = stopsQ.data ?? [];

  // Client-side fallback so search keeps working even if the backend hasn't
  // wired up the `search` query param yet.
  const filteredStops = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stops;
    return stops.filter((s) =>
      [
        s.customer,
        s.customer_id,
        s.customer_code,
        s.product,
        s.address,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [stops, search]);

  const counts = useMemo(() => {
    let pending = 0,
      delivered = 0,
      skipped = 0;
    for (const s of filteredStops) {
      const st = (s.status || "").toLowerCase();
      if (st === "pending") pending++;
      else if (st === "delivered" || st === "completed") delivered++;
      else if (st === "skipped") skipped++;
    }
    return { pending, delivered, skipped };
  }, [filteredStops]);

  // "Next" tab: focus on the first pending stop, with quick controls.
  const pendingStops = useMemo(
    () => filteredStops.filter((s) => (s.status || "").toLowerCase() === "pending"),
    [filteredStops],
  );
  const nextStop: StopDto | undefined = pendingStops[0];
  const upNext = pendingStops.slice(1, 6);

  const [nextQty, setNextQty] = useState<number>(0);
  const [nextPaymentMode, setNextPaymentMode] = useState<string>("Cash");
  const nextStopKey = nextStop?.id ?? null;
  // Reset qty/mode whenever the focused stop changes.
  useEffect(() => {
    if (nextStop) {
      setNextQty(Number(nextStop.qty) || 1);
      setNextPaymentMode("Cash");
    } else {
      setNextQty(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextStopKey]);

  const invalidate = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["delivery", "stops"] }),
      qc.invalidateQueries({ queryKey: ["delivery", "today"] }),
      qc.invalidateQueries({ queryKey: ["delivery", "history"] }),
    ]);

  const [deliverFor, setDeliverFor] = useState<StopDto | null>(null);
  const [skipFor, setSkipFor] = useState<StopDto | null>(null);

  useBackClose(deliverFor !== null, () => setDeliverFor(null));
  useBackClose(skipFor !== null, () => setSkipFor(null));
  const { trialExpired } = useAuth();

  const deliverM = useMutation({
    mutationFn: (payload: {
      stopId: number;
      qty: number;
      collected_amount: number;
      payment_mode: string;
      product_id?: number;
    }) =>
      deliveryApi.deliverStop(payload.stopId, {
        qty: payload.qty,
        collected_amount: payload.collected_amount,
        payment_mode: payload.payment_mode,
        ...(typeof payload.product_id === "number"
          ? { product_id: payload.product_id }
          : {}),
      }),
    onSuccess: async () => {
      toast.success("Delivered");
      setDeliverFor(null);
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const skipM = useMutation({
    mutationFn: (payload: { stopId: number; reason: string }) =>
      deliveryApi.skipStop(payload.stopId, { reason: payload.reason }),
    onSuccess: async () => {
      toast.success("Stop skipped");
      setSkipFor(null);
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <DashboardShell
      roleLabel="Field Operations"
      roleSubtitle="Delivery Console"
      items={deliveryNav}
      title="Stops"
      subtitle="Pick a stop, then deliver or skip."
    >
      <TrialExpiredBanner />
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <div className="grid gap-3 border-b border-border p-4 md:grid-cols-[1fr_auto_auto_auto_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, code, product, address…"
              className="h-11 pl-9 bg-secondary border-transparent focus-visible:bg-card md:h-9"
            />
          </div>
          {/* Mobile: compact filter row (date + status + mine + refresh side by side). */}
          <div className="flex items-center gap-2 md:hidden">
            <DateInput
              id="stops-date-m"
              value={date}
              onChange={(v) => setDate(v || todayIndiaISO())}
              className="h-10 flex-1"
            />
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-10 flex-1" aria-label="Status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant={mine ? "default" : "outline"}
              size="sm"
              className="h-10 shrink-0"
              onClick={() => setMine((v) => !v)}
              aria-pressed={mine}
            >
              {mine ? "Mine" : "All"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 w-10 shrink-0 p-0"
              onClick={() => stopsQ.refetch()}
              disabled={stopsQ.isFetching}
              aria-label="Refresh"
            >
              {stopsQ.isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
          </div>
          {/* Desktop: original spacious controls. */}
          <div className="hidden md:flex items-center gap-2">
            <Label htmlFor="stops-date" className="text-xs text-muted-foreground">
              Date
            </Label>
            <DateInput
              id="stops-date"
              value={date}
              onChange={(v) => setDate(v || todayIndiaISO())}
              className="h-9 w-[150px]"
            />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="hidden md:flex h-9 w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant={mine ? "default" : "outline"}
            size="sm"
            className="hidden md:inline-flex h-9"
            onClick={() => setMine((v) => !v)}
            aria-pressed={mine}
          >
            {mine ? "Mine only" : "All boys"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hidden md:inline-flex h-9"
            onClick={() => stopsQ.refetch()}
            disabled={stopsQ.isFetching}
            aria-label="Refresh"
          >
            {stopsQ.isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-2 text-xs">
            <TabsList className="w-full justify-stretch md:w-auto md:justify-start">
              <TabsTrigger value="list" className="flex-1 md:flex-initial">
                <ListChecks className="mr-1 h-3.5 w-3.5" />
                Stop list
              </TabsTrigger>
              <TabsTrigger value="next" className="flex-1 md:flex-initial">
                <Navigation className="mr-1 h-3.5 w-3.5" />
                Next delivery
              </TabsTrigger>
            </TabsList>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-warning" />
                <strong>{counts.pending}</strong> pending
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                <strong>{counts.delivered}</strong> delivered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <XCircle className="h-3.5 w-3.5 text-destructive" />
                <strong>{counts.skipped}</strong> skipped
              </span>
              <span className="text-muted-foreground">
                Showing {filteredStops.length} stop{filteredStops.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          <TabsContent value="list" className="m-0">
            {stopsQ.isLoading ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-xl" />
                ))}
              </div>
            ) : filteredStops.length === 0 ? (
              <div className="p-12 text-center text-sm text-muted-foreground">
                No stops match the current filters.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {filteredStops.map((s) => {
                  const st = (s.status || "").toLowerCase();
                  const isPending = st === "pending";
                  return (
                    <li key={s.id} className="touch-press grid gap-3 p-4 active:bg-muted/40 transition-colors md:grid-cols-[1fr_auto] md:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-base font-semibold md:text-sm">
                            {s.customer ?? "—"}
                          </span>
                          {s.customer_code && (
                            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                              {s.customer_code}
                            </span>
                          )}
                          <StatusBadge tone={statusTone(s.status)}>
                            {s.status || "—"}
                          </StatusBadge>
                          {s.route_name && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3" /> {s.route_name}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Package className="h-3 w-3" />
                            {s.qty} × {s.product ?? "—"}{" "}
                            <span className="text-foreground/70">
                              ({fmtMoney(s.rate)} ea)
                            </span>
                          </span>
                          {s.address && <span className="truncate">{s.address}</span>}
                          {s.scheduled_date && (
                            <span>
                              {new Date(s.scheduled_date).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2 md:justify-end">
                        {isPending ? (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={trialExpired}
                              onClick={() => setSkipFor(s)}
                              className="h-11 flex-1 md:h-9 md:flex-initial"
                            >
                              Skip
                            </Button>
                            <Button
                              size="sm"
                              className="h-11 flex-1 bg-success text-success-foreground hover:bg-success/90 md:h-9 md:flex-initial"
                              disabled={trialExpired}
                              onClick={() => setDeliverFor(s)}
                            >
                              <CheckCircle2 className="mr-1 h-4 w-4" /> Deliver
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">No actions</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="next" className="m-0">
            <NextDeliveryView
              loading={stopsQ.isLoading}
              nextStop={nextStop}
              upNext={upNext}
              qty={nextQty}
              setQty={setNextQty}
              paymentMode={nextPaymentMode}
              setPaymentMode={setNextPaymentMode}
              busy={deliverM.isPending || skipM.isPending || trialExpired}
              onDeliver={() => {
                if (!nextStop) return;
                if (!Number.isFinite(nextQty) || nextQty <= 0) {
                  toast.error("Quantity must be greater than zero");
                  return;
                }
                deliverM.mutate({
                  stopId: nextStop.id,
                  qty: nextQty,
                  collected_amount: nextQty * (nextStop.rate ?? 0),
                  payment_mode: nextPaymentMode,
                });
              }}
              onSkip={() => nextStop && setSkipFor(nextStop)}
              onCustomDeliver={() => nextStop && setDeliverFor(nextStop)}
            />
          </TabsContent>
        </Tabs>
      </div>

      <DeliverDialog
        stop={deliverFor}
        submitting={deliverM.isPending}
        onCancel={() => setDeliverFor(null)}
        onSubmit={(qty, collected_amount, payment_mode, product_id) =>
          deliverFor &&
          deliverM.mutate({
            stopId: deliverFor.id,
            qty,
            collected_amount,
            payment_mode,
            product_id,
          })
        }
      />

      <SkipDialog
        stop={skipFor}
        submitting={skipM.isPending}
        onCancel={() => setSkipFor(null)}
        onSubmit={(reason) =>
          skipFor && skipM.mutate({ stopId: skipFor.id, reason })
        }
      />
    </DashboardShell>
  );
}

function NextDeliveryView({
  loading,
  nextStop,
  upNext,
  qty,
  setQty,
  paymentMode,
  setPaymentMode,
  busy,
  onDeliver,
  onSkip,
  onCustomDeliver,
}: {
  loading: boolean;
  nextStop: StopDto | undefined;
  upNext: StopDto[];
  qty: number;
  setQty: (n: number) => void;
  paymentMode: string;
  setPaymentMode: (s: string) => void;
  busy: boolean;
  onDeliver: () => void;
  onSkip: () => void;
  onCustomDeliver: () => void;
}) {
  if (loading) {
    return (
      <div className="grid gap-6 p-4 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (!nextStop) {
    return (
      <div className="rounded-b-2xl border-t border-dashed border-border p-12 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
        <p className="mt-3 text-sm text-muted-foreground">
          No pending stops for the current filters. Adjust the date or status to see more.
        </p>
      </div>
    );
  }

  // Local string buffer so typing "1." or "0.5" doesn't snap back mid-keystroke.
  const [qtyStr, setQtyStr] = useState(String(qty));
  const prevQty = qtyStr;
  useEffect(() => {
    // Sync from parent only when the numeric value actually changes
    // (e.g. stop changes). Don't stomp a value the user is mid-typing.
    const parentStr = String(qty);
    if (parseFloat(prevQty) !== qty) setQtyStr(parentStr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qty]);

  const total = (nextStop.rate ?? 0) * (parseFloat(qtyStr) || 0);

  return (
    <div className="grid gap-6 p-4 lg:grid-cols-3">
      <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-base font-bold text-primary">
            {nextStop.seq}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-lg font-bold">{nextStop.customer ?? "—"}</h3>
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" /> {nextStop.address ?? ""}
            </p>
            {nextStop.route_name && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Route: {nextStop.route_name}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-border bg-secondary/40 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-card">
                <Package className="h-5 w-5 text-primary" />
              </div>
              <div>
                <div className="font-semibold">{nextStop.product ?? "—"}</div>
                <div className="text-xs text-muted-foreground">
                  {fmtMoney(nextStop.rate)} each
                </div>
              </div>
            </div>
            <QtyInput
              value={qtyStr}
              onChange={(v) => {
                setQtyStr(v);
                const n = parseFloat(v);
                if (!isNaN(n) && n >= 0) setQty(n);
              }}
              inputClassName="w-14 font-bold"
            />
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="next-mode" className="mb-1 block text-xs font-medium text-muted-foreground">
              Payment mode
            </Label>
            <Select value={paymentMode} onValueChange={setPaymentMode}>
              <SelectTrigger id="next-mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Cash">Cash</SelectItem>
                <SelectItem value="UPI">UPI</SelectItem>
                <SelectItem value="Card">Card</SelectItem>
                <SelectItem value="Credit">On credit</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end justify-end">
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Total payable</div>
              <div className="text-2xl font-bold tracking-tight">{fmtMoney(total)}</div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-2 sm:grid-cols-3">
          <Button variant="outline" onClick={onSkip} disabled={busy}>
            Skip
          </Button>
          <Button variant="outline" onClick={onCustomDeliver} disabled={busy}>
            Deliver with custom amount…
          </Button>
          <Button
            className="bg-success text-success-foreground hover:bg-success/90"
            onClick={onDeliver}
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
            )}
            Mark delivered
          </Button>
        </div>
      </div>

      <aside className="rounded-2xl border border-border bg-card p-5 h-fit">
        <h3 className="font-semibold">Up next</h3>
        <p className="text-xs text-muted-foreground">
          {Math.max(0, upNext.length)} more pending shown
        </p>
        <ul className="mt-3 space-y-2">
          {upNext.map((s) => (
            <li
              key={s.id}
              className="flex items-center gap-3 rounded-xl border border-border p-3"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {s.seq}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{s.customer ?? "—"}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {s.qty} × {s.product ?? "—"}
                </div>
              </div>
            </li>
          ))}
          {upNext.length === 0 && (
            <li className="text-xs text-muted-foreground py-4 text-center">
              Nothing else pending.
            </li>
          )}
        </ul>
      </aside>
    </div>
  );
}

function DeliverDialog({
  stop,
  submitting,
  onCancel,
  onSubmit,
}: {
  stop: StopDto | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (
    qty: number,
    collected_amount: number,
    payment_mode: string,
    product_id?: number,
  ) => void;
}) {
  const [qty, setQty] = useState<string>("");
  const [collected, setCollected] = useState<string>("");
  const [mode, setMode] = useState<string>("Cash");
  const [productId, setProductId] = useState<string>("");

  // Active products lookup for the optional one-day product override.
  // Only fetch when the dialog is open. If the lookup fails (e.g. role
  // doesn't have access), we still keep the dropdown usable by showing
  // at least the stop's current product as a baseline option.
  const productsQ = useQuery({
    queryKey: ["delivery", "lookups", "products"],
    queryFn: () => deliveryApi.productLookups(),
    enabled: stop != null,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const products = useMemo(() => {
    const list = productsQ.data ?? [];
    // Make sure the stop's current product is always selectable, even if
    // the lookup is empty or doesn't include it.
    if (
      stop &&
      typeof stop.product_id === "number" &&
      !list.some((p) => p.id === stop.product_id)
    ) {
      return [
        {
          id: stop.product_id,
          name: stop.product ?? `Product #${stop.product_id}`,
          price: stop.rate ?? 0,
        },
        ...list,
      ];
    }
    return list;
  }, [productsQ.data, stop]);

  // Reset form whenever the target stop changes.
  const stopKey = stop?.id ?? null;
  useEffect(() => {
    if (stop) {
      setQty(String(stop.qty ?? 1));
      setCollected("0");
      setMode("Cash");
      setProductId(
        typeof stop.product_id === "number" ? String(stop.product_id) : "",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopKey]);

  const selectedProduct = products.find((p) => String(p.id) === productId);
  const stopProductId =
    typeof stop?.product_id === "number" ? stop.product_id : null;
  const isOverride =
    stopProductId != null && productId !== "" && Number(productId) !== stopProductId;

  // When the product is overridden, prefer the new product's price for the
  // line total preview. Falls back to the stop's original rate.
  const effectiveRate = isOverride && selectedProduct
    ? selectedProduct.price ?? 0
    : stop?.rate ?? 0;
  const total = stop ? Number(qty || 0) * effectiveRate : 0;

  return (
    <Dialog open={stop != null} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark as delivered</DialogTitle>
          <DialogDescription>
            {stop ? (
              <>
                {stop.customer ?? "Customer"} · {stop.product ?? "Product"} ·{" "}
                {stop.address ?? ""}
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="deliver-product">Product</Label>
            <Select
              value={productId}
              onValueChange={setProductId}
              disabled={products.length === 0}
            >
              <SelectTrigger id="deliver-product">
                <SelectValue
                  placeholder={
                    productsQ.isLoading
                      ? "Loading products…"
                      : stop?.product ?? "Select product"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.name} · ₹{Number(p.price ?? 0).toLocaleString("en-IN")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {productsQ.isError ? (
              <p className="text-xs text-destructive">
                Couldn&apos;t load the products list. You can still deliver the
                current product.
              </p>
            ) : isOverride ? (
              <p className="text-xs font-medium text-warning">
                Today only — this changes just this stop. The customer&apos;s
                subscription stays the same.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Default is the customer&apos;s subscribed product. Change only
                if delivering something different today.
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deliver-qty">Quantity</Label>
            <QtyInput
              id="deliver-qty"
              value={qty}
              onChange={setQty}
              inputClassName="w-full"
            />
            <p className="text-xs text-muted-foreground">
              Line total: <strong>₹{total.toLocaleString("en-IN")}</strong>
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deliver-mode">Payment mode</Label>
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger id="deliver-mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Cash">Cash</SelectItem>
                <SelectItem value="UPI">UPI</SelectItem>
                <SelectItem value="Card">Card</SelectItem>
                <SelectItem value="Credit">On credit</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="deliver-collected">Collected amount (₹)</Label>
            <Input
              id="deliver-collected"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={collected}
              onChange={(e) => setCollected(e.target.value)}
              placeholder="0"
            />
            <p className="text-xs text-muted-foreground">
              Leave at 0 if the customer hasn&apos;t paid for this stop.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              const q = Number(qty);
              const c = Number(collected || 0);
              if (!Number.isFinite(q) || q <= 0) {
                toast.error("Quantity must be greater than zero");
                return;
              }
              if (!Number.isFinite(c) || c < 0) {
                toast.error("Collected amount must be a valid number");
                return;
              }
              const pid = productId !== "" ? Number(productId) : undefined;
              onSubmit(q, c, mode, Number.isFinite(pid) ? pid : undefined);
            }}
            disabled={submitting}
            className="bg-success text-success-foreground hover:bg-success/90"
          >
            {submitting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Confirm delivery
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SkipDialog({
  stop,
  submitting,
  onCancel,
  onSubmit,
}: {
  stop: StopDto | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState<string>("");

  const stopKey = stop?.id ?? null;
  useEffect(() => {
    if (stop) setReason("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopKey]);

  return (
    <Dialog open={stop != null} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Skip this stop</DialogTitle>
          <DialogDescription>
            {stop ? (
              <>
                {stop.customer ?? "Customer"} · {stop.product ?? "Product"}
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="skip-reason">Reason</Label>
          <Input
            id="skip-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Customer not available"
            required
          />
          <p className="text-xs text-muted-foreground">
            A reason is required so the customer can be notified or rescheduled.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (!reason.trim()) {
                toast.error("Please provide a reason");
                return;
              }
              onSubmit(reason.trim());
            }}
            disabled={submitting}
          >
            {submitting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Skip stop
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
