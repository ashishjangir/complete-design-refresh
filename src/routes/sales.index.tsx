import { PageSizeSelect } from "@/components/PageSizeSelect";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Download,
  Printer,
  X,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { DateInput } from "@/components/ui/date-input";
import { format } from "date-fns";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { deliveryNav } from "@/lib/nav";
import { adminSalesOrdersApi } from "@/lib/api-admin-sales-orders";
import { deliveryBoyOrdersApi } from "@/lib/api-deliveryboy-orders";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { Paged, SalesOrderDto } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";
import { TrialExpiredBanner } from "@/components/TrialExpiredBanner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/sales/")({
  head: () => ({ meta: [{ title: "Sales orders · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin", "DeliveryBoy"]}>
      <SalesOrdersPage />
    </RoleGuard>
  ),
});

function fmtMoney(n: number) {
  return `₹${Number(n ?? 0).toLocaleString("en-IN")}`;
}

function statusTone(s: string): "warning" | "success" | "danger" | "muted" {
  const v = (s || "").toLowerCase();
  if (v === "delivered" || v === "completed") return "success";
  if (v === "cancelled" || v === "canceled") return "danger";
  if (v === "pending") return "warning";
  return "muted";
}

function paymentStatusTone(
  s: string | null | undefined,
): "warning" | "success" | "danger" | "muted" {
  switch ((s || "").toLowerCase()) {
    case "paid": return "success";
    case "partial": return "warning";
    case "unpaid": return "danger";
    default: return "muted";
  }
}

const TYPE_OPTIONS = [
  { value: "all", label: "All types" },
  { value: "AdHoc", label: "Ad-hoc" },
  { value: "WalkIn", label: "Walk-in" },
];

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "Pending", label: "Pending" },
  { value: "Delivered", label: "Delivered" },
  { value: "Cancelled", label: "Cancelled" },
];

const PAYMENT_STATUS_OPTIONS = [
  { value: "all", label: "All payments" },
  { value: "Unpaid", label: "Unpaid" },
  { value: "Partial", label: "Partial" },
  { value: "Paid", label: "Paid" },
];

function SalesOrdersPage() {
  const { role, user } = useAuth();
  const isDelivery = role === "DeliveryBoy";
  const canHardDelete = role === "Admin";
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [orderType, setOrderType] = useState("all");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [routeFilter, setRouteFilter] = useState("all");
  const [mine, setMine] = useState<boolean>(isDelivery);
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<SalesOrderDto | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkLoading, setBulkLoading] = useState<"print" | "download" | null>(null);
  const exportBusy = useRef(false);
  const [pageSize, setPageSize] = useState(10);
  const debouncedSearch = useDebouncedValue(search.trim(), 600);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [debouncedSearch, orderType, status, paymentStatus, fromDate, toDate, routeFilter, role]);

  const routesQ = useQuery({
    queryKey: ["admin", "routes"],
    queryFn: () => adminApi.listRoutes(),
    enabled: !isDelivery,
  });

  const q = useQuery({
    queryKey: [
      isDelivery ? "deliveryboy" : "admin",
      "sales",
      "orders",
      { search: debouncedSearch, orderType, status, paymentStatus, fromDate, toDate, mine, page, pageSize, routeFilter },
    ],
    queryFn: () => {
      const params = {
        search: debouncedSearch || undefined,
        order_type: orderType === "all" ? undefined : orderType,
        status: status === "all" ? undefined : status,
        payment_status: paymentStatus === "all" ? undefined : paymentStatus,
        route_id: routeFilter === "all" ? undefined : Number(routeFilter),
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        page_size: pageSize,
      };
      // Each role calls its own dedicated endpoint family — never mixed.
      return isDelivery
        ? deliveryBoyOrdersApi.list({ ...params, mine: mine || undefined })
        : adminSalesOrdersApi.list(params);
    },
  });

  const orders = q.data?.items ?? [];
  const allSelected = orders.length > 0 && orders.every((order) => selectedIds.has(order.id));
  const someSelected = orders.some((order) => selectedIds.has(order.id));

  function toggleSelection(id: number) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePage() {
    setSelectedIds((current) => {
      const next = new Set(current);
      orders.forEach((order) => allSelected ? next.delete(order.id) : next.add(order.id));
      return next;
    });
  }

  async function handleBulkPdf(mode: "print" | "download") {
    if (exportBusy.current || selectedIds.size === 0) return;
    const printWindow = mode === "print" ? window.open("", "_blank") : null;
    if (mode === "print" && !printWindow) {
      toast.error("Allow pop-ups to print");
      return;
    }
    exportBusy.current = true;
    setBulkLoading(mode);
    try {
      const ids = [...selectedIds];
      const profile = isDelivery ? null : await queryClient.fetchQuery({
        queryKey: ["admin", "profile"],
        queryFn: () => adminApi.profile(),
        staleTime: 5 * 60_000,
      });
      const details = [];
      const cachedOrders = queryClient.getQueriesData<Paged<SalesOrderDto>>({
        queryKey: [isDelivery ? "deliveryboy" : "admin", "sales", "orders"],
      }).flatMap(([, data]) => data?.items ?? []);
      for (const id of ids) {
        const detail = await (isDelivery ? deliveryBoyOrdersApi.get(id) : adminSalesOrdersApi.get(id));
        // Older detail responses may omit the balance supplied by the list API.
        if (detail.order.customer_closing_balance === undefined) {
          detail.order = {
            ...detail.order,
            customer_closing_balance: cachedOrders.find((order) => order.id === id)?.customer_closing_balance,
          };
        }
        details.push(detail);
      }
      const { buildBulkSalesOrderPdf } = await import("@/lib/sales-order-pdf");
      const doc = await buildBulkSalesOrderPdf(details, {
        companyName: user?.tenant_name ?? "SipTrack",
        upiId: profile?.upi_id ?? null,
      });
      if (mode === "download") {
        doc.save(`sales-orders-${ids.length}.pdf`);
      } else if (printWindow && !printWindow.closed) {
        doc.autoPrint();
        const url = URL.createObjectURL(doc.output("blob"));
        printWindow.location.replace(url);
        window.setTimeout(() => URL.revokeObjectURL(url), 300_000);
      }
    } catch (error) {
      printWindow?.close();
      toast.error(error instanceof Error ? error.message : "Failed to generate sales order PDF");
    } finally {
      exportBusy.current = false;
      setBulkLoading(null);
    }
  }
  const total = q.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, (page - 1) * pageSize + orders.length);

  const counts = useMemo(() => {
    let pending = 0,
      delivered = 0,
      cancelled = 0,
      unpaid = 0,
      partial = 0,
      totalAmt = 0,
      outstandingAmt = 0;
    for (const o of orders) {
      const s = (o.status || "").toLowerCase();
      const ps = (o.payment_status || "").toLowerCase();
      if (s === "pending") pending++;
      else if (s === "delivered" || s === "completed") delivered++;
      else if (s === "cancelled" || s === "canceled") cancelled++;
      if (ps === "unpaid") unpaid++;
      else if (ps === "partial") partial++;
      totalAmt += Number(o.total_amount ?? 0);
      outstandingAmt += Math.max(
        0,
        o.outstanding != null
          ? Number(o.outstanding)
          : Number(o.total_amount ?? 0) - Number(o.paid_amount ?? 0),
      );
    }
    return { pending, delivered, cancelled, unpaid, partial, totalAmt, outstandingAmt };
  }, [orders]);

  const deleteM = useMutation({
    mutationFn: (id: number) => adminSalesOrdersApi.delete(id),
    onSuccess: async (_result, id) => {
      setSelectedIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
      toast.success("Sales order deleted successfully.");
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "sales", "orders"] });
      await q.refetch();
    },
    onError: (e: Error & { status?: number }) => {
      if (e.status === 404) {
        toast.error("Sales order not found.");
        return;
      }
      toast.error(e.message);
    },
  });

  function confirmDelete() {
    if (!deleteTarget || deleteM.isPending) return;
    deleteM.mutate(deleteTarget.id);
  }

  return (
    <AdminDashboardShell
      roleLabel={isDelivery ? "Field Operations" : (user?.tenant_name ?? "SipTrack")}
      roleSubtitle={isDelivery ? "Delivery Console" : "Admin Console"}
      items={isDelivery ? deliveryNav : undefined}
      title="Sales orders"
      subtitle="One-time bulk orders and walk-in sales (separate from subscriptions)."
    >
      <TrialExpiredBanner />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground">
          Recurring deliveries continue to come from customer subscriptions.
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant={isDelivery ? "default" : "outline"} size="sm">
            <Link to="/sales/walk-in">
              <Zap className="mr-1 h-4 w-4" /> New walk-in sale
            </Link>
          </Button>
          {!isDelivery && (
            <Button asChild size="sm">
              <Link to="/sales/new">
                <Plus className="mr-1 h-4 w-4" /> New ad-hoc order
              </Link>
            </Button>
          )}
        </div>
      </div>

      {selectedIds.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4" aria-live="polite">
          <span className="font-semibold text-primary">
            {selectedIds.size} sales order{selectedIds.size === 1 ? "" : "s"} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" disabled={!!bulkLoading} onClick={() => handleBulkPdf("print")}>
              {bulkLoading === "print" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Printer className="mr-1.5 h-4 w-4" />} Print
            </Button>
            <Button variant="outline" size="sm" disabled={!!bulkLoading} onClick={() => handleBulkPdf("download")}>
              {bulkLoading === "download" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />} Download PDF
            </Button>
            <Button variant="ghost" size="sm" disabled={!!bulkLoading} onClick={() => setSelectedIds(new Set())}>
              <X className="mr-1.5 h-4 w-4" /> Clear
            </Button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <div className="grid gap-3 border-b border-border p-4 grid-cols-2 md:grid-cols-[1fr_auto_auto_auto_auto_auto_auto_auto]">
          <div className="relative col-span-2 md:col-span-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search customer, mobile, order no…"
              className="h-9 pl-9 bg-secondary border-transparent focus-visible:bg-card"
            />
          </div>
          <Select value={orderType} onValueChange={(v) => { setOrderType(v); setPage(1); }}>
            <SelectTrigger className="h-9 w-full md:w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger className="h-9 w-full md:w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={paymentStatus} onValueChange={(v) => { setPaymentStatus(v); setPage(1); }}>
            <SelectTrigger className="h-9 w-full md:w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!isDelivery && (
            <Select value={routeFilter} onValueChange={(v) => { setRouteFilter(v); setPage(1); }}>
              <SelectTrigger className="h-9 w-full md:w-[140px]">
                <SelectValue placeholder="All routes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All routes</SelectItem>
                {routesQ.data?.items?.map((r) => (
                  <SelectItem key={r.id} value={String(r.id)}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <DateInput value={fromDate} onChange={(v) => { setFromDate(v); setPage(1); }} className="h-9 w-[150px]" />

            <DateInput value={toDate} onChange={(v) => { setToDate(v); setPage(1); }} className="h-9" />
          </div>
          <div className="flex items-center gap-2 col-span-2 md:col-span-1">
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => q.refetch()}
              disabled={q.isFetching}
              aria-label="Refresh"
            >
              {q.isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-muted/30 px-4 py-2 text-xs">
          <button
            type="button"
            onClick={() => setStatus(status === "Pending" ? "all" : "Pending")}
            className={`hover:text-foreground transition-colors ${status === "Pending" ? "text-warning font-semibold" : "text-muted-foreground"}`}
          >
            <strong className="text-foreground">{counts.pending}</strong> pending
          </button>
          <button
            type="button"
            onClick={() => setStatus(status === "Delivered" ? "all" : "Delivered")}
            className={`hover:text-foreground transition-colors ${status === "Delivered" ? "text-success font-semibold" : "text-muted-foreground"}`}
          >
            <strong className="text-foreground">{counts.delivered}</strong> delivered
          </button>
          <button
            type="button"
            onClick={() => setStatus(status === "Cancelled" ? "all" : "Cancelled")}
            className={`hover:text-foreground transition-colors ${status === "Cancelled" ? "text-destructive font-semibold" : "text-muted-foreground"}`}
          >
            <strong className="text-foreground">{counts.cancelled}</strong> cancelled
          </button>
          <span className="text-border">·</span>
          <button
            type="button"
            onClick={() => setPaymentStatus(paymentStatus === "Unpaid" ? "all" : "Unpaid")}
            className={`hover:text-foreground transition-colors ${paymentStatus === "Unpaid" ? "text-destructive font-semibold" : "text-muted-foreground"}`}
          >
            <strong className="text-destructive">{counts.unpaid}</strong> unpaid
          </button>
          <button
            type="button"
            onClick={() => setPaymentStatus(paymentStatus === "Partial" ? "all" : "Partial")}
            className={`hover:text-foreground transition-colors ${paymentStatus === "Partial" ? "text-warning font-semibold" : "text-muted-foreground"}`}
          >
            <strong className="text-warning">{counts.partial}</strong> partial
          </button>
          {counts.outstandingAmt > 0 && (
            <span className="text-muted-foreground">
              · <strong className="text-warning">{fmtMoney(counts.outstandingAmt)}</strong> outstanding
            </span>
          )}
          <span className="ml-auto text-muted-foreground">
            {orders.length} order{orders.length === 1 ? "" : "s"} · Total{" "}
            <strong className="text-foreground">{fmtMoney(counts.totalAmt)}</strong>
          </span>
        </div>

        {q.isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            <ShoppingBag className="mx-auto mb-3 h-10 w-10 opacity-40" />
            No sales orders match the current filters.
            <div className="mt-4 flex justify-center gap-2">
              {!isDelivery && (
                <Button asChild size="sm" variant="outline">
                  <Link to="/sales/new">Create ad-hoc order</Link>
                </Button>
              )}
              <Button asChild size="sm">
                <Link to="/sales/walk-in">Quick walk-in sale</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Mobile: card list (≤md). Desktop table follows. */}
            <label className="flex items-center gap-2 border-b border-border p-4 text-sm md:hidden">
              <Checkbox checked={allSelected ? true : someSelected ? "indeterminate" : false} onCheckedChange={togglePage} disabled={!!bulkLoading} />
              Select this page
            </label>
            <ul className="md:hidden divide-y divide-border">
              {orders.map((o: SalesOrderDto) => {
                const due = Math.max(
                  0,
                  Number(o.outstanding ?? (Number(o.total_amount ?? 0) - Number(o.paid_amount ?? 0))),
                );
                return (
                  <li key={`m-${o.id}`} className="touch-press p-4 active:bg-muted/40 transition-colors">
                    <label className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                      <Checkbox checked={selectedIds.has(o.id)} onCheckedChange={() => toggleSelection(o.id)} disabled={!!bulkLoading} aria-label={`Select order ${o.code || o.id}`} />
                      Select order
                    </label>
                    <Link
                      to="/sales/$orderId"
                      params={{ orderId: String(o.id) }}
                      className="block"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-base font-semibold">
                              {o.customer_name ?? "—"}
                            </span>
                            <StatusBadge tone="info">
                              {o.order_type === "WalkIn" ? "Walk-in" : "Ad-hoc"}
                            </StatusBadge>
                            <StatusBadge tone={statusTone(o.status)}>
                              {o.status || "—"}
                            </StatusBadge>
                            {o.payment_status && (
                              <StatusBadge tone={paymentStatusTone(o.payment_status)}>
                                {o.payment_status}
                              </StatusBadge>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span className="font-mono">{o.code || `#${o.id}`}</span>
                            {o.mobile && <span>· {o.mobile}</span>}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                            <span>
                              {o.delivery_date
                                ? new Date(o.delivery_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
                                : o.order_type === "WalkIn"
                                  ? "Instant"
                                  : "—"}
                            </span>
                            {o.route && <span>· {o.route}</span>}
                            {o.delivery_boy && <span>· {o.delivery_boy}</span>}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-0.5 shrink-0">
                          <span className="text-base font-bold">
                      {fmtMoney(o.total_amount)}
                    </span>
                          {due > 0 ? (
                            <span className="text-[11px] text-warning">{fmtMoney(due)} due</span>
                          ) : (
                            <span className="text-[11px] text-success">Paid</span>
                          )}
                        </div>
                      </div>
                    </Link>
                    {canHardDelete && (
                      <div className="mt-3 flex justify-end border-t border-border pt-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={deleteM.isPending}
                          onClick={() => setDeleteTarget(o)}
                        >
                          {deleteM.isPending && deleteM.variables === o.id ? (
                            <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="mr-1 h-3.5 w-3.5" />
                          )}
                          Delete
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Desktop: table layout. */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="w-12 px-4 py-3">
                      <Checkbox checked={allSelected ? true : someSelected ? "indeterminate" : false} onCheckedChange={togglePage} disabled={!!bulkLoading} aria-label="Select all orders on this page" />
                    </th>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Delivery</th>
                    <th className="px-4 py-3">Boy</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {orders.map((o: SalesOrderDto) => {
                    const due = Math.max(
                      0,
                      Number(o.outstanding ?? (Number(o.total_amount ?? 0) - Number(o.paid_amount ?? 0))),
                    );
                    return (
                      <tr key={o.id} className={selectedIds.has(o.id) ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-muted/40"}>
                        <td className="px-4 py-3">
                          <Checkbox checked={selectedIds.has(o.id)} onCheckedChange={() => toggleSelection(o.id)} disabled={!!bulkLoading} aria-label={`Select order ${o.code || o.id}`} />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {o.code || `#${o.id}`}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge tone="info">
                            {o.order_type === "WalkIn" ? "Walk-in" : "Ad-hoc"}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold">
                            {o.customer_name ?? "—"}
                          </div>
                          {o.mobile && (
                            <div className="text-xs text-muted-foreground">
                              {o.mobile}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {o.delivery_date
                            ? new Date(o.delivery_date).toLocaleDateString(
                                "en-IN",
                                { day: "2-digit", month: "short" },
                              )
                            : o.order_type === "WalkIn"
                              ? "Instant"
                              : "—"}
                          {o.route && (
                            <div>{o.route}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {o.delivery_boy ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">
                          {fmtMoney(o.total_amount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {fmtMoney(o.paid_amount)}
                          {due > 0 && (
                            <div className="text-[10px] text-warning">
                              {fmtMoney(due)} due
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge tone={statusTone(o.status)}>
                            {o.status || "—"}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3">
                          {o.payment_status ? (
                            <StatusBadge tone={paymentStatusTone(o.payment_status)}>
                              {o.payment_status}
                            </StatusBadge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {canHardDelete && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                disabled={deleteM.isPending}
                                onClick={() => setDeleteTarget(o)}
                              >
                                {deleteM.isPending && deleteM.variables === o.id ? (
                                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                                )}
                                Delete
                              </Button>
                            )}
                            <Button
                              asChild
                              variant="ghost"
                              size="sm"
                              className="h-8"
                            >
                              <Link
                                to="/sales/$orderId"
                                params={{ orderId: String(o.id) }}
                              >
                                Open
                              </Link>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 text-xs text-muted-foreground">
              <span>
                Showing {rangeStart}-{rangeEnd} of {total} · Page {page} of {totalPages}
              </span>
              <PageSizeSelect value={pageSize} onChange={(size) => { setPageSize(size); setPage(1); }} />
          <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</Button>
                <span className="min-w-16 text-center font-medium text-foreground">
                  {page} / {totalPages}
                </span>
                <Button variant="outline" size="sm" disabled={page * pageSize >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </div>
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleteM.isPending) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">Delete sales order permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete this sales order? Related payments, order lines, and accounting postings will also be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteTarget && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm">
              <div className="font-semibold text-foreground">
                {deleteTarget.code || `#${deleteTarget.id}`}
              </div>
              <div className="text-muted-foreground">
                {deleteTarget.customer_name ?? "—"} · {fmtMoney(deleteTarget.total_amount)}
              </div>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteM.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                confirmDelete();
              }}
              disabled={deleteM.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteM.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminDashboardShell>
  );
}

export { todayIndiaISO } from "@/lib/utils";
