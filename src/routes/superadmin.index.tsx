import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, Users, Wallet, TrendingUp, Plus, MessageSquare } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { superAdminNav } from "@/lib/nav";
import { superadminApi } from "@/lib/api-superadmin";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/superadmin/")({
  head: () => ({
    meta: [
      { title: "Super Admin · SipTrack" },
      { name: "description", content: "Platform overview: admins, subscriptions and revenue." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["SuperAdmin"]}>
      <SuperAdminDashboard />
    </RoleGuard>
  ),
});

function SuperAdminDashboard() {
  const dashQ = useQuery({
    queryKey: ["superadmin", "dashboard"],
    queryFn: () => superadminApi.dashboard(),
  });
  const tenantsQ = useQuery({
    queryKey: ["superadmin", "tenants", { page: 1, page_size: 5 }],
    queryFn: () => superadminApi.listTenants({ page: 1, page_size: 5 }),
  });
  const openEnquiriesQ = useQuery({
    queryKey: ["superadmin", "enquiries", { status: "Open", page: 1, pageSize: 1 }],
    queryFn: () => superadminApi.listEnquiries({ status: "Open", page: 1, page_size: 1 }),
    staleTime: 60_000,
  });

  const d = dashQ.data;
  const tenants = tenantsQ.data?.items ?? [];
  const revenueSeries = d?.revenue_series ?? [];

  return (
    <DashboardShell
      roleLabel="Platform"
      roleSubtitle="Super Admin Console"
      items={superAdminNav}
      title="Platform overview"
      subtitle="Admins, subscriptions and revenue at a glance."
    >
      <div className="grid grid-cols-2 gap-3 md:gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Total admins" value={dashQ.isLoading ? "—" : String(d?.total_admins ?? 0)} icon={Building2} tone="primary" />
        <StatCard label="Active subscriptions" value={dashQ.isLoading ? "—" : String(d?.active_admins ?? 0)} icon={Wallet} tone="success" />
        <StatCard label="Platform users" value={dashQ.isLoading ? "—" : (d?.total_users_across_platform ?? 0).toLocaleString()} icon={Users} tone="accent" />
        <StatCard label="Monthly revenue" value={dashQ.isLoading ? "—" : `₹${(d?.mrr_inr ?? 0).toLocaleString()}`} icon={TrendingUp} tone="primary" />
        <Link to="/superadmin/contact-enquiries" className="block">
          <StatCard
            label="Open enquiries"
            value={openEnquiriesQ.isLoading ? "—" : String(openEnquiriesQ.data?.total ?? 0)}
            icon={MessageSquare}
            tone="warning"
          />
        </Link>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold">Revenue & subscriptions</h3>
              <p className="text-xs text-muted-foreground">Last 7 months</p>
            </div>
            <div className="flex gap-3 text-xs">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> Revenue</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" /> Subs</span>
            </div>
          </div>
          <div className="mt-4 h-72">
            {dashQ.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 10, right: 10, bottom: 0, left: -10 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.58 0.085 258)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="oklch(0.58 0.085 258)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="sub" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.74 0.07 200)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="oklch(0.74 0.07 200)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="oklch(0.92 0.012 235)" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} className="text-xs" />
                <YAxis tickLine={false} axisLine={false} className="text-xs" />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="revenue" stroke="oklch(0.58 0.085 258)" strokeWidth={2.5} fill="url(#rev)" />
                <Area type="monotone" dataKey="subs" stroke="oklch(0.74 0.07 200)" strokeWidth={2.5} fill="url(#sub)" />
              </AreaChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <h3 className="text-base font-semibold">Recent admins</h3>
          <ul className="mt-4 divide-y divide-border">
            {tenantsQ.isLoading && Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className="py-3"><Skeleton className="h-8 w-full" /></li>
            ))}
            {tenants.map((t) => (
              <li key={t.db_id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{t.company}</div>
                  <div className="truncate text-xs text-muted-foreground">{t.admin}</div>
                </div>
                <StatusBadge tone={t.status === "Active" ? "success" : t.status === "Trial" ? "info" : "danger"}>
                  {t.status ?? "—"}
                </StatusBadge>
              </li>
            ))}
            {!tenantsQ.isLoading && tenants.length === 0 && (
              <li className="py-6 text-center text-sm text-muted-foreground">No admins yet.</li>
            )}
          </ul>
          <Button asChild variant="ghost" className="mt-3 w-full">
            <Link to="/superadmin/tenants">View all tenants</Link>
          </Button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-border bg-card/50 p-5">
        <div>
          <h3 className="text-sm font-semibold">Onboard a new water company</h3>
          <p className="text-xs text-muted-foreground">Create an Admin account in under a minute.</p>
        </div>
        <Button asChild>
          <Link to="/superadmin/create"><Plus className="mr-1 h-4 w-4" /> Create Admin</Link>
        </Button>
      </div>
    </DashboardShell>
  );
}
