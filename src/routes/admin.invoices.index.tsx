import { PageSizeSelect } from "@/components/PageSizeSelect";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye, FileText, Loader2, Plus, CheckCircle2, Copy, Check,
  Download, Printer, X, Square, CheckSquare, MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { EntityFormDialog, type FieldDef } from "@/components/EntityFormDialog";
import { FilterBar, initialFilterState, type FilterState } from "@/components/FilterBar";
import { adminApi } from "@/lib/api-admin";
import { buildInvoicePdf, buildBulkInvoicePdf } from "@/lib/invoice-pdf";
import { useAuth } from "@/lib/auth";
import { RoleGuard } from "@/components/RoleGuard";
import { localDateStr } from "@/lib/utils";

export const Route = createFileRoute("/admin/invoices/")({
  head: () => ({ meta: [{ title: "Invoices · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <InvoicesPage />
    </RoleGuard>
  ),
});

function currentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function InvoicesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<FilterState>(initialFilterState);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState<"download" | "print" | null>(null);
  const [waLoading, setWaLoading] = useState<Set<string>>(new Set());

  function copyId(id: string) {
    navigator.clipboard.writeText(id).then(() => {
      setCopiedId(id);
      toast.success("Invoice ID copied");
      setTimeout(() => setCopiedId(null), 2000);
    });
  }

  const invoicesQ = useQuery({
    queryKey: ["admin", "invoices", { search: filters.search, status: filters.status, from: filters.range.from?.toISOString(), to: filters.range.to?.toISOString(), page, pageSize }],
    queryFn: () => adminApi.listInvoices({
      search: filters.search || undefined,
      status: filters.status === "all" ? undefined : filters.status,
      from: filters.range.from ? localDateStr(filters.range.from) : undefined,
      to: filters.range.to ? localDateStr(filters.range.to) : undefined,
      page, page_size: pageSize,
    }),
  });

  const profileQ = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => adminApi.profile(),
    staleTime: 5 * 60_000,
  });

  const invoices = invoicesQ.data?.items ?? [];
  const total = invoicesQ.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, (page - 1) * pageSize + invoices.length);

  const totals = useMemo(() => {
    const billed = invoices.reduce((s, i) => s + i.billed, 0);
    const paid = invoices.reduce((s, i) => s + i.paid, 0);
    const overdue = invoices.filter((i) => i.status === "Overdue").length;
    return { billed, paid, outstanding: billed - paid, overdue };
  }, [invoices]);

  // Selection helpers
  const allIds = invoices.map((i) => i.id ?? String(i.db_id));
  const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.has(id));
  const someSelected = allIds.some((id) => selectedIds.has(id)) && !allSelected;

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        allIds.forEach((id) => next.delete(id));
        return next;
      });
    } else {
      setSelectedIds((prev) => new Set([...prev, ...allIds]));
    }
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  async function sendWhatsApp(inv: typeof invoices[0]) {
    const companyName = user?.tenant_name ?? "SipTrack";
    const invId = inv.id ?? String(inv.db_id);
    setWaLoading((prev) => new Set([...prev, invId]));
    try {
      // Fetch full detail so we can build the real PDF
      const detail = await adminApi.getInvoice(invId);
      const pdf = await buildInvoicePdf(detail, {
        name: companyName,
        city: profileQ.data?.city ?? undefined,
        upiId: profileQ.data?.upi_id ?? null,
      });
      const pdfBlob = pdf.output("blob");
      const pdfFile = new File([pdfBlob], `${invId}.pdf`, { type: "application/pdf" });

      // Mobile: share actual PDF via native share sheet (picks up WhatsApp etc.)
      if (typeof navigator.share === "function" && navigator.canShare?.({ files: [pdfFile] })) {
        try {
          await navigator.share({
            files: [pdfFile],
            title: `Invoice ${invId}`,
            text: `Invoice from ${companyName} for ${inv.customer_name ?? ""} — ${inv.month_label ?? inv.month ?? ""}`,
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
        }
      }

      // Desktop fallback: download PDF and open WhatsApp text
      pdf.save(`${invId}.pdf`);
      const due = inv.outstanding ?? (inv.billed - inv.paid);
      const fmtAmt = (n: number) =>
        "Rs. " + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const dueDate = inv.due_date
        ? new Date(inv.due_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
        : "";
      const statusIcon = inv.status === "Paid" ? "\u2705" : inv.status === "Overdue" ? "\ud83d\udd34" : "\ud83d\udfe1";
      const msgLines = [
        `*\ud83e\uddfe ${companyName} Invoice*`,
        ``,
        `*Invoice:* ${invId}`,
        `*Customer:* ${inv.customer_name ?? inv.customer_id ?? ""}`,
        `*Period:* ${inv.month_label ?? inv.month ?? ""}`,
        `*Due Date:* ${dueDate}`,
        `*Status:* ${statusIcon} ${inv.status ?? ""}`,
        ``,
        `*\ud83d\udcb0 Summary:*`,
        `Billed:   ${fmtAmt(inv.billed)}`,
        `Paid:     ${fmtAmt(inv.paid)}`,
        `*Balance: ${fmtAmt(Math.max(0, due))}${due <= 0 ? " \u2705" : ""}*`,
        ``,
        `Thank you for choosing ${companyName}! \ud83d\ude4f`,
      ];
      toast.info("PDF downloaded — attach it manually on WhatsApp");
      const text = encodeURIComponent(msgLines.join("\n"));
      window.open(`https://wa.me/?text=${text}`, "_blank");
    } catch {
      toast.error("Failed to prepare invoice PDF");
    } finally {
      setWaLoading((prev) => { const n = new Set(prev); n.delete(invId); return n; });
    }
  }

  async function handleBulkPdf(mode: "download" | "print") {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    setBulkLoading(mode);
    try {
      const details = await Promise.all(ids.map((id) => adminApi.getInvoice(id)));
      const company = {
        name: user?.tenant_name ?? "SipTrack",
        city: profileQ.data?.city ?? undefined,
        upiId: profileQ.data?.upi_id ?? null,
      };
      const doc = await buildBulkInvoicePdf(details, company);
      if (mode === "download") {
        const label = ids.length === 1 ? (ids[0] ?? "invoice") : `invoices-${ids.length}`;
        doc.save(`${label}.pdf`);
      } else {
        const url = doc.output("bloburl");
        const w = window.open(url as unknown as string, "_blank");
        if (!w) toast.error("Allow pop-ups to print");
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to generate PDFs");
    } finally {
      setBulkLoading(null);
    }
  }

  const generateFields: FieldDef[] = [
    { name: "month_key", label: "Month (YYYY-MM)", type: "text", placeholder: currentMonthKey(), required: true },
  ];

  const generateM = useMutation({
    mutationFn: (month_key: string) => adminApi.generateInvoices({ month_key }),
    onSuccess: (res) => {
      const count = res?.inserted ?? 0;
      if (count > 0) {
        toast.success(`${count} invoice${count === 1 ? "" : "s"} generated successfully.`);
      } else {
        toast.info("No new invoices created — all customers are already invoiced for this month.");
      }
      qc.invalidateQueries({ queryKey: ["admin", "invoices"] });
    },
    onError: (e: Error) => toast.error(`Failed to generate invoices: ${e.message}`),
  });

  const markPaidM = useMutation({
    mutationFn: (invId: string) => adminApi.markInvoicePaid(invId),
    onSuccess: () => {
      toast.success("Invoice marked paid");
      qc.invalidateQueries({ queryKey: ["admin", "invoices"] });
      qc.invalidateQueries({ queryKey: ["admin", "payments"] });
      qc.invalidateQueries({ queryKey: ["admin", "customers"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const selectedCount = selectedIds.size;

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Invoices"
      subtitle="End-of-month receipts. Print or share with customers."
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Billed (page)" value={`₹${totals.billed.toLocaleString("en-IN")}`} delta="Current view" trend="flat" icon={FileText} tone="primary" />
        <StatCard label="Collected (page)" value={`₹${totals.paid.toLocaleString("en-IN")}`} delta="Received" trend="up" icon={FileText} tone="success" />
        <StatCard label="Outstanding (page)" value={`₹${totals.outstanding.toLocaleString("en-IN")}`} delta="Pending" trend="down" icon={FileText} tone="warning" />
        <StatCard label="Overdue (page)" value={String(totals.overdue)} delta="Follow up" trend="down" icon={FileText} tone="accent" />
      </div>

      {/* Bulk action toolbar */}
      {selectedCount > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <span className="text-sm font-semibold text-primary">
            {selectedCount} invoice{selectedCount > 1 ? "s" : ""} selected
          </span>
          <div className="flex flex-wrap gap-2 ml-auto">
            <Button
              size="sm" variant="outline"
              disabled={!!bulkLoading}
              onClick={() => handleBulkPdf("print")}
            >
              {bulkLoading === "print"
                ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                : <Printer className="mr-1.5 h-4 w-4" />}
              Print
            </Button>
            <Button
              size="sm" variant="outline"
              disabled={!!bulkLoading}
              onClick={() => handleBulkPdf("download")}
            >
              {bulkLoading === "download"
                ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                : <Download className="mr-1.5 h-4 w-4" />}
              Download PDF
            </Button>
            <Button
              size="sm" variant="ghost"
              disabled={!!bulkLoading}
              onClick={clearSelection}
            >
              <X className="mr-1.5 h-4 w-4" /> Clear
            </Button>
          </div>
        </div>
      )}

      <div className="mt-6 rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h3 className="font-semibold">All invoices ({total})</h3>
          <EntityFormDialog
            title="Generate monthly invoices"
            description="Create invoices for all active customers for a given month."
            fields={generateFields}
            submitLabel={generateM.isPending ? "Generating…" : "Generate"}
            onSubmit={(v) => generateM.mutateAsync(String(v.month_key))}
            trigger={
              <Button size="sm">
                {generateM.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />}
                Generate invoices
              </Button>
            }
          />
        </div>

        <FilterBar
          value={filters}
          onChange={(v) => { setFilters(v); setPage(1); }}
          searchPlaceholder="Search invoice, customer, month…"
          statusOptions={[
            { value: "Paid", label: "Paid" },
            { value: "Partial", label: "Partial" },
            { value: "Pending", label: "Pending" },
            { value: "Overdue", label: "Overdue" },
          ]}
        />

        {/* Mobile: card list */}
        <ul className="md:hidden divide-y divide-border">
          {invoicesQ.isLoading ? (
            [0, 1, 2, 3].map((i) => (
              <li key={i} className="p-4"><Skeleton className="h-20 w-full rounded-xl" /></li>
            ))
          ) : invoices.length === 0 ? (
            <li className="px-4 py-12 text-center text-sm text-muted-foreground">
              No invoices found. Generate invoices for a month to get started.
            </li>
          ) : (
            invoices.map((i) => {
              const due = i.outstanding ?? (i.billed - i.paid);
              const invId = i.id ?? String(i.db_id);
              const tone =
                i.status === "Paid" ? "success" :
                i.status === "Partial" ? "info" :
                i.status === "Pending" ? "warning" : "danger";
              const isChecked = selectedIds.has(invId);
              return (
                <li key={`m-${i.db_id}`} className="divide-y divide-border">
                  {/* Tappable main area */}
                  <div className="flex items-start gap-3 p-4">
                    {/* Checkbox */}
                    <div className="pt-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={() => toggleOne(invId)}
                        aria-label={`Select invoice ${invId}`}
                      />
                    </div>
                    <Link
                      to="/admin/invoices/$invoiceId"
                      params={{ invoiceId: invId }}
                      className="flex flex-1 items-start justify-between gap-3 active:bg-muted/40 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-base font-semibold text-foreground">
                            {i.customer_name ?? i.customer_id ?? "—"}
                          </span>
                          <StatusBadge tone={tone}>{i.status}</StatusBadge>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="font-mono">{i.id}</span>
                          <button
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); copyId(invId); }}
                            aria-label="Copy invoice ID"
                            title="Copy invoice ID"
                            className="rounded p-0.5 hover:text-foreground hover:bg-muted transition-colors"
                          >
                            {copiedId === invId ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
                          </button>
                          <span>· {i.month_label ?? i.month}</span>
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          Due {new Date(i.due_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-0.5 shrink-0">
                        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Due</span>
                        <span className={`text-base font-bold ${due > 0 ? "text-destructive" : "text-green-600"}`}>
                          {due > 0 ? `₹${Math.max(0, due).toLocaleString("en-IN")}` : "Paid ✓"}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          of ₹{i.billed.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </Link>
                  </div>
                  {/* Action strip */}
                  <div className={`grid gap-2 px-4 py-2.5 ${i.status !== "Paid" ? "grid-cols-3" : "grid-cols-2"}`}>
                    {i.status !== "Paid" && (
                      <Button
                        size="sm" variant="outline"
                        disabled={markPaidM.isPending}
                        onClick={() => markPaidM.mutate(invId)}
                      >
                        {markPaidM.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />}
                        <span className="ml-1">Mark Paid</span>
                      </Button>
                    )}
                    <Button
                      size="sm" variant="outline"
                      className="text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700"
                      disabled={waLoading.has(invId)}
                      onClick={() => sendWhatsApp(i)}
                    >
                      {waLoading.has(invId)
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : <MessageCircle className="h-3.5 w-3.5" />}
                      <span className="ml-1">Send</span>
                    </Button>
                    <Button asChild size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90">
                      <Link to="/admin/invoices/$invoiceId" params={{ invoiceId: invId }}>
                        <Eye className="mr-1 h-3.5 w-3.5" /> View
                      </Link>
                    </Button>
                  </div>
                </li>
              );
            })
          )}
        </ul>

        {/* Desktop table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 w-10">
                  <button
                    onClick={toggleAll}
                    aria-label={allSelected ? "Deselect all" : "Select all on this page"}
                    title={allSelected ? "Deselect all" : "Select all on this page"}
                    className="flex items-center text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {allSelected
                      ? <CheckSquare className="h-4 w-4 text-primary" />
                      : someSelected
                        ? <CheckSquare className="h-4 w-4 text-primary/50" />
                        : <Square className="h-4 w-4" />}
                  </button>
                </th>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3 hidden md:table-cell">Month</th>
                <th className="px-4 py-3 hidden lg:table-cell">Due date</th>
                <th className="px-4 py-3 text-right">Billed</th>
                <th className="px-4 py-3 text-right hidden md:table-cell">Paid</th>
                <th className="px-4 py-3 text-right">Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invoicesQ.isLoading ? (
                [0, 1, 2, 3].map((i) => (
                  <tr key={i}><td colSpan={10} className="px-4 py-3"><Skeleton className="h-8 w-full" /></td></tr>
                ))
              ) : invoices.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-sm text-muted-foreground">No invoices found. Generate invoices for a month to get started.</td></tr>
              ) : (
                invoices.map((i) => {
                  const due = i.outstanding ?? (i.billed - i.paid);
                  const invId = i.id ?? String(i.db_id);
                  const isChecked = selectedIds.has(invId);
                  const tone =
                    i.status === "Paid" ? "success" :
                    i.status === "Partial" ? "info" :
                    i.status === "Pending" ? "warning" : "danger";
                  return (
                    <tr
                      key={i.db_id}
                      className={`hover:bg-muted/30 transition-colors cursor-pointer group ${isChecked ? "bg-primary/5" : ""}`}
                      onClick={() => navigate({ to: "/admin/invoices/$invoiceId", params: { invoiceId: invId } })}
                    >
                      <td className="px-4 py-3 w-10" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => toggleOne(invId)}
                          aria-label={`Select invoice ${invId}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-xs text-muted-foreground group-hover:text-primary transition-colors">{i.id}</span>
                          <button
                            onClick={(e) => { e.stopPropagation(); copyId(invId); }}
                            aria-label="Copy invoice ID"
                            title="Copy invoice ID"
                            className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                          >
                            {copiedId === invId ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{i.customer_name ?? i.customer_id ?? "—"}</div>
                        {i.customer_id && (
                          <div className="text-[11px] text-muted-foreground">{i.customer_id}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{i.month_label ?? i.month}</td>
                      <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">
                        {new Date(i.due_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">₹{i.billed.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-green-600 hidden md:table-cell">₹{i.paid.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        <span className={due > 0 ? "text-destructive" : "text-green-600"}>
                          {due > 0 ? `₹${Math.max(0, due).toLocaleString("en-IN")}` : "Paid ✓"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={tone}>{i.status}</StatusBadge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          {i.status !== "Paid" && (
                            <Button
                              variant="ghost" size="icon"
                              aria-label="Mark paid" title="Mark paid"
                              disabled={markPaidM.isPending}
                              onClick={() => markPaidM.mutate(invId)}
                            >
                              {markPaidM.isPending
                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                : <CheckCircle2 className="h-4 w-4 text-green-600" />}
                            </Button>
                          )}
                          <Button
                            variant="ghost" size="icon"
                            aria-label="Send via WhatsApp" title="Send via WhatsApp"
                            className="text-green-600 hover:text-green-700 hover:bg-green-50"
                            disabled={waLoading.has(invId)}
                            onClick={() => sendWhatsApp(i)}
                          >
                            {waLoading.has(invId)
                              ? <Loader2 className="h-4 w-4 animate-spin" />
                              : <MessageCircle className="h-4 w-4" />}
                          </Button>
                          <Button asChild variant="ghost" size="sm" className="text-primary hover:bg-primary/10 gap-1.5 px-2.5">
                            <Link to="/admin/invoices/$invoiceId" params={{ invoiceId: invId }}>
                              <Eye className="h-3.5 w-3.5" /> View
                            </Link>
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
