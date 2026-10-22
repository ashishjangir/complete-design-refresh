import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/DashboardShell";
import { Skeleton } from "@/components/ui/skeleton";
import { superAdminNav } from "@/lib/nav";
import { superadminApi } from "@/lib/api-superadmin";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/superadmin/reports")({
  head: () => ({ meta: [{ title: "Reports · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["SuperAdmin"]}>
      <ReportsPage />
    </RoleGuard>
  ),
});

function ReportsPage() {
  const growthQ = useQuery({
    queryKey: ["superadmin", "reports", "tenants-growth"],
    queryFn: () => superadminApi.tenantsGrowthReport(),
  });
  const revenueQ = useQuery({
    queryKey: ["superadmin", "reports", "revenue"],
    queryFn: () => superadminApi.revenueReport(),
  });

  return (
    <DashboardShell
      roleLabel="Platform"
      roleSubtitle="Super Admin Console"
      items={superAdminNav}
      title="Platform reports"
      subtitle="Subscription growth and revenue trends across all tenants."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <h3 className="text-base font-semibold">Subscription growth</h3>
          <p className="text-xs text-muted-foreground">New paying tenants per month</p>
          <div className="mt-4 h-80">
            {growthQ.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={growthQ.data ?? []}>
                  <CartesianGrid stroke="oklch(0.92 0.012 235)" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} className="text-xs" />
                  <YAxis tickLine={false} axisLine={false} className="text-xs" />
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="subs" fill="oklch(0.58 0.085 258)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <h3 className="text-base font-semibold">Monthly revenue</h3>
          <p className="text-xs text-muted-foreground">Recurring revenue across all tenants</p>
          <div className="mt-4 h-80">
            {revenueQ.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueQ.data ?? []}>
                  <CartesianGrid stroke="oklch(0.92 0.012 235)" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} className="text-xs" />
                  <YAxis tickLine={false} axisLine={false} className="text-xs" />
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="revenue" fill="oklch(0.74 0.07 200)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}