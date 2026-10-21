import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Phone, MapPin, Wallet, AlertTriangle, IndianRupee, BookOpen, RefreshCw, Send, FileDown, Eye, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";

import { DateInput } from "@/components/ui/date-input";
import { format, startOfMonth } from "date-fns";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CustomerSubscriptions } from "@/components/CustomerSubscriptions";
import { RegenerateStopsButton } from "@/components/RegenerateStopsButton";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import { RoleGuard } from "@/components/RoleGuard";
import { printLedgerPdf } from "@/lib/utils";
import { getStatementWhatsappUrl } from "@/lib/whatsapp-templates";

export const Route = createFileRoute("/admin/customers/$customerId")({
  head: () => ({ meta: [{ title: "Customer · SipTrack" }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
  }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <CustomerDetail />
    </RoleGuard>
  ),
});

function balanceClass(type: string) {
  if (type === "Dr") return "text-destructive";
  if (type === "Cr") return "text-success";
  return "text-foreground";
}

function entryTypeLabel(type: string) {
  switch (type) {
    case "Opening": return "Opening";
    case "Invoice": return "Invoice";
    case "Receipt": return "Receipt";
    case "PaymentPaid": return "Paid Out";
    case "SalesOrder": return "Sales Order";
    case "SalesOrderReceipt": return "Sales Receipt";
    default: return type;
  }
}

function entryTypeTone(type: string): "info" | "success" | "warning" | "danger" | "muted" {
  switch (type) {
    case "Receipt":
    case "SalesOrderReceipt": return "success";
    case "Invoice":
    case "SalesOrder": return "warning";
    case "PaymentPaid": return "danger";
    case "Opening": return "info";
    default: return "muted";
  }
}

function CustomerDetail() {
  const { customerId } = Route.useParams();
  const { tab: tabParam } = Route.useSearch();
  const { user } = useAuth();

  const [tab, setTab] = useState(tabParam ?? "subscriptions");
  const [copied, setCopied] = useState(false);

  function copyId(id: string) {
    navigator.clipboard.writeText(id).then(() => {
      setCopied(true);
      toast.success("Customer ID copied");
      setTimeout(() => setCopied(false), 2000);
    });
  }

  // Ledger date range — initialised client-side only to avoid SSR mismatch
  const [ledgerFromDate, setLedgerFromDate] = useState<string>(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [ledgerToDate, setLedgerToDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));

  const profileQ = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => adminApi.profile(),
    staleTime: 5 * 60_000,
  });
  const bulkMonthlyEnabled = profileQ.data?.bulk_monthly_delivery_enabled === true;

  const customerQ = useQuery({
    queryKey: ["admin", "customers", customerId],
    queryFn: () => adminApi.getCustomer(customerId),
  });
  const summaryQ = useQuery({
    queryKey: ["admin", "customers", customerId, "summary"],
    queryFn: () => adminApi.customerSummary(customerId),
  });
  const deliveriesQ = useQuery({
    queryKey: ["admin", "customers", customerId, "deliveries"],
    queryFn: () => adminApi.customerDeliveries(customerId, { page: 1, page_size: 10 }),
    enabled: tab === "deliveries",
  });
  const paymentsQ = useQuery({
    queryKey: ["admin", "customers", customerId, "payments"],
    queryFn: () => adminApi.customerPayments(customerId, { page: 1, page_size: 10 }),
    enabled: tab === "payments",
  });
  const navigate = useNavigate();

  const invoicesQ = useQuery({
    queryKey: ["admin", "customers", customerId, "invoices"],
    queryFn: () => adminApi.customerInvoices(customerId, { page: 1, page_size: 10 }),
    enabled: tab === "invoices" || tab === "outstanding",
  });
  const statementQ = useQuery({
    queryKey: ["admin", "customers", customerId, "ledger", ledgerFromDate, ledgerToDate],
    queryFn: () => adminApi.customerStatement(customerId, ledgerFromDate, ledgerToDate),
    enabled: false,
  });

  function applyLedger() {
    if (!ledgerFromDate || !ledgerToDate) return;
    statementQ.refetch();
  }

  const customer = customerQ.data;
  const stats = summaryQ.data;
  const statement = statementQ.data;

  if (customerQ.isLoading) {
    return (
      <AdminDashboardShell
        roleLabel={user?.tenant_name ?? "SipTrack"}
        roleSubtitle="Admin Console"
        title="Customer"
      >
        <Skeleton className="h-40 w-full rounded-2xl" />
      </AdminDashboardShell>
    );
  }

  if (!customer) {
    return (
      <AdminDashboardShell
        roleLabel={user?.tenant_name ?? "SipTrack"}
        roleSubtitle="Admin Console"
        title="Customer"
      >
        <div className="rounded-2xl border border-border bg-card p-12 text-center">
          <p className="text-lg font-semibold">Customer not found</p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/admin/customers">Back to customers</Link>
          </Button>
        </div>
      </AdminDashboardShell>
    );
  }

  const deliveries = deliveriesQ.data?.items ?? [];
  const myPayments = paymentsQ.data?.items ?? [];
  const myInvoices = invoicesQ.data?.items ?? [];
  const ledgerLines = statement?.lines ?? [];
  const deliveredCount = deliveries.filter((d) => d.status?.toLowerCase() === "delivered").length;
  const skippedCount = deliveries.filter((d) => d.status?.toLowerCase() === "skipped").length;

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title={customer.name ?? "Customer"}
      subtitle={`${customer.id ?? ""} · Customer profile`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/admin/customers"><ArrowLeft className="mr-1 h-4 w-4" /> Back to customers</Link>
        </Button>
        {!bulkMonthlyEnabled && (
          <div className="flex items-center gap-2">
            <RegenerateStopsButton label="Regenerate today's stops" />
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] lg:col-span-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Customer</div>
          <div className="mt-2 text-xl font-bold">{customer.name}</div>
          <div className="mt-1 flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-muted-foreground">{customer.id}</span>
            <button
              onClick={() => copyId(customer.id ?? customerId)}
              aria-label="Copy customer ID"
              title="Copy customer ID"
              className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              {copied ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
            </button>
          </div>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground"><Phone className="h-4 w-4" /> {customer.phone}</div>
            <div className="flex items-center gap-2 text-muted-foreground"><MapPin className="h-4 w-4" /> {customer.area ?? "—"}</div>
            {customer.route && <div><StatusBadge tone="info">{customer.route}</StatusBadge></div>}
          </div>
          <div className="mt-4 border-t border-border pt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground">Opening Balance</div>
              <div className="mt-0.5 font-semibold">
                {customer.opening_balance != null
                  ? `₹${Number(customer.opening_balance).toLocaleString("en-IN")}`
                  : "—"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Closing Balance</div>
              <div className={`mt-0.5 font-semibold ${customer.closing_balance < 0 ? "text-success" : customer.closing_balance > 0 ? "text-destructive" : "text-foreground"}`}>
                {customer.closing_balance < 0
                  ? `Cr ₹${Math.abs(customer.closing_balance).toLocaleString("en-IN")}`
                  : `₹${customer.closing_balance.toLocaleString("en-IN")}`}
              </div>
              <div className="mt-0.5 text-[10px] text-muted-foreground">
                {customer.closing_balance > 0 ? "Amount due" : customer.closing_balance < 0 ? "Advance / credit" : "Cleared"}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:col-span-2">
          <StatCard label="Total billed" value={`₹${(stats?.billed ?? 0).toLocaleString("en-IN")}`} icon={IndianRupee} tone="primary" />
          <StatCard label="Received" value={`₹${(stats?.paid ?? 0).toLocaleString("en-IN")}`} icon={Wallet} tone="success" />
          <StatCard label="Outstanding" value={`₹${Math.max(0, stats?.outstanding ?? 0).toLocaleString("en-IN")}`} icon={AlertTriangle} tone="warning" />
          <StatCard label="Delivered / Skipped" value={`${deliveredCount} / ${skippedCount}`} icon={Wallet} tone="accent" />
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <Tabs value={tab} onValueChange={setTab}>
          <div className="border-b border-border px-4 pt-3 overflow-x-auto">
            <TabsList className="w-max">
              <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
              <TabsTrigger value="deliveries">Deliveries</TabsTrigger>
              <TabsTrigger value="payments">Payments</TabsTrigger>
              <TabsTrigger value="invoices">Invoices</TabsTrigger>
              <TabsTrigger value="ledger">Ledger</TabsTrigger>
              <TabsTrigger value="outstanding">Outstanding</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="subscriptions" className="m-0">
            <CustomerSubscriptions
              customerId={customer.id ?? String(customer.db_id)}
              hasRoute={Boolean(customer.route_id)}
            />
          </TabsContent>

          <TabsContent value="deliveries" className="m-0">
            <ul className="md:hidden divide-y divide-border">
              {deliveriesQ.isLoading ? (
                [0, 1, 2].map((i) => (
                  <li key={i} className="p-4"><Skeleton className="h-16 w-full rounded-xl" /></li>
                ))
              ) : deliveries.length === 0 ? (
                <li className="px-4 py-12 text-center text-sm text-muted-foreground">No deliveries yet.</li>
              ) : (
                deliveries.map((d) => (
                  <li key={`m-${d.id ?? `${d.date}-${d.product}`}`} className="p-4 active:bg-muted/40 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold">{d.product}</span>
                          <StatusBadge tone={d.status?.toLowerCase() === "delivered" ? "success" : "warning"}>
                            {d.status?.toLowerCase() === "delivered" ? "Delivered" : "Skipped"}
                          </StatusBadge>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                          <span>{new Date(d.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span>
                          {d.id && <span className="font-mono">· {d.id}</span>}
                        </div>
                        {d.boy && (
                          <div className="mt-1 truncate text-xs text-muted-foreground">By {d.boy}</div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-0.5 shrink-0">
                        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Qty {d.qty}</span>
                        <span className="text-base font-bold">
                          {d.status?.toLowerCase() === "delivered" ? `₹${d.amount.toLocaleString("en-IN")}` : "—"}
                        </span>
                      </div>
                    </div>
                  </li>
                ))
              )}
            </ul>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3 hidden md:table-cell">Delivery boy</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {deliveries.map((d) => (
                    <tr key={d.id ?? `${d.date}-${d.product}`}>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(d.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{d.id}</td>
                      <td className="px-4 py-3 hidden md:table-cell">{d.boy}</td>
                      <td className="px-4 py-3">{d.product}</td>
                      <td className="px-4 py-3 text-right">{d.qty}</td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {d.status?.toLowerCase() === "delivered" ? `₹${d.amount.toLocaleString("en-IN")}` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={d.status?.toLowerCase() === "delivered" ? "success" : "warning"}>
                          {d.status?.toLowerCase() === "delivered" ? "Delivered" : "Skipped"}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                  {deliveries.length === 0 && !deliveriesQ.isLoading && (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">No deliveries yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="payments" className="m-0">
            <ul className="md:hidden divide-y divide-border">
              {paymentsQ.isLoading ? (
                [0, 1, 2].map((i) => (
                  <li key={i} className="p-4"><Skeleton className="h-16 w-full rounded-xl" /></li>
                ))
              ) : myPayments.length === 0 ? (
                <li className="px-4 py-12 text-center text-sm text-muted-foreground">No payments yet.</li>
              ) : (
                myPayments.map((p) => (
                  <li key={`m-${p.db_id}`} className="p-4 active:bg-muted/40 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs truncate">{p.id}</span>
                          <StatusBadge tone="info">{p.mode}</StatusBadge>
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          {new Date(p.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                        </div>
                        {p.reference && (
                          <div className="mt-1 truncate text-xs text-muted-foreground">Ref: {p.reference}</div>
                        )}
                      </div>
                      <div className={`text-base font-bold shrink-0 ${p.direction === "Paid" ? "text-warning" : "text-success"}`}>
                        {p.direction === "Paid" ? "-" : "+"}₹{p.amount.toLocaleString("en-IN")}
                      </div>
                    </div>
                  </li>
                ))
              )}
            </ul>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Receipt</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Direction</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3 hidden md:table-cell">Reference</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {myPayments.map((p) => (
                    <tr key={p.db_id}>
                      <td className="px-4 py-3 font-mono text-xs">{p.id}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(p.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={p.direction === "Paid" ? "warning" : "success"}>
                          {p.direction === "Paid" ? "Paid to customer" : "Received from customer"}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3"><StatusBadge tone="info">{p.mode}</StatusBadge></td>
                      <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{p.reference ?? "—"}</td>
                      <td className={`px-4 py-3 text-right font-semibold ${p.direction === "Paid" ? "text-warning" : "text-success"}`}>
                        {p.direction === "Paid" ? "-" : "+"}₹{p.amount.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                  {myPayments.length === 0 && !paymentsQ.isLoading && (
                    <tr><td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">No payments yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="invoices" className="m-0">
            {/* Mobile: card list */}
            <ul className="md:hidden divide-y divide-border">
              {invoicesQ.isLoading ? (
                [0, 1, 2].map((i) => (
                  <li key={i} className="p-4"><Skeleton className="h-20 w-full rounded-xl" /></li>
                ))
              ) : myInvoices.length === 0 ? (
                <li className="px-4 py-12 text-center text-sm text-muted-foreground">No invoices yet.</li>
              ) : (
                myInvoices.map((i) => {
                  const due = i.outstanding ?? (i.billed - i.paid);
                  const invId = i.id ?? String(i.db_id);
                  const tone =
                    i.status === "Paid" ? "success" :
                    i.status === "Partial" ? "info" :
                    i.status === "Pending" ? "warning" : "danger";
                  return (
                    <li key={`m-${i.db_id}`} className="divide-y divide-border">
                      {/* Tappable row → invoice detail */}
                      <Link
                        to="/admin/invoices/$invoiceId"
                        params={{ invoiceId: invId }}
                        className="flex items-start justify-between gap-3 p-4 active:bg-muted/40 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold">{i.month_label ?? i.month}</span>
                            <StatusBadge tone={tone}>{i.status}</StatusBadge>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span className="font-mono">{i.id}</span>
                            <span>· {i.delivered} deliveries</span>
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            Billed ₹{i.billed.toLocaleString("en-IN")} · Paid ₹{i.paid.toLocaleString("en-IN")}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-0.5 shrink-0">
                          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Due</span>
                          <span className={`text-base font-bold ${due > 0 ? "text-destructive" : "text-green-600"}`}>
                            {due > 0 ? `₹${Math.max(0, due).toLocaleString("en-IN")}` : "Paid ✓"}
                          </span>
                        </div>
                      </Link>
                      {/* View button strip */}
                      <div className="px-4 py-2.5">
                        <Button asChild size="sm" className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                          <Link to="/admin/invoices/$invoiceId" params={{ invoiceId: invId }}>
                            <Eye className="mr-1.5 h-3.5 w-3.5" /> View Invoice
                          </Link>
                        </Button>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>

            {/* Desktop: clickable table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3 text-right">Deliveries</th>
                    <th className="px-4 py-3 text-right">Billed</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Due</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {invoicesQ.isLoading ? (
                    [0, 1, 2, 3].map((i) => (
                      <tr key={i}><td colSpan={8} className="px-4 py-3"><Skeleton className="h-8 w-full" /></td></tr>
                    ))
                  ) : myInvoices.length === 0 ? (
                    <tr><td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">No invoices yet.</td></tr>
                  ) : (
                    myInvoices.map((i) => {
                      const due = i.outstanding ?? (i.billed - i.paid);
                      const invId = i.id ?? String(i.db_id);
                      const tone =
                        i.status === "Paid" ? "success" :
                        i.status === "Partial" ? "info" :
                        i.status === "Pending" ? "warning" : "danger";
                      return (
                        <tr
                          key={i.db_id}
                          className="hover:bg-muted/30 transition-colors cursor-pointer group"
                          onClick={() => navigate({ to: "/admin/invoices/$invoiceId", params: { invoiceId: invId } })}
                        >
                          <td className="px-4 py-3">
                            <div className="font-mono text-xs text-muted-foreground group-hover:text-primary transition-colors">{i.id}</div>
                          </td>
                          <td className="px-4 py-3 font-medium">{i.month_label ?? i.month}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{i.delivered}</td>
                          <td className="px-4 py-3 text-right tabular-nums">₹{i.billed.toLocaleString("en-IN")}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-green-600">₹{i.paid.toLocaleString("en-IN")}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">
                            <span className={due > 0 ? "text-destructive" : "text-green-600"}>
                              {due > 0 ? `₹${Math.max(0, due).toLocaleString("en-IN")}` : "Paid ✓"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge tone={tone}>{i.status}</StatusBadge>
                          </td>
                          <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <Button asChild variant="ghost" size="sm" className="text-primary hover:bg-primary/10 gap-1.5 px-2.5">
                              <Link to="/admin/invoices/$invoiceId" params={{ invoiceId: invId }}>
                                <Eye className="h-3.5 w-3.5" /> View
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* ── Ledger tab ─────────────────────────────────────────── */}
          <TabsContent value="ledger" className="m-0">
            {/* Date range filter bar */}
            <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <DateInput value={ledgerFromDate} onChange={setLedgerFromDate} className="h-9 w-[150px]" />

                <DateInput value={ledgerToDate} onChange={setLedgerToDate} className="h-9" />
              </div>
              <Button size="sm" onClick={applyLedger} disabled={!ledgerFromDate || !ledgerToDate || statementQ.isFetching}>
                {statementQ.isFetching
                  ? <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
                Apply
              </Button>
              {statement && (
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700"
                  onClick={() => {
                    const url = getStatementWhatsappUrl({
                      phone: customer.phone,
                      name: customer.name,
                      statement
                    });
                    window.open(url, "_blank");
                  }}
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  WhatsApp
                </Button>
              )}
              {statement && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-blue-600 border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                  onClick={() => printLedgerPdf(statement, {
                    name: customer.name,
                    phone: customer.phone,
                    id: customer.id,
                    area: customer.area,
                    address: customer.address,
                  })}
                >
                  <FileDown className="mr-1.5 h-3.5 w-3.5" /> PDF
                </Button>
              )}
            </div>

            {/* Summary cards — only when data is loaded */}
            {statement && (
              <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Opening Balance</div>
                  <div className={`mt-1 text-lg font-bold ${balanceClass(statement.opening_balance_type)}`}>
                    ₹{statement.opening_balance.toLocaleString("en-IN")}
                  </div>
                  <div className={`text-xs font-medium ${balanceClass(statement.opening_balance_type)}`}>
                    {statement.opening_balance_type === "Nil" ? "Cleared" : statement.opening_balance_type}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Closing Balance</div>
                  <div className={`mt-1 text-lg font-bold ${balanceClass(statement.closing_balance_type)}`}>
                    ₹{statement.closing_balance.toLocaleString("en-IN")}
                  </div>
                  <div className={`text-xs font-medium ${balanceClass(statement.closing_balance_type)}`}>
                    {statement.closing_balance_type === "Nil" ? "Cleared" : statement.closing_balance_type}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Outstanding</div>
                  <div className={`mt-1 text-lg font-bold ${statement.outstanding > 0 ? "text-destructive" : "text-foreground"}`}>
                    ₹{statement.outstanding.toLocaleString("en-IN")}
                  </div>
                  <div className="text-xs text-muted-foreground">{statement.outstanding > 0 ? "Amount due" : "None"}</div>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Advance / Credit</div>
                  <div className={`mt-1 text-lg font-bold ${statement.advance > 0 ? "text-success" : "text-foreground"}`}>
                    ₹{statement.advance.toLocaleString("en-IN")}
                  </div>
                  <div className="text-xs text-muted-foreground">{statement.advance > 0 ? "Customer credit" : "None"}</div>
                </div>
              </div>
            )}

            {/* Loading state */}
            {statementQ.isLoading && (
              <div className="space-y-2 p-4">
                {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full rounded-lg" />)}
              </div>
            )}

            {/* Prompt when no data loaded */}
            {!statement && !statementQ.isLoading && (
              <div className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground">
                <BookOpen className="h-10 w-10 opacity-30" />
                <p className="text-sm">Select a date range and click <span className="font-semibold text-foreground">Apply</span> to load the ledger.</p>
              </div>
            )}

            {/* Error state */}
            {statementQ.isError && (
              <div className="px-4 py-12 text-center text-sm text-destructive">
                Failed to load ledger. {(statementQ.error as Error)?.message}
              </div>
            )}

            {/* Mobile: card list */}
            {statement && !statementQ.isLoading && (
              <ul className="md:hidden divide-y divide-border">
                {ledgerLines.length === 0 ? (
                  <li className="px-4 py-12 text-center text-sm text-muted-foreground">No entries in this period.</li>
                ) : (
                  ledgerLines.map((line, idx) => (
                    <li key={idx} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <StatusBadge tone={entryTypeTone(line.entry_type)}>
                              {entryTypeLabel(line.entry_type)}
                            </StatusBadge>
                            {line.reference && (
                              <span className="font-mono text-[11px] text-muted-foreground">{line.reference}</span>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {new Date(line.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                          </div>
                          {line.description && (
                            <div className="mt-0.5 text-xs text-muted-foreground truncate">{line.description}</div>
                          )}
                          <div className="mt-1.5 flex gap-4 text-xs">
                            {line.debit > 0 && (
                              <span className="text-destructive font-medium">Dr ₹{line.debit.toLocaleString("en-IN")}</span>
                            )}
                            {line.credit > 0 && (
                              <span className="text-success font-medium">Cr ₹{line.credit.toLocaleString("en-IN")}</span>
                            )}
                          </div>
                        </div>
                        <div className={`text-right shrink-0 font-semibold text-sm ${balanceClass(line.balance_type)}`}>
                          ₹{line.balance.toLocaleString("en-IN")}
                          <div className={`text-[10px] font-medium ${balanceClass(line.balance_type)}`}>
                            {line.balance_type === "Nil" ? "Cleared" : line.balance_type}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            )}

            {/* Desktop: ledger table */}
            {statement && !statementQ.isLoading && (
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Reference</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3 text-right">Debit</th>
                      <th className="px-4 py-3 text-right">Credit</th>
                      <th className="px-4 py-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ledgerLines.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                          No entries in this period.
                        </td>
                      </tr>
                    ) : (
                      ledgerLines.map((line, idx) => (
                        <tr key={idx} className="hover:bg-muted/20 transition-colors">
                          <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                            {new Date(line.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge tone={entryTypeTone(line.entry_type)}>
                              {entryTypeLabel(line.entry_type)}
                            </StatusBadge>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                            {line.reference ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground max-w-[200px] truncate">
                            {line.description ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-medium">
                            {line.debit > 0
                              ? <span className="text-destructive">₹{line.debit.toLocaleString("en-IN")}</span>
                              : <span className="text-muted-foreground/50">—</span>}
                          </td>
                          <td className="px-4 py-3 text-right font-medium">
                            {line.credit > 0
                              ? <span className="text-success">₹{line.credit.toLocaleString("en-IN")}</span>
                              : <span className="text-muted-foreground/50">—</span>}
                          </td>
                          <td className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${balanceClass(line.balance_type)}`}>
                            ₹{line.balance.toLocaleString("en-IN")}
                            <span className={`ml-1 text-xs font-medium ${balanceClass(line.balance_type)}`}>
                              {line.balance_type === "Nil" ? "" : line.balance_type}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          <TabsContent value="outstanding" className="m-0 p-6">
            <div className="rounded-xl border border-border p-6">
              <div className="text-sm text-muted-foreground">Total outstanding</div>
              <div className={`mt-1 text-3xl font-bold ${(stats?.outstanding ?? 0) > 0 ? "text-destructive" : "text-success"}`}>
                ₹{Math.max(0, stats?.outstanding ?? 0).toLocaleString("en-IN")}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Across {myInvoices.length} monthly statements.
              </p>
              <div className="mt-4 flex gap-2">
                <Button asChild><Link to="/admin/invoices">Open invoices</Link></Button>
                <Button asChild variant="outline"><Link to="/admin/payments">Record payment</Link></Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AdminDashboardShell>
  );
}
