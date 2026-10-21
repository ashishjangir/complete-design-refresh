// @ts-nocheck
import { paymentKey, canEditPayment, paymentSourceLabel } from "@/lib/payment-utils";
import { PageSizeSelect } from "@/components/PageSizeSelect";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Wallet, AlertTriangle, CheckCircle2, IndianRupee, Loader2, Pencil, Trash2, Printer, Download, X } from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentFormDialog, paymentCustomerOption } from "@/components/PaymentFormDialog";
import { FilterBar, initialFilterState, type FilterState } from "@/components/FilterBar";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { CreatePaymentRequest, PaymentDto } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";
import { localDateStr } from "@/lib/utils";

export const Route = createFileRoute("/admin/payments")({
  head: () => ({ meta: [{ title: "Payments · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <PaymentsPage />
    </RoleGuard>
  ),
});

function invalidateAfterPayment(qc: ReturnType<typeof useQueryClient>, customerId?: string | null) {
  qc.invalidateQueries({ queryKey: ["admin", "payments"] });
  qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
  qc.invalidateQueries({ queryKey: ["admin", "customers"] });
  for (const key of [["admin", "sales"], ["deliveryboy", "sales"], ["admin", "customer"], ["admin", "invoices"], ["admin", "reports"], ["deliveryboy", "customers"], ["deliveryboy", "reports"]]) {
    qc.invalidateQueries({ queryKey: key });
  }
  if (customerId) {
    qc.invalidateQueries({ queryKey: ["admin", "customers", customerId, "invoices"] });
    qc.invalidateQueries({ queryKey: ["admin", "customers", customerId, "summary"] });
    qc.invalidateQueries({ queryKey: ["admin", "customers", customerId, "payments"] });
  }
}

function PaymentsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filters, setFilters] = useState<FilterState>(initialFilterState);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Map<string, PaymentDto>>(new Map());
  const [bulkLoading, setBulkLoading] = useState<"print" | "download" | null>(null);
  const exportBusy = useRef(false);
  useEffect(() => { setSelected(new Map()); }, [filters, user?.tenant_name]);
  const [pageSize, setPageSize] = useState(10);

  const paymentsQ = useQuery({
    queryKey: ["admin", "payments", { search: filters.search, mode: filters.status, from: filters.range.from?.toISOString(), to: filters.range.to?.toISOString(), page, pageSize }],
    queryFn: () => adminApi.listPayments({
      search: filters.search || undefined,
      status: filters.status === "all" ? undefined : filters.status,
      from: filters.range.from ? localDateStr(filters.range.from) : undefined,
      to: filters.range.to ? localDateStr(filters.range.to) : undefined,
      page, page_size: pageSize,
    }),
  });

  const customersQ = useQuery({
    queryKey: ["admin", "customers", "all-for-payments"],
    queryFn: () => adminApi.listCustomers({ page: 1, page_size: 500 }),
    staleTime: 5 * 60_000,
  });

  const dashboardQ = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => adminApi.dashboard(),
  });

  const customers = customersQ.data?.items ?? [];
  const summaryQ = useQuery({
    queryKey: ["admin", "payments", "summary", filters],
    queryFn: () => adminApi.paymentSummary({
      search: filters.search || undefined,
      status: filters.status === "all" ? undefined : filters.status,
      from: filters.range.from ? localDateStr(filters.range.from) : undefined,
      to: filters.range.to ? localDateStr(filters.range.to) : undefined,
    }),
  });
  const payments = paymentsQ.data?.items ?? [];
  const allSelected = payments.length > 0 && payments.every((p) => selected.has(paymentKey(p)));
  const someSelected = payments.some((p) => selected.has(paymentKey(p)));
  function togglePayment(payment: PaymentDto) {
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(paymentKey(payment))) next.delete(paymentKey(payment));
      else next.set(paymentKey(payment), payment);
      return next;
    });
  }
  function togglePage() {
    setSelected((current) => {
      const next = new Map(current);
      payments.forEach((p) => allSelected ? next.delete(paymentKey(p)) : next.set(paymentKey(p), p));
      return next;
    });
  }
  useEffect(() => {
    if (!paymentsQ.data) return;
    setSelected((current) => {
      if (!current.size) return current;
      const next = new Map(current);
      paymentsQ.data.items?.forEach((p) => { if (next.has(paymentKey(p))) next.set(paymentKey(p), p); });
      return next;
    });
  }, [paymentsQ.data]);
  async function handleBulkPdf(mode: "print" | "download") {
    if (exportBusy.current || !selected.size) return;
    const printWindow = mode === "print" ? window.open("", "_blank") : null;
    if (mode === "print" && !printWindow) {
      toast.error("Allow pop-ups to print");
      return;
    }
    exportBusy.current = true;
    setBulkLoading(mode);
    try {
      const { buildBulkPaymentPdf } = await import("@/lib/payment-pdf");
      const doc = await buildBulkPaymentPdf([...selected.values()], user?.tenant_name ?? "SipTrack");
      if (mode === "download") doc.save(`payments-${selected.size}.pdf`);
      else if (printWindow && !printWindow.closed) {
        doc.autoPrint();
        const url = URL.createObjectURL(doc.output("blob"));
        printWindow.location.replace(url);
        window.setTimeout(() => URL.revokeObjectURL(url), 300_000);
      }
    } catch (error) {
      printWindow?.close();
      toast.error(error instanceof Error ? error.message : "Failed to generate payment PDF");
    } finally {
      exportBusy.current = false;
      setBulkLoading(null);
    }
  }
  const total = paymentsQ.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, (page - 1) * pageSize + payments.length);

  const customerOptions = useMemo(
    () => customers.map(paymentCustomerOption),
    [customers],
  );

  const createM = useMutation({
    mutationFn: (body: CreatePaymentRequest) => adminApi.createPayment(body),
    onSuccess: (_, vars) => {
      toast.success("Payment recorded");
      invalidateAfterPayment(qc, vars.customer_id);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateM = useMutation({
    mutationFn: ({ id, body }: { id: number; body: CreatePaymentRequest }) =>
      adminApi.updatePayment(id, body),
    onSuccess: (_, vars) => {
      toast.success("Payment updated");
      setSelected((current) => { const next = new Map(current); for (const [key, row] of next) { if (row.db_id === vars.id && canEditPayment(row)) next.delete(key); } return next; });
      invalidateAfterPayment(qc, vars.body.customer_id);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteM = useMutation({
    mutationFn: ({ id, customerId }: { id: number; customerId: string | null }) =>
      adminApi.deletePayment(id).then(() => customerId),
    onSuccess: (customerId, vars) => {
      setSelected((current) => { const next = new Map(current); for (const [key, row] of next) { if (row.db_id === vars.id && canEditPayment(row)) next.delete(key); } return next; });
      toast.success("Payment deleted");
      invalidateAfterPayment(qc, customerId ?? undefined);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const totals = useMemo(() => {
    const received = payments.reduce((s, p) => s + (p.direction === "Paid" ? -Math.abs(Number(p.amount)) : Number(p.amount)), 0);
    return {
      received,
      collection: summaryQ.data?.total_collected,
      outstanding: dashboardQ.data?.month_outstanding ?? 0,
    };
  }, [payments, dashboardQ.data, summaryQ.data]);

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Payments"
      subtitle="Track received and pending customer payments."
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Collection" value={totals.collection == null ? "—" : `₹${Number(totals.collection).toLocaleString("en-IN")}`} delta="Current filters" trend="up" icon={Wallet} tone="success" />
        <StatCard label="Net on this page" value={`₹${totals.received.toLocaleString("en-IN")}`} delta={`${payments.length} txns`} trend="flat" icon={IndianRupee} tone="primary" />
        <StatCard label="Month outstanding" value={`₹${totals.outstanding.toLocaleString("en-IN")}`} delta="To collect" trend="down" icon={AlertTriangle} tone="warning" />
        <StatCard label="Total payments" value={String(total)} delta="All time" trend="flat" icon={CheckCircle2} tone="accent" />
      </div>

      {(paymentsQ.isError || summaryQ.isError) && <div role="alert" className="mt-4 text-sm text-destructive">
        {paymentsQ.error?.message ?? summaryQ.error?.message}
        <Button variant="ghost" size="sm" onClick={() => { void paymentsQ.refetch(); void summaryQ.refetch(); }}>Retry</Button>
      </div>}
      {selected.size > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4" aria-live="polite">
          <span className="font-semibold text-primary">{selected.size} payment{selected.size === 1 ? "" : "s"} selected</span>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={!!bulkLoading} onClick={() => handleBulkPdf("print")}>
              {bulkLoading === "print" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Printer className="mr-1.5 h-4 w-4" />} Print
            </Button>
            <Button variant="outline" size="sm" disabled={!!bulkLoading} onClick={() => handleBulkPdf("download")}>
              {bulkLoading === "download" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />} Download PDF
            </Button>
            <Button variant="ghost" size="sm" disabled={!!bulkLoading} onClick={() => setSelected(new Map())}><X className="mr-1.5 h-4 w-4" /> Clear</Button>
          </div>
        </div>
      )}
      <section className="mt-6 rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <header className="flex items-center justify-between border-b border-border p-4">
          <div>
            <h2 className="text-base font-semibold">Payments received</h2>
            <p className="text-xs text-muted-foreground">All collections logged across modes.</p>
          </div>
          <PaymentFormDialog
            title="New transaction"
            description="Mark a payment received from or paid to a customer. Backend auto-adjusts invoices for received payments."
            customers={customerOptions}
            customersLoading={customersQ.isLoading}
            customersError={customersQ.isError}
            submitLabel="Save payment"
            onSubmit={(body) => createM.mutateAsync(body)}
            trigger={
              <Button size="sm">
                {createM.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />}
                New transaction
              </Button>
            }
          />
        </header>

        <FilterBar
          value={filters}
          onChange={(v) => { setFilters(v); setPage(1); }}
          searchPlaceholder="Search by customer, ref, txn id…"
          statusOptions={[
            { value: "Cash", label: "Cash" },
            { value: "UPI", label: "UPI" },
            { value: "Bank Transfer", label: "Bank Transfer" },
            { value: "Card", label: "Card" },
          ]}
        />

        {/* Mobile: card list */}
        {payments.length > 0 && (
          <label className="flex items-center gap-2 border-b border-border p-4 text-sm md:hidden">
            <Checkbox checked={allSelected ? true : someSelected ? "indeterminate" : false} onCheckedChange={togglePage} disabled={!!bulkLoading} /> Select this page
          </label>
        )}
        <ul className="md:hidden divide-y divide-border">
          {paymentsQ.isLoading ? (
            [0, 1, 2, 3].map((i) => (
              <li key={i} className="p-4"><Skeleton className="h-16 w-full rounded-xl" /></li>
            ))
          ) : payments.length === 0 ? (
            <li className="px-4 py-12 text-center text-sm text-muted-foreground">No payments found.</li>
          ) : (
            payments.map((p) => (
              <li key={`m-${paymentKey(p)}`} className="p-4 active:bg-muted/40 transition-colors">
                <label className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <Checkbox checked={selected.has(paymentKey(p))} onCheckedChange={() => togglePayment(p)} disabled={!!bulkLoading} aria-label={`Select payment ${p.id ?? p.db_id}`} /> Select payment
                </label>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-base font-semibold">
                        {p.customer_id ? (
                          <Link to="/admin/customers/$customerId" params={{ customerId: p.customer_id }} className="hover:text-primary">
                            {p.customer_name ?? p.customer_id}
                          </Link>
                        ) : (p.customer_name ?? (p.collection_source === "WalkIn" ? "Walk-in customer" : "—"))}
                      </span>
                      <StatusBadge tone="muted">{paymentSourceLabel(p.collection_source)}</StatusBadge><StatusBadge tone="info">{p.mode}</StatusBadge>
                      <StatusBadge tone={p.direction === "Paid" ? "warning" : "success"}>
                        {p.direction === "Paid" ? "Paid out" : "Received"}
                      </StatusBadge>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="font-mono">{p.id}</span>{p.sales_order_id != null && <Link to="/sales/$orderId" params={{ orderId: String(p.sales_order_id) }} className="text-xs text-primary hover:underline">View sales order</Link>}
                      <span>· {new Date(p.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span>
                    </div>
                    {p.reference && (
                      <div className="mt-1 truncate text-xs text-muted-foreground">Ref: {p.reference}</div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <div className={`text-base font-bold ${p.direction === "Paid" ? "text-warning" : "text-success"}`}>
                      {p.direction === "Paid" ? "-" : "+"}₹{p.amount.toLocaleString("en-IN")}
                    </div>
                    <div className="flex gap-1">
                      <PaymentFormDialog
                        title="Edit payment"
                        customers={customerOptions}
                        customersLoading={customersQ.isLoading}
                        customersError={customersQ.isError}
                        submitLabel="Update payment"
                        initialValues={{ ...p, customer_id: p.customer_id ?? "" }}
                        onSubmit={(body) => canEditPayment(p) ? updateM.mutateAsync({ id: p.db_id, body }) : Promise.reject(new Error("This payment cannot be edited"))}
                        trigger={
                          <Button variant="ghost" size="icon" className="h-7 w-7" disabled={!canEditPayment(p)} aria-label="Edit payment">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        }
                      />
                      <Button
                        variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                        disabled={deleteM.isPending || !canEditPayment(p)}
                        onClick={() => {
                          if (canEditPayment(p) && confirm("Delete this payment? This will reverse the invoice adjustments.")) {
                            deleteM.mutate({ id: p.db_id, customerId: p.customer_id });
                          }
                        }}
                      >
                        {deleteM.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>

        {/* Desktop: table layout */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="w-12 px-4 py-3"><Checkbox checked={allSelected ? true : someSelected ? "indeterminate" : false} onCheckedChange={togglePage} disabled={!!bulkLoading || !payments.length} aria-label="Select all payments on this page" /></th>
                <th className="px-4 py-3">Receipt</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3 hidden md:table-cell">Date</th>
                <th className="px-4 py-3">Direction</th>
                <th className="px-4 py-3">Source</th><th className="px-4 py-3">Payment Mode</th>
                <th className="px-4 py-3 hidden lg:table-cell">Reference</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paymentsQ.isLoading ? (
                [0, 1, 2, 3].map((i) => (
                  <tr key={i}><td colSpan={10} className="px-4 py-3"><Skeleton className="h-8 w-full" /></td></tr>
                ))
              ) : payments.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-sm text-muted-foreground">No payments found.</td></tr>
              ) : (
                payments.map((p) => (
                  <tr key={paymentKey(p)} className={selected.has(paymentKey(p)) ? "bg-primary/5" : undefined}>
                    <td className="px-4 py-3"><Checkbox checked={selected.has(paymentKey(p))} onCheckedChange={() => togglePayment(p)} disabled={!!bulkLoading} aria-label={`Select payment ${p.id ?? p.db_id}`} /></td>
                    <td className="px-4 py-3 text-xs"><div className="font-mono">{p.id}</div>{p.sales_order_id != null && <Link to="/sales/$orderId" params={{ orderId: String(p.sales_order_id) }} className="text-xs text-primary hover:underline">View sales order</Link>}</td>
                    <td className="px-4 py-3 font-semibold">
                      {p.customer_id ? (
                        <Link to="/admin/customers/$customerId" params={{ customerId: p.customer_id }} className="hover:text-primary">
                          {p.customer_name ?? p.customer_id}
                        </Link>
                      ) : (p.customer_name ?? (p.collection_source === "WalkIn" ? "Walk-in customer" : "—"))}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                      {new Date(p.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={p.direction === "Paid" ? "warning" : "success"}>
                        {p.direction === "Paid" ? "Paid to customer" : "Received from customer"}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3">{paymentSourceLabel(p.collection_source)}</td><td className="px-4 py-3"><StatusBadge tone="info">{p.mode}</StatusBadge></td>
                    <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">{p.reference ?? "—"}</td>
                    <td className={`px-4 py-3 text-right font-semibold ${p.direction === "Paid" ? "text-warning" : "text-success"}`}>
                      {p.direction === "Paid" ? "-" : "+"}₹{p.amount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <PaymentFormDialog
                          title="Edit payment"
                          customers={customerOptions}
                          customersLoading={customersQ.isLoading}
                          customersError={customersQ.isError}
                          submitLabel="Update payment"
                          initialValues={{ ...p, customer_id: p.customer_id ?? "" }}
                          onSubmit={(body) => canEditPayment(p) ? updateM.mutateAsync({ id: p.db_id, body }) : Promise.reject(new Error("This payment cannot be edited"))}
                          trigger={
                            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Edit payment" title="Edit payment" disabled={!canEditPayment(p)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          }
                        />
                        <Button
                          variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                          aria-label="Delete payment" title="Delete payment"
                          disabled={deleteM.isPending || !canEditPayment(p)}
                          onClick={() => {
                            if (canEditPayment(p) && confirm("Delete this payment? This will reverse the invoice adjustments.")) {
                              deleteM.mutate({ id: p.db_id, customerId: p.customer_id });
                            }
                          }}
                        >
                          {deleteM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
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
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</Button>
            <span className="min-w-16 text-center font-medium text-foreground">
              {page} / {totalPages}
            </span>
            <Button variant="outline" size="sm" disabled={page * pageSize >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      </section>
    </AdminDashboardShell>
  );
}
