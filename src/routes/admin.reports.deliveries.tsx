import { PageSizeSelect } from "@/components/PageSizeSelect";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, ChevronDown } from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilterBar, initialFilterState, type FilterState } from "@/components/FilterBar";
import { ReportsTabBar } from "@/components/ReportsTabBar";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { localDateStr } from "@/lib/utils";

export const Route = createFileRoute("/admin/reports/deliveries")({
  head: () => ({ meta: [{ title: "Deliveries Report · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <DeliveriesReport />
    </RoleGuard>
  ),
});

function DeliveriesReport() {
  const { user } = useAuth();
  const [filters, setFilters] = useState<FilterState>(initialFilterState);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const reportQ = useQuery({
    queryKey: ["admin", "reports", "deliveries", {
      search: filters.search, status: filters.status,
      from: filters.range.from?.toISOString(), to: filters.range.to?.toISOString(), page, pageSize,
    }],
    queryFn: () => adminApi.deliveriesReport({
      search: filters.search || undefined,
      status: filters.status === "all" ? undefined : filters.status,
      from: filters.range.from ? localDateStr(filters.range.from) : undefined,
      to: filters.range.to ? localDateStr(filters.range.to) : undefined,
      page, page_size: pageSize,
    }),
  });

  const rows = reportQ.data?.items ?? [];
  const total = reportQ.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, (page - 1) * pageSize + rows.length);

  const deliveryTotals = rows.reduce(
    (acc, r) => { acc.stops += r.stops ?? 0; acc.qty += r.delivered_qty ?? 0; acc.amount += r.amount ?? 0; return acc; },
    { stops: 0, qty: 0, amount: 0 },
  );

  async function exportReport(fmt: "csv" | "xlsx" | "pdf") {
    try {
      await adminApi.downloadReportExport("deliveries", fmt, {
        from: filters.range.from ? localDateStr(filters.range.from) : undefined,
        to: filters.range.to ? localDateStr(filters.range.to) : undefined,
      });
      toast.success(`Exported as ${fmt.toUpperCase()}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Could not export ${fmt.toUpperCase()}`);
    }
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Deliveries"
      subtitle="Filter and export delivery records."
    >
      <ReportsTabBar />
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <FilterBar
          value={filters}
          onChange={(v) => { setFilters(v); setPage(1); }}
          searchPlaceholder="Search route, delivery boy…"
          statusOptions={[
            { value: "delivered", label: "Delivered" },
            { value: "skipped", label: "Skipped" },
            { value: "pending", label: "Pending" },
          ]}
          rightSlot={
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm">
                  <Download className="mr-1 h-4 w-4" /> Export <ChevronDown className="ml-1 h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => exportReport("csv")}>CSV (.csv)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportReport("xlsx")}>Excel (.xlsx)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportReport("pdf")}>PDF (.pdf)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          }
        />

        {/* Mobile: card list */}
        <ul className="md:hidden divide-y divide-border">
          {reportQ.isLoading ? (
            [0, 1, 2, 3].map((i) => (
              <li key={i} className="p-4"><Skeleton className="h-16 w-full rounded-xl" /></li>
            ))
          ) : rows.length === 0 ? (
            <li className="px-4 py-12 text-center text-sm text-muted-foreground">No deliveries match your filters.</li>
          ) : (
            rows.map((d, i) => (
              <li key={`${d.date}-${d.route ?? ""}-${d.delivery_boy ?? ""}-${i}`} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">{d.route ?? "—"}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{d.delivery_boy ?? "—"}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(d.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <div className="text-base font-bold text-success">
                      ₹{(d.amount ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                    </div>
                    <div className="text-xs text-muted-foreground">{d.stops} stops · {d.delivered_qty} qty</div>
                  </div>
                </div>
              </li>
            ))
          )}
          {rows.length > 0 && (
            <li className="px-4 py-3 bg-muted/30 flex items-center justify-between text-sm font-semibold">
              <span>Totals</span>
              <div className="text-right space-y-0.5">
                <div>₹{deliveryTotals.amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</div>
                <div className="text-xs font-normal text-muted-foreground">{deliveryTotals.stops} stops · {deliveryTotals.qty} qty</div>
              </div>
            </li>
          )}
        </ul>

        {/* Desktop: table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Delivery boy</th>
                <th className="px-4 py-3 text-right">Stops</th>
                <th className="px-4 py-3 text-right">Delivered qty</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {reportQ.isLoading ? (
                [0, 1, 2, 3].map((i) => (
                  <tr key={i}><td colSpan={6} className="px-4 py-3"><Skeleton className="h-8 w-full" /></td></tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-muted-foreground">No deliveries match your filters.</td></tr>
              ) : (
                rows.map((d, i) => (
                  <tr key={`${d.date}-${d.route ?? ""}-${d.delivery_boy ?? ""}-${i}`}>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(d.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                    </td>
                    <td className="px-4 py-3 font-semibold">{d.route ?? "—"}</td>
                    <td className="px-4 py-3">{d.delivery_boy ?? "—"}</td>
                    <td className="px-4 py-3 text-right">{d.stops}</td>
                    <td className="px-4 py-3 text-right">{d.delivered_qty}</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      ₹{(d.amount ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="bg-muted/30 text-sm font-semibold">
                <tr>
                  <td className="px-4 py-3" colSpan={3}>Totals</td>
                  <td className="px-4 py-3 text-right">{deliveryTotals.stops}</td>
                  <td className="px-4 py-3 text-right">{deliveryTotals.qty}</td>
                  <td className="px-4 py-3 text-right">₹{deliveryTotals.amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                </tr>
              </tfoot>
            )}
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
      </div>
    </AdminDashboardShell>
  );
}
