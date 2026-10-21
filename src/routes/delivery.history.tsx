import { PageSizeSelect } from "@/components/PageSizeSelect";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { FilterBar, initialFilterState, type FilterState } from "@/components/FilterBar";
import { deliveryNav } from "@/lib/nav";
import { deliveryApi } from "@/lib/api-delivery";
import { RoleGuard } from "@/components/RoleGuard";
import { TrialExpiredBanner } from "@/components/TrialExpiredBanner";
import { localDateStr } from "@/lib/utils";

export const Route = createFileRoute("/delivery/history")({
  head: () => ({ meta: [{ title: "History · SipTrack Delivery" }] }),
  component: () => (
    <RoleGuard allow={["DeliveryBoy"]}>
      <HistoryPage />
    </RoleGuard>
  ),
});

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function fmtMoney(n: number) {
  return `₹${Number(n ?? 0).toLocaleString("en-IN")}`;
}

function HistoryPage() {
  const [filters, setFilters] = useState<FilterState>(initialFilterState);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fromIso = filters.range.from ? localDateStr(filters.range.from) : undefined;
  const toIso = filters.range.to ? localDateStr(filters.range.to) : undefined;

  const historyQ = useQuery({
    queryKey: ["delivery", "history", { search: filters.search, status: filters.status, from: fromIso, to: toIso, page, pageSize }],
    queryFn: () => deliveryApi.history({
      search: filters.search || undefined,
      status: filters.status === "all" ? undefined : filters.status,
      from: fromIso,
      to: toIso,
      page,
      page_size: pageSize,
    }),
  });

  const items = historyQ.data?.items ?? [];
  const total = historyQ.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, (page - 1) * pageSize + items.length);

  return (
    <DashboardShell
      roleLabel="Field Operations"
      roleSubtitle="Delivery Console"
      items={deliveryNav}
      title="Delivery history"
      subtitle={`${total} completed and skipped stops`}
    >
      <TrialExpiredBanner />
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <FilterBar
          value={filters}
          onChange={(v) => { setFilters(v); setPage(1); }}
          searchPlaceholder="Search order or customer…"
          statusOptions={[
            { value: "Delivered", label: "Delivered" },
            { value: "Skipped", label: "Skipped" },
          ]}
        />
        <ul className="divide-y divide-border">
          {historyQ.isLoading ? (
            [0, 1, 2, 3, 4].map((i) => (
              <li key={i} className="p-4"><Skeleton className="h-10 w-full" /></li>
            ))
          ) : items.length === 0 ? (
            <li className="px-4 py-12 text-center text-sm text-muted-foreground">
              No deliveries match your filters.
            </li>
          ) : (
            items.map((d) => {
              const status = (d.status ?? "").toLowerCase();
              const tone = status === "skipped" ? "warning" : "success";
              return (
                <li
                  key={d.id ?? `${d.customer_id}-${d.date}`}
                  className="touch-press flex items-center gap-4 p-4 active:bg-muted/40 transition-colors"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-xs font-mono font-semibold text-primary md:h-10 md:w-10">
                    {(d.id ?? "").toString().slice(-3) || "—"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-base font-semibold md:text-sm">{d.customer ?? "—"}</div>
                    <div className="text-xs text-muted-foreground">
                      {d.qty} × {d.product ?? "—"} · {fmtDate(d.date)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-right">
                    <div className="text-base font-bold md:text-sm md:font-semibold">{fmtMoney(d.amount)}</div>
                    <StatusBadge tone={tone}>{d.status ?? "—"}</StatusBadge>
                  </div>
                </li>
              );
            })
          )}
        </ul>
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
    </DashboardShell>
  );
}
