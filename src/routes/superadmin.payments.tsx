// @ts-nocheck
import { PageSizeSelect } from "@/components/PageSizeSelect";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, CalendarIcon, Wallet, TrendingUp, Clock, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/DashboardShell";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, localDateStr } from "@/lib/utils";
import { FilterBar, initialFilterState, type FilterState } from "@/components/FilterBar";
import { superAdminNav } from "@/lib/nav";
import { superadminApi } from "@/lib/api-superadmin";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/superadmin/payments")({
  head: () => ({
    meta: [
      { title: "Subscription Payments · SipTrack" },
      { name: "description", content: "Track admin subscription payments, billing periods and dues." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["SuperAdmin"]}>
      <PaymentsPage />
    </RoleGuard>
  ),
});

const PLAN_PRICES: Record<string, number> = { trial: 0, starter: 999, growth: 2499, scale: 5999 };

function toISO(d: Date) { return localDateStr(d); }

function PaymentsPage() {
  const qc = useQueryClient();
  const [filters, setFilters] = useState<FilterState>(initialFilterState);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const paymentsQ = useQuery({
    queryKey: ["superadmin", "subscription-payments", { search: filters.search, status: filters.status, page, pageSize }],
    queryFn: () => superadminApi.listSubscriptionPayments({
      search: filters.search || undefined,
      status: filters.status === "all" ? undefined : filters.status,
      page, page_size: pageSize,
    }),
  });
  const tenantsQ = useQuery({
    queryKey: ["superadmin", "tenants", "lookup"],
    queryFn: () => superadminApi.listTenants({ page: 1, page_size: 200 }),
  });
  const dashQ = useQuery({
    queryKey: ["superadmin", "dashboard"],
    queryFn: () => superadminApi.dashboard(),
  });

  const items = paymentsQ.data?.items ?? [];
  const total = paymentsQ.data?.total ?? 0;
  const tenants = tenantsQ.data?.items ?? [];

  const totals = useMemo(() => {
    const collected = items.filter((i) => (i.status ?? "").toLowerCase() === "paid").reduce((s, i) => s + i.amount, 0);
    const pending = items.filter((i) => (i.status ?? "").toLowerCase() === "pending").reduce((s, i) => s + i.amount, 0);
    const paidCount = items.filter((i) => (i.status ?? "").toLowerCase() === "paid").length;
    const expiringSoon = (dashQ.data?.expired_admins ?? 0);
    return { collected, pending, paidCount, expiringSoon };
  }, [items, dashQ.data]);

  // Form state
  const [open, setOpen] = useState(false);
  const [tenantId, setTenantId] = useState<string>("");
  const [planCode, setPlanCode] = useState<string>("growth");
  const [amount, setAmount] = useState<number>(2499);
  const [mode, setMode] = useState<string>("UPI");
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState<Date>(new Date());
  const [periodStart, setPeriodStart] = useState<Date>(new Date());
  const [periodEnd, setPeriodEnd] = useState<Date>(() => {
    const d = new Date(); d.setFullYear(d.getFullYear() + 1); return d;
  });

  function applyPlan(next: string) {
    setPlanCode(next);
    if (PLAN_PRICES[next] !== undefined) setAmount(PLAN_PRICES[next]);
  }
  function resetForm() {
    setTenantId(""); setPlanCode("growth"); setAmount(2499); setMode("UPI"); setReference("");
    setPaidOn(new Date()); setPeriodStart(new Date());
    const e = new Date(); e.setFullYear(e.getFullYear() + 1); setPeriodEnd(e);
  }

  const createM = useMutation({
    mutationFn: () => superadminApi.createSubscriptionPayment({
      tenant_id: Number(tenantId),
      plan_code: planCode,
      amount: Number(amount) || 0,
      mode,
      reference: reference || undefined,
      paid_on: toISO(paidOn),
      period_start: toISO(periodStart),
      period_end: toISO(periodEnd),
      status: "Paid",
    }),
    onSuccess: () => {
      toast.success("Payment recorded");
      qc.invalidateQueries({ queryKey: ["superadmin", "subscription-payments"] });
      qc.invalidateQueries({ queryKey: ["superadmin", "dashboard"] });
      setOpen(false); resetForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function handleRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantId) { toast.error("Select a tenant"); return; }
    if (periodEnd <= periodStart) { toast.error("Period end must be after period start"); return; }
    createM.mutate();
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, (page - 1) * pageSize + items.length);

  return (
    <DashboardShell
      roleLabel="Platform"
      roleSubtitle="Super Admin Console"
      items={superAdminNav}
      title="Subscription Payments"
      subtitle="Record and track payments collected from admin tenants."
    >
      <div className="grid grid-cols-2 gap-3 md:gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected (page)" value={`₹${totals.collected.toLocaleString()}`} icon={Wallet} tone="success" />
        <StatCard label="Pending (page)" value={`₹${totals.pending.toLocaleString()}`} icon={Clock} tone="primary" />
        <StatCard label="Paid invoices (page)" value={String(totals.paidCount)} icon={CheckCircle2} tone="accent" />
        <StatCard label="Expired admins" value={String(totals.expiringSoon)} icon={TrendingUp} tone="primary" />
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <FilterBar
          value={filters}
          onChange={(f) => { setFilters(f); setPage(1); }}
          searchPlaceholder="Search company, plan, reference…"
          statusOptions={[
            { value: "Paid", label: "Paid" },
            { value: "Pending", label: "Pending" },
            { value: "Failed", label: "Failed" },
          ]}
          rightSlot={
            <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm(); }}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="mr-1 h-4 w-4" /> Record payment</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleRecord}>
                  <DialogHeader>
                    <DialogTitle>Record subscription payment</DialogTitle>
                    <DialogDescription>Log a payment received from an admin tenant.</DialogDescription>
                  </DialogHeader>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Admin / Company</Label>
                      <Select value={tenantId} onValueChange={setTenantId}>
                        <SelectTrigger><SelectValue placeholder="Select tenant…" /></SelectTrigger>
                        <SelectContent>
                          {tenants.map((t) => (
                            <SelectItem key={t.db_id} value={String(t.db_id)}>{t.company}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Plan</Label>
                      <Select value={planCode} onValueChange={applyPlan}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.keys(PLAN_PRICES).map((p) => (
                            <SelectItem key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Amount (₹)</Label>
                      <Input type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value))} required />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Payment mode</Label>
                      <Select value={mode} onValueChange={setMode}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="UPI">UPI</SelectItem>
                          <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                          <SelectItem value="Card">Card</SelectItem>
                          <SelectItem value="Cash">Cash</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Reference (optional)</Label>
                      <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UPI/REF/1234" />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Paid on</Label>
                      <DateField date={paidOn} onChange={(d) => d && setPaidOn(d)} />
                    </div>
                    <div className="space-y-1.5" />
                    <div className="space-y-1.5">
                      <Label>Period start</Label>
                      <DateField date={periodStart} onChange={(d) => d && setPeriodStart(d)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Period end</Label>
                      <DateField date={periodEnd} onChange={(d) => d && setPeriodEnd(d)} fromDate={periodStart} />
                    </div>
                  </div>

                  <DialogFooter className="mt-6">
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit" disabled={createM.isPending}>
                      {createM.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                      Save payment
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          }
        />

        <div className="md:hidden divide-y divide-border">
          {paymentsQ.isLoading && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-4"><Skeleton className="h-20 w-full" /></div>
          ))}
          {items.map((p) => {
            const s = (p.status ?? "").toLowerCase();
            return (
              <div key={p.db_id} className="touch-press p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-base font-semibold leading-tight">{p.company}</div>
                    <div className="truncate text-xs text-muted-foreground mt-0.5 font-mono">{p.id}</div>
                  </div>
                  <StatusBadge tone={s === "paid" ? "success" : s === "pending" ? "info" : "danger"}>
                    {p.status ?? "—"}
                  </StatusBadge>
                </div>
                <div className="flex items-baseline justify-between">
                  <div className="text-lg font-bold">₹{p.amount.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">{p.plan}</div>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <div>
                    <div className="text-muted-foreground">Mode</div>
                    <div className="font-medium truncate">{p.mode}{p.reference ? ` · ${p.reference}` : ""}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Paid on</div>
                    <div className="font-medium">{p.paid_on?.slice(0,10) ?? "—"}</div>
                  </div>
                </div>
              </div>
            );
          })}
          {!paymentsQ.isLoading && items.length === 0 && (
            <div className="px-4 py-12 text-center text-sm text-muted-foreground">No payments match your filters.</div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Receipt</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3 hidden md:table-cell">Plan</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3 hidden lg:table-cell">Mode</th>
                <th className="px-4 py-3 hidden lg:table-cell">Paid on</th>
                <th className="px-4 py-3 hidden xl:table-cell">Period</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paymentsQ.isLoading && Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}><td colSpan={8} className="px-4 py-3"><Skeleton className="h-6 w-full" /></td></tr>
              ))}
              {items.map((p) => (
                <tr key={p.db_id} className="transition-colors hover:bg-muted/30">
                  <td className="px-4 py-3 font-mono text-xs">{p.id}</td>
                  <td className="px-4 py-3 font-semibold">{p.company}</td>
                  <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{p.plan}</td>
                  <td className="px-4 py-3 font-semibold">₹{p.amount.toLocaleString()}</td>
                  <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">
                    {p.mode}
                    {p.reference && <div className="text-xs">{p.reference}</div>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">{p.paid_on?.slice(0,10)}</td>
                  <td className="px-4 py-3 text-muted-foreground hidden xl:table-cell">
                    {p.period_start?.slice(0,10)} → {p.period_end?.slice(0,10)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={(p.status ?? "").toLowerCase() === "paid" ? "success" : (p.status ?? "").toLowerCase() === "pending" ? "info" : "danger"}>
                      {p.status ?? "—"}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
              {!paymentsQ.isLoading && items.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">No payments match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 text-xs text-muted-foreground">
          <span>
            Showing {rangeStart}-{rangeEnd} of {total} · Page {page} of {totalPages}
          </span>
          <PageSizeSelect value={pageSize} onChange={(size) => { setPageSize(size); setPage(1); }} />
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page<=1} onClick={() => setPage((p) => p-1)}>Prev</Button>
            <span className="min-w-16 text-center font-medium text-foreground">
              {page} / {totalPages}
            </span>
            <Button variant="outline" size="sm" disabled={page>=totalPages} onClick={() => setPage((p) => p+1)}>Next</Button>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

function DateField({
  date, onChange, fromDate,
}: {
  date: Date | undefined;
  onChange: (d: Date | undefined) => void;
  fromDate?: Date;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" type="button"
          className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground")}>
          <CalendarIcon className="mr-2 h-4 w-4" />
          {date ? format(date, "PPP") : <span>Pick a date</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={date} onSelect={onChange}
          disabled={fromDate ? (d) => d <= fromDate : undefined}
          initialFocus className={cn("p-3 pointer-events-auto")} />
      </PopoverContent>
    </Popover>
  );
}
