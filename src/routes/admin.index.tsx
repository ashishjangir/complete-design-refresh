import { createFileRoute, Link } from "@tanstack/react-router";
import { PageSizeSelect } from "@/components/PageSizeSelect";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  IndianRupee,
  MapPin,
  Plus,
  Receipt,
  ShoppingBag,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import { RegenerateStopsButton } from "@/components/RegenerateStopsButton";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Admin Dashboard · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <AdminDashboard />
    </RoleGuard>
  ),
});

function AdminDashboard() {
  const { user } = useAuth();
  const [recentPage, setRecentPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => adminApi.dashboard(),
  });
  const { data: profile } = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => adminApi.profile(),
    staleTime: 5 * 60_000,
  });
  const bulkMonthlyEnabled = profile?.bulk_monthly_delivery_enabled === true;

  const firstName = (user?.full_name ?? "Admin").split(" ")[0];
  const pendingStops = data?.pending_stops ?? 0;
  const monthOutstanding = data?.month_outstanding ?? 0;
  const todayCollection = data?.today_collection ?? 0;
  const recentDeliveries = data?.recent_deliveries ?? [];
  const [recentPageSize, setRecentPageSize] = useState(5);
  const recentTotalPages = Math.max(1, Math.ceil(recentDeliveries.length / recentPageSize));
  const safeRecentPage = Math.min(recentPage, recentTotalPages);
  const pagedRecentDeliveries = useMemo(
    () => recentDeliveries.slice((safeRecentPage - 1) * recentPageSize, safeRecentPage * recentPageSize),
    [recentDeliveries, safeRecentPage, recentPageSize],
  );
  const recentSpacerRows = Math.max(0, recentPageSize - pagedRecentDeliveries.length);

  useEffect(() => {
    if (recentPage > recentTotalPages) setRecentPage(recentTotalPages);
  }, [recentPage, recentTotalPages]);

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title={`Good day, ${firstName}`}
      subtitle="Daily delivery, billing, and collection snapshot."
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-4">
        {isLoading ? (
          <>
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
          </>
        ) : (
          <>
            <StatCard label="Customers" value={String(data?.total_customers ?? 0)} delta={`${data?.active_routes ?? 0} active routes`} icon={Users} tone="primary" />
            <StatCard label="Deliveries today" value={String(data?.today_deliveries ?? 0)} delta={`${pendingStops} pending`} icon={Truck} tone={pendingStops > 0 ? "warning" : "success"} />
            <StatCard label="To collect" value={`₹${monthOutstanding.toLocaleString("en-IN")}`} delta="Monthly outstanding" trend="down" icon={Wallet} tone="warning" />
            <StatCard label="Collected today" value={`₹${todayCollection.toLocaleString("en-IN")}`} delta="Received" icon={IndianRupee} tone="accent" />
          </>
        )}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <QuickAction to="/admin/customers" label="Add customer" icon={Plus} primary />
        <QuickAction to="/sales/new" label="New sale" icon={ShoppingBag} />
        <QuickAction to="/admin/payments" label="Record payment" icon={CreditCard} />
        <QuickAction to="/admin/invoices" label="Invoices" icon={Receipt} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-warning" />
            <h3 className="text-base font-semibold">Needs attention</h3>
          </div>
          <div className="mt-4 grid gap-3">
            <AttentionRow
              icon={Truck}
              label="Pending stops"
              value={String(pendingStops)}
              to="/delivery/queue"
              tone={pendingStops > 0 ? "warning" : "success"}
            />
            <AttentionRow
              icon={IndianRupee}
              label="Outstanding"
              value={`₹${monthOutstanding.toLocaleString("en-IN")}`}
              to="/admin/reports/outstanding"
              tone={monthOutstanding > 0 ? "warning" : "success"}
            />
            <AttentionRow
              icon={MapPin}
              label="Routes"
              value={String(data?.active_routes ?? 0)}
              to="/admin/routes"
              tone="muted"
            />
          </div>
          {!bulkMonthlyEnabled && (
            <div className="mt-4 border-t border-border pt-4">
              <RegenerateStopsButton />
            </div>
          )}
        </section>

        <div className="flex min-h-[456px] flex-col rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold">Recent deliveries</h3>
              <p className="text-xs text-muted-foreground">
                Showing {recentDeliveries.length === 0 ? 0 : (safeRecentPage - 1) * recentPageSize + 1}
                -{Math.min(safeRecentPage * recentPageSize, recentDeliveries.length)} of {recentDeliveries.length}
              </p>
            </div>
            <Button asChild size="sm" variant="ghost">
              <Link to="/admin/reports/deliveries">View report</Link>
            </Button>
          </div>
          <div className="mt-4 h-[310px] overflow-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="hidden md:table-cell py-2 pr-3">Delivery boy</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  Array.from({ length: recentPageSize }).map((_, i) => (
                    <tr key={i} className="h-[58px]">
                      <td colSpan={5} className="py-3">
                        <Skeleton className="h-8 w-full rounded-lg" />
                      </td>
                    </tr>
                  ))
                ) : pagedRecentDeliveries.map((d) => (
                  <tr key={d.id ?? `${d.customer_id}-${d.date}`}>
                    <td className="py-3 pr-3 whitespace-nowrap text-muted-foreground text-xs">
                      {d.date
                        ? new Date(d.date).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold leading-tight">{d.customer}</div>
                      {d.id && (
                        <div className="font-mono text-[10px] text-muted-foreground mt-0.5">{d.id}</div>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-muted-foreground hidden md:table-cell">{d.boy}</td>
                    <td className="py-3 pr-3 text-right">{d.qty}</td>
                    <td className="py-3">
                      <StatusBadge tone={d.status?.toLowerCase() === "delivered" ? "success" : "warning"}>
                        {d.status}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
                {recentDeliveries.length === 0 && !isLoading && (
                  <tr className="h-[290px]"><td colSpan={5} className="py-8 text-center text-muted-foreground">No recent deliveries.</td></tr>
                )}
                {recentDeliveries.length > 0 && recentSpacerRows > 0 && !isLoading && (
                  Array.from({ length: recentSpacerRows }).map((_, i) => (
                    <tr key={`spacer-${i}`} className="h-[58px]">
                      <td colSpan={5}>&nbsp;</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
            <span>Page {safeRecentPage} of {recentTotalPages}</span>
            <PageSizeSelect value={recentPageSize} options={[5, 10, 25, 50, 100]} onChange={(size) => { setRecentPageSize(size); setRecentPage(1); }} />
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={safeRecentPage <= 1}
                onClick={() => setRecentPage((p) => Math.max(1, p - 1))}
                aria-label="Previous recent deliveries page"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={safeRecentPage >= recentTotalPages}
                onClick={() => setRecentPage((p) => Math.min(recentTotalPages, p + 1))}
                aria-label="Next recent deliveries page"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SecondaryAction to="/admin/bulk-delivery" label="Monthly invoice" icon={CalendarCheck2} />
        <SecondaryAction to="/admin/reports/outstanding" label="Outstanding report" icon={FileText} />
        <SecondaryAction to="/admin/products" label="Products" icon={ShoppingBag} />
        <SecondaryAction to="/admin/delivery-boys" label="Delivery boys" icon={Truck} />
      </div>
    </AdminDashboardShell>
  );
}

function QuickAction({
  to,
  label,
  icon: Icon,
  primary,
}: {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  primary?: boolean;
}) {
  return (
    <Button asChild variant={primary ? "default" : "outline"} className="h-12 justify-start rounded-xl">
      <Link to={to}>
        <Icon className="mr-2 h-4 w-4" />
        {label}
      </Link>
    </Button>
  );
}

function AttentionRow({
  icon: Icon,
  label,
  value,
  to,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  to: string;
  tone: "warning" | "success" | "muted";
}) {
  const toneClass =
    tone === "warning"
      ? "text-warning"
      : tone === "success"
        ? "text-success"
        : "text-muted-foreground";
  return (
    <Link
      to={to}
      className="flex items-center justify-between rounded-xl border border-border bg-background/50 px-4 py-3 text-sm transition-colors hover:bg-secondary"
    >
      <span className="inline-flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4" />
        {label}
      </span>
      <span className={`font-semibold ${toneClass}`}>{value}</span>
    </Link>
  );
}

function SecondaryAction({
  to,
  label,
  icon: Icon,
}: {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium shadow-[var(--shadow-soft)] transition-colors hover:bg-secondary"
    >
      <Icon className="h-4 w-4 text-muted-foreground" />
      {label}
    </Link>
  );
}
