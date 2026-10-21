import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Printer, Send, IndianRupee, Loader2,
  CheckCircle2, RefreshCw, FileDown, MapPin, Copy, Check,
  Hash, Phone, Calendar,
} from "lucide-react";
import { buildInvoicePdf } from "@/lib/invoice-pdf";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { adminApi } from "@/lib/api-admin";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/lib/auth";
import { createUpiQrDataUrl, createUpiQrPayload } from "@/lib/upi-qr";

export const Route = createFileRoute("/admin/invoices/$invoiceId")({
  head: () => ({ meta: [{ title: "Invoice · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <InvoiceDetail />
    </RoleGuard>
  ),
});

function fmtISO(iso?: string | null) {
  if (!iso || iso.length < 10) return iso ?? "";
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

function fmtMoney(n: number) {
  return "₹" + Number(n ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function InvoiceDetail() {
  const { invoiceId } = Route.useParams();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const [printQr, setPrintQr] = useState<{ src: string; upiId: string; amount: number } | null>(null);

  const companyName = user?.tenant_name ?? "SipTrack";

  const profileQ = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => adminApi.profile(),
    staleTime: 5 * 60_000,
  });
  const companyCity = profileQ.data?.city ?? null;

  function copyId(id: string) {
    navigator.clipboard.writeText(id).then(() => {
      setCopied(true);
      toast.success("Invoice ID copied");
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const detailQ = useQuery({
    queryKey: ["admin", "invoices", invoiceId, "detail"],
    queryFn: () => adminApi.getInvoice(invoiceId),
  });

  useEffect(() => {
    let cancelled = false;
    const d = detailQ.data;
    const upiId = profileQ.data?.upi_id?.trim();
    if (!d || !upiId) {
      setPrintQr(null);
      return () => {
        cancelled = true;
      };
    }
    const due = Math.max(0, d.invoice.outstanding ?? d.invoice.billed - d.invoice.paid);
    if (due <= 0) {
      setPrintQr(null);
      return () => {
        cancelled = true;
      };
    }
    createUpiQrDataUrl(createUpiQrPayload(upiId, companyName, due))
      .then((src) => {
        if (!cancelled) setPrintQr({ src, upiId, amount: due });
      })
      .catch(() => {
        if (!cancelled) setPrintQr(null);
      });
    return () => {
      cancelled = true;
    };
  }, [companyName, detailQ.data, profileQ.data?.upi_id]);

  const markPaidM = useMutation({
    mutationFn: () => adminApi.markInvoicePaid(invoiceId),
    onSuccess: () => {
      toast.success("Invoice marked paid");
      qc.invalidateQueries({ queryKey: ["admin", "invoices"] });
      qc.invalidateQueries({ queryKey: ["admin", "payments"] });
      qc.invalidateQueries({ queryKey: ["admin", "customers"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const regenerateM = useMutation({
    mutationFn: () => adminApi.regenerateInvoice(invoiceId),
    onSuccess: () => {
      toast.success("Invoice regenerated");
      qc.invalidateQueries({ queryKey: ["admin", "invoices"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function handlePrint() {
    window.print();
  }

  async function handleSavePdf() {
    const d = detailQ.data;
    if (!d) return;
    const pdf = await buildInvoicePdf(d, {
      name: companyName,
      city: companyCity ?? undefined,
      upiId: profileQ.data?.upi_id ?? null,
    });
    pdf.save(`${d.invoice.id ?? "invoice"}.pdf`);
  }

  async function openWhatsApp() {
    const d = detailQ.data;
    if (!d) return;
    const inv = d.invoice;
    const cust = d.customer;
    const ls = d.lines ?? [];
    const phone = (cust?.phone ?? "").replace(/\D/g, "");

    // Build PDF blob
    const pdf = await buildInvoicePdf(d, {
      name: companyName,
      city: companyCity ?? undefined,
      upiId: profileQ.data?.upi_id ?? null,
    });
    const pdfBlob = pdf.output("blob");
    const pdfFile = new File([pdfBlob], `${inv.id ?? "invoice"}.pdf`, { type: "application/pdf" });

    // Mobile: try native share sheet (shares actual PDF to WhatsApp / any app)
    if (typeof navigator.share === "function" && navigator.canShare?.({ files: [pdfFile] })) {
      try {
        await navigator.share({
          files: [pdfFile],
          title: `Invoice ${inv.id ?? ""}`,
          text: `Invoice from ${companyName} for ${cust?.name ?? inv.customer_name ?? ""} — ${inv.month_label ?? inv.month ?? ""}`,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return; // user cancelled
      }
    }

    // Desktop fallback: open WhatsApp with a text summary
    const fmtAmt = (n: number) =>
      "Rs. " + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const dueDate = inv.due_date
      ? new Date(inv.due_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
      : "";
    const lineRows = ls.map((l) => {
      const parts: string[] = [];
      if (l.date) parts.push(fmtISO(l.date));
      parts.push(l.product);
      parts.push(`\u00d7${l.qty}`);
      parts.push(`@ ${fmtAmt(l.rate)}`);
      parts.push(`= *${fmtAmt(l.amount)}*`);
      return parts.join("  ");
    });
    const statusIcon = inv.status === "Paid" ? "\u2705" : inv.status === "Overdue" ? "\ud83d\udd34" : "\ud83d\udfe1";
    const outstanding = inv.outstanding ?? (inv.billed - inv.paid);
    const msgLines: string[] = [
      `*\ud83e\uddfe ${companyName} Invoice*`,
      ``,
      `*Invoice:* ${inv.id ?? invoiceId}`,
      `*Customer:* ${cust?.name ?? inv.customer_name ?? ""}`,
      ...(cust?.area ? [`*Area:* ${cust.area}`] : []),
      `*Period:* ${inv.month_label ?? inv.month ?? ""}`,
      `*Due Date:* ${dueDate}`,
      `*Status:* ${statusIcon} ${inv.status ?? ""}`,
      ``,
      `*\ud83d\udcb0 Summary:*`,
      `Billed:  ${fmtAmt(inv.billed)}`,
      `Paid:    ${fmtAmt(inv.paid)}`,
      `*Balance: ${fmtAmt(Math.max(0, outstanding))}${outstanding <= 0 ? " \u2705" : ""}*`,
      ``,
      `*\ud83d\udce6 Delivery Details:*`,
      ...lineRows,
      ``,
      `Thank you for choosing ${companyName}! \ud83d\ude4f`,
    ];
    const text = encodeURIComponent(msgLines.join("\n"));
    window.open(phone ? `https://wa.me/91${phone}?text=${text}` : `https://wa.me/?text=${text}`, "_blank");
  }

  // ── Loading skeleton ────────────────────────────────────────────────────────
  if (detailQ.isLoading) {
    return (
      <AdminDashboardShell
        roleLabel={companyName} roleSubtitle="Admin Console"
      >
        <div className="space-y-4">
          <Skeleton className="h-10 w-48 rounded-xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </AdminDashboardShell>
    );
  }

  const detail = detailQ.data;
  if (!detail || !detail.invoice) {
    return (
      <AdminDashboardShell
        roleLabel={companyName} roleSubtitle="Admin Console"
      >
        <div className="flex flex-col items-center gap-4 py-16">
          <p className="text-muted-foreground">This invoice could not be loaded.</p>
          <Button variant="outline" onClick={() => router.history.back()}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Go back
          </Button>
        </div>
      </AdminDashboardShell>
    );
  }

  const invoice = detail.invoice;
  const customer = detail.customer;
  const lines = detail.lines ?? [];
  const hasDate = lines.some((l) => !!l.date);
  const subtotal = lines.reduce((s, r) => s + (r.amount ?? 0), 0);
  const outstanding = invoice.outstanding ?? (invoice.billed - invoice.paid);
  const statusTone = invoice.status === "Paid" ? "success" : invoice.status === "Overdue" ? "danger" : "warning";

  return (
    <AdminDashboardShell
      roleLabel={companyName}
      roleSubtitle="Admin Console"
      title={invoice.id ?? `Invoice #${invoiceId}`}
      subtitle={`${invoice.month_label ?? invoice.month ?? ""} · ${customer?.name ?? invoice.customer_name ?? ""}`}
    >
      {/* ── Print styles ─────────────────────────────────────────────────────── */}
      <style>{`
        @media print {
          /* Hide everything on the page */
          body * { visibility: hidden !important; }
          /* Show only the invoice print area and its children */
          #invoice-print-area,
          #invoice-print-area * { visibility: visible !important; }
          /* Position the invoice at top-left of the page */
          #invoice-print-area {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            padding: 24px !important;
            background: white !important;
          }
          /* Remove card chrome for print */
          #invoice-print-area .print-card {
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
          /* Ensure table rows don't break across pages */
          #invoice-print-area tr {
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* ── Action bar (hidden when printing) ─────────────────────────────── */}
      <div className="mb-5 flex flex-wrap items-center gap-2 print:hidden">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/admin/invoices">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </Link>
        </Button>

        <div className="ml-auto flex flex-wrap gap-2">
          {invoice.status !== "Paid" && (
            <Button
              size="sm" variant="outline"
              disabled={markPaidM.isPending}
              onClick={() => markPaidM.mutate()}
            >
              {markPaidM.isPending
                ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                : <CheckCircle2 className="mr-1.5 h-4 w-4" />}
              Mark paid
            </Button>
          )}
          <Button
            size="sm" variant="outline"
            disabled={regenerateM.isPending}
            onClick={() => regenerateM.mutate()}
          >
            {regenerateM.isPending
              ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              : <RefreshCw className="mr-1.5 h-4 w-4" />}
            Regenerate
          </Button>
          <Button
            size="sm" variant="outline"
            className="text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700"
            disabled={!detailQ.data}
            onClick={openWhatsApp}
          >
            <Send className="mr-1.5 h-4 w-4" /> WhatsApp
          </Button>
          <Button
            size="sm" variant="outline"
            onClick={handleSavePdf}
          >
            <FileDown className="mr-1.5 h-4 w-4" />
            Save PDF
          </Button>
          <Button size="sm" onClick={handlePrint}>
            <Printer className="mr-1.5 h-4 w-4" /> Print
          </Button>
        </div>
      </div>

      {/* ── Invoice card (printable) ───────────────────────────────────────── */}
      <div id="invoice-print-area" className="mx-auto max-w-3xl">
        <div className="print-card rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">

          {/* Invoice header */}
          <div className="flex items-start justify-between border-b border-border px-6 py-5 sm:px-8">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <IndianRupee className="h-6 w-6" />
              </div>
              <div>
                <div className="text-lg font-bold leading-tight">{companyName}</div>
                {companyCity && (
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-2.5 w-2.5 shrink-0" />
                    {companyCity}
                  </div>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-1.5">
                <span className="font-mono text-sm font-bold text-foreground">{invoice.id}</span>
                <button
                  onClick={() => copyId(invoice.id ?? invoiceId)}
                  aria-label="Copy invoice ID"
                  title="Copy invoice ID"
                  className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors print:hidden"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">{invoice.month_label ?? invoice.month}</div>
              <div className="mt-1.5">
                <StatusBadge tone={statusTone}>{invoice.status}</StatusBadge>
              </div>
            </div>
          </div>

          {/* Customer + meta info grid */}
          <div className="grid grid-cols-1 gap-0 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 border-b border-border">
            {/* Billed to */}
            <div className="px-6 py-5 sm:px-8">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Billed To</div>
              <div className="font-semibold text-foreground">{customer?.name ?? invoice.customer_name}</div>
              <div className="mt-1 space-y-1 text-sm text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <Hash className="h-3 w-3 shrink-0" />
                  {customer?.id ?? invoice.customer_id}
                </div>
                {customer?.phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3 w-3 shrink-0" />
                    {customer.phone}
                  </div>
                )}
                {customer?.area && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {customer.area}
                  </div>
                )}
                {customer?.address && (
                  <div className="pl-4.5 text-xs leading-relaxed">{customer.address}</div>
                )}
              </div>
            </div>

            {/* Invoice details */}
            <div className="px-6 py-5 sm:px-8">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Invoice Details</div>
              <dl className="space-y-2 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="h-3 w-3" /> Period
                  </dt>
                  <dd className="font-medium text-right">{invoice.month_label ?? invoice.month}</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted-foreground">Due date</dt>
                  <dd className="font-medium">
                    {new Date(invoice.due_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted-foreground">Deliveries</dt>
                  <dd className="font-semibold">{invoice.delivered ?? lines.length}</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd><StatusBadge tone={statusTone}>{invoice.status}</StatusBadge></dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Line items table */}
          <div className="overflow-x-auto border-b border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  {hasDate && <th className="px-6 py-3 sm:px-8">Date</th>}
                  <th className="px-6 py-3 sm:px-8">Product / Description</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-6 py-3 text-right sm:px-8">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={hasDate ? 5 : 4}
                      className="px-6 py-8 text-center text-muted-foreground sm:px-8"
                    >
                      No deliveries recorded for this period.
                    </td>
                  </tr>
                ) : (
                  lines.map((r, idx) => (
                    <tr key={idx}>
                      {hasDate && (
                        <td className="px-6 py-3.5 font-mono text-xs text-muted-foreground whitespace-nowrap sm:px-8">
                          {fmtISO(r.date)}
                        </td>
                      )}
                      <td className="px-6 py-3.5 font-medium sm:px-8">{r.product}</td>
                      <td className="px-4 py-3.5 text-right tabular-nums">{r.qty}</td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-muted-foreground">
                        {fmtMoney(r.rate)}
                      </td>
                      <td className="px-6 py-3.5 text-right font-semibold tabular-nums sm:px-8">
                        {fmtMoney(r.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex flex-col justify-between gap-5 px-6 py-5 sm:flex-row sm:px-8">
            {printQr && (
              <div className="flex max-w-xs items-center gap-3 rounded-xl border border-border bg-background p-3">
                <img src={printQr.src} alt="UPI payment QR" className="h-24 w-24 shrink-0" />
                <div className="min-w-0 text-sm">
                  <div className="font-semibold">Scan to pay</div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">{printQr.upiId}</div>
                  <div className="mt-1 font-bold text-primary">{fmtMoney(printQr.amount)}</div>
                </div>
              </div>
            )}
            <div className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">{fmtMoney(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Billed</span>
                <span className="tabular-nums">{fmtMoney(invoice.billed)}</span>
              </div>
              <div className="flex justify-between text-green-600">
                <span>Paid</span>
                <span className="tabular-nums">− {fmtMoney(invoice.paid)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2.5 text-base font-bold">
                <span>Amount Due</span>
                <span className={`tabular-nums ${outstanding > 0 ? "text-destructive" : "text-green-600"}`}>
                  {outstanding > 0 ? fmtMoney(outstanding) : "Paid ✓"}
                </span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-border bg-muted/20 px-6 py-4 text-center text-xs text-muted-foreground sm:px-8">
            Thank you for choosing {companyName}. Please retain this invoice for your records.
          </div>
        </div>

        {/* Print-only timestamp shown at bottom */}
        <div className="mt-6 hidden print:block text-center text-xs text-muted-foreground">
          Generated by {companyName} ·{" "}
          {new Intl.DateTimeFormat("en-IN", {
            day: "2-digit", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata",
          }).format(new Date())}{" "}
          IST
        </div>
      </div>
    </AdminDashboardShell>
  );
}
