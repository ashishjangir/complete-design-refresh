// @ts-nocheck
import {
  getOutstandingReport,
  type OutstandingStatus,
  type OutstandingCustomer,
} from "@/lib/api-outstanding";
import { PaymentFormDialog } from "@/components/PaymentFormDialog";
import { PageSizeSelect } from "@/components/PageSizeSelect";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { toast } from "sonner";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TrendingUp, AlertCircle, Users, Search, X, RefreshCw, Loader2 } from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { ReportsTabBar } from "@/components/ReportsTabBar";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/admin/reports/outstanding")({
  head: () => ({ meta: [{ title: "Outstanding · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <OutstandingReport />
    </RoleGuard>
  ),
});

function OutstandingReport() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [outSearch, setOutSearch] = useState("");
  const [params, setParams] = useState({
    status: "all" as OutstandingStatus,
    search: "",
    route_id: undefined as number | undefined,
    page: 1,
    page_size: 20,
  });
  const outFilter = params.status;
  useEffect(() => {
    const timer = window.setTimeout(
      () =>
        setParams((p) =>
          p.search === outSearch.trim() ? p : { ...p, search: outSearch.trim(), page: 1 },
        ),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [outSearch]);
  const pendingSearch = outSearch.trim() !== params.search;
  const customersQ = useQuery({
    queryKey: ["admin", "reports", "outstanding", params],
    queryFn: ({ signal }) => getOutstandingReport(params, signal),
    enabled: !pendingSearch,
    retry: false,
  });
  const routesQ = useQuery({
    queryKey: ["admin", "lookups", "routes"],
    queryFn: () => adminApi.routeLookups(),
    staleTime: 300_000,
  });
  const data = customersQ.data;
  const outstandingList = data?.items ?? [];
  const page = data?.page ?? params.page;
  const pageSize = data?.page_size ?? params.page_size;
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const loading = customersQ.isLoading || pendingSearch;
  const outStats = data?.summary;
  const money = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(value);
  function collect(c: OutstandingCustomer) {
    return (
      c.status === "Owing" && (
        <PaymentFormDialog
          title="New transaction"
          customers={[{ value: c.customer_code, label: c.customer_name }]}
          initialValues={{
            customer_id: c.customer_code,
            customer_name: c.customer_name,
            direction: "Received",
          }}
          trigger={
            <Button size="sm" className="h-7 px-2 text-xs">
              Collect
            </Button>
          }
          onSubmit={async (body) => {
            try {
              await adminApi.createPayment(body);
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Unable to record payment");
              throw e;
            }
            toast.success("Payment recorded");
            await Promise.all(
              [
                ["admin", "reports"],
                ["admin", "payments"],
                ["admin", "customers"],
                ["admin", "customer"],
                ["admin", "sales"],
                ["admin", "invoices"],
                ["admin", "dashboard"],
                ["deliveryboy", "sales"],
              ].map((queryKey) => qc.invalidateQueries({ queryKey })),
            );
          }}
        />
      )
    );
  }

  function openLedgerFor(customerId: string) {
    navigate({ to: "/admin/reports/ledger", search: { customer: customerId } });
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Outstanding"
      subtitle="Customer balances and advance payments."
    >
      <ReportsTabBar />
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        {loading ? (
          <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : outStats && !customersQ.isError ? (
          <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-3">
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-muted-foreground">
                <AlertCircle className="h-3.5 w-3.5" /> Total Outstanding
              </div>
              <div className="mt-1.5 break-words text-2xl font-bold text-destructive">
                ₹{outStats.total_outstanding.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                Across {outStats.owing_customers} customer
                {outStats.owing_customers !== 1 ? "s" : ""}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-muted-foreground">
                <TrendingUp className="h-3.5 w-3.5" /> Total Advance
              </div>
              <div className="mt-1.5 break-words text-2xl font-bold text-success">
                ₹{outStats.total_advance.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                Across {outStats.advance_customers} customer
                {outStats.advance_customers !== 1 ? "s" : ""}
              </div>
            </div>
            <div className="col-span-2 lg:col-span-1 rounded-xl border border-border bg-muted/30 p-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-muted-foreground">
                <Users className="h-3.5 w-3.5" /> Total Customers
              </div>
              <div className="mt-1.5 break-words text-2xl font-bold">
                {outStats.total_customers}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {outStats.settled_customers} cleared / settled
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 pb-3">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={outSearch}
              onChange={(e) => setOutSearch(e.target.value)}
              placeholder="Search customer, phone, route…"
              className="h-8 pl-9 text-sm bg-secondary border-transparent"
            />
            {outSearch && (
              <button
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setOutSearch("")}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {(["all", "owing", "advance", "settled"] as const).map((f) => (
              <Button
                key={f}
                size="sm"
                variant={outFilter === f ? "default" : "outline"}
                className="h-8 capitalize"
                onClick={() => setParams((p) => ({ ...p, status: f, page: 1 }))}
              >
                {f === "owing"
                  ? "Owing"
                  : f === "advance"
                    ? "Advance"
                    : f === "settled"
                      ? "Settled"
                      : "All"}
              </Button>
            ))}
          </div>
          <Select
            value={String(params.route_id ?? "all")}
            onValueChange={(v) =>
              setParams((p) => ({ ...p, route_id: v === "all" ? undefined : Number(v), page: 1 }))
            }
          >
            <SelectTrigger aria-label="Filter by route" className="h-8 w-40">
              <SelectValue placeholder="All routes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All routes</SelectItem>
              {routesQ.data?.map((r) => (
                <SelectItem key={r.id} value={String(r.id)}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            aria-label="Refresh report"
            disabled={customersQ.isFetching || pendingSearch}
            onClick={() => customersQ.refetch()}
          >
            {customersQ.isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
          <span className="text-xs text-muted-foreground ml-auto">
            {total} result{total !== 1 ? "s" : ""}
          </span>
        </div>

        {customersQ.isError && !pendingSearch ? (
          <div role="alert" className="p-8 text-center text-sm text-destructive">
            {customersQ.error.message}
            <Button
              variant="outline"
              size="sm"
              className="ml-2"
              onClick={() => customersQ.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : (
          <>
            {/* Mobile: card list */}
            <ul className="md:hidden divide-y divide-border">
              {loading ? (
                [0, 1, 2, 3].map((i) => (
                  <li key={i} className="p-4">
                    <Skeleton className="h-16 w-full rounded-xl" />
                  </li>
                ))
              ) : outstandingList.length === 0 ? (
                <li className="px-4 py-14 text-center text-sm text-muted-foreground">
                  No customers match this filter.
                </li>
              ) : (
                outstandingList.map((c, idx) => {
                  const cid = c.customer_code;
                  const isOwing = c.status === "Owing";
                  const isAdvance = c.status === "Advance";
                  return (
                    <li key={c.customer_id} className="p-4 active:bg-muted/40 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-muted-foreground w-5 shrink-0">
                              #{(page - 1) * pageSize + idx + 1}
                            </span>
                            <span className="break-words font-semibold text-sm">
                              {c.customer_name}
                            </span>
                            {c.route && <StatusBadge tone="info">{c.route}</StatusBadge>}
                          </div>
                          <div className="mt-0.5 ml-7 text-xs text-muted-foreground">
                            {c.customer_code} · {c.phone ?? "—"}
                          </div>
                          <div className="mt-0.5 ml-7 break-words text-xs text-muted-foreground">
                            {c.area ?? "—"} / {c.route ?? "—"}
                          </div>
                        </div>
                        <div className="min-w-0 max-w-[48%] text-right">
                          <div
                            className={`break-all text-base font-bold ${isOwing ? "text-destructive" : isAdvance ? "text-success" : "text-muted-foreground"}`}
                          >
                            {money(isOwing ? c.outstanding : isAdvance ? c.advance : 0)}
                          </div>
                          <div
                            className={`text-[10px] font-semibold ${isOwing ? "text-destructive" : isAdvance ? "text-success" : "text-muted-foreground"}`}
                          >
                            {c.status}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1 justify-end">
                            {collect(c)}
                            <Button asChild size="sm" variant="ghost" className="h-6 px-2 text-xs">
                              <Link to="/admin/customers/$customerId" params={{ customerId: cid }}>
                                Profile
                              </Link>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 px-2 text-xs"
                              onClick={() => openLedgerFor(cid)}
                            >
                              Ledger
                            </Button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>

            {/* Desktop: ranked table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 w-10">#</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Area / Route</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3 text-right">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loading ? (
                    [0, 1, 2, 3, 4].map((i) => (
                      <tr key={i}>
                        <td colSpan={7} className="px-4 py-3">
                          <Skeleton className="h-8 w-full" />
                        </td>
                      </tr>
                    ))
                  ) : outstandingList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-14 text-center text-muted-foreground">
                        No customers match this filter.
                      </td>
                    </tr>
                  ) : (
                    outstandingList.map((c, idx) => {
                      const cid = c.customer_code;
                      const isOwing = c.status === "Owing";
                      const isAdvance = c.status === "Advance";
                      return (
                        <tr key={c.customer_id} className="hover:bg-muted/20 transition-colors">
                          <td className="px-4 py-3 text-xs font-bold text-muted-foreground">
                            {(page - 1) * pageSize + idx + 1}
                          </td>
                          <td className="max-w-64 break-words px-4 py-3 font-semibold">
                            {c.customer_name ?? "—"}
                            <div className="text-xs font-normal text-muted-foreground">
                              {c.customer_code}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{c.phone ?? "—"}</td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {c.area ?? "—"} / {c.route ?? "—"}
                          </td>
                          <td
                            className={`px-4 py-3 text-right text-base font-bold ${isOwing ? "text-destructive" : isAdvance ? "text-success" : "text-muted-foreground"}`}
                          >
                            {money(isOwing ? c.outstanding : isAdvance ? c.advance : 0)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <StatusBadge
                              tone={isOwing ? "danger" : isAdvance ? "success" : "muted"}
                            >
                              {c.status}
                            </StatusBadge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {collect(c)}
                              <Button
                                asChild
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs"
                                title="View profile"
                              >
                                <Link
                                  to="/admin/customers/$customerId"
                                  params={{ customerId: cid }}
                                >
                                  Profile
                                </Link>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs"
                                onClick={() => openLedgerFor(cid)}
                                title="View ledger"
                              >
                                Ledger
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {!loading && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 text-xs text-muted-foreground">
                <span>
                  Showing {outstandingList.length ? (page - 1) * pageSize + 1 : 0}-
                  {outstandingList.length ? (page - 1) * pageSize + outstandingList.length : 0} of{" "}
                  {total}
                </span>
                <PageSizeSelect
                  value={pageSize}
                  options={[...new Set([10, 20, 25, 50, 100, pageSize])].sort((a, b) => a - b)}
                  onChange={(page_size) => setParams((p) => ({ ...p, page_size, page: 1 }))}
                />
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1 || customersQ.isFetching}
                    onClick={() =>
                      setParams((p) => ({ ...p, page: page - 1, page_size: pageSize }))
                    }
                  >
                    Prev
                  </Button>
                  <span>
                    {page} / {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page * pageSize >= total || customersQ.isFetching}
                    onClick={() =>
                      setParams((p) => ({ ...p, page: page + 1, page_size: pageSize }))
                    }
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AdminDashboardShell>
  );
}
