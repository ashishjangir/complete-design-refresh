import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { AccountingTabBar } from "@/components/AccountingTabBar";
import { StatCard } from "@/components/StatCard";
import { RoleGuard } from "@/components/RoleGuard";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Skeleton } from "@/components/ui/skeleton";
import { format, startOfMonth } from "date-fns";
import { Scale, TrendingDown, TrendingUp, Download, RefreshCw } from "lucide-react";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { TrialBalanceRowDto } from "@/lib/api-types";
import { todayIndiaISO, cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/accounting/trial-balance")({
  head: () => ({ meta: [{ title: "Trial Balance · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <TrialBalancePage />
    </RoleGuard>
  ),
});

const NATURE_CHIP: Record<string, string> = {
  Asset:     "bg-blue-50 text-blue-700",
  Liability: "bg-orange-50 text-orange-700",
  Income:    "bg-green-50 text-green-700",
  Expense:   "bg-red-50 text-red-700",
};

function fmtINR(n: number) {
  return `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
function fmtPDF(n: number) {
  return `Rs.${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

// ── PDF Export ────────────────────────────────────────────────────────────────
async function exportTrialBalancePDF(opts: {
  tenantName: string;
  from?: string;
  to?: string;
  rows: TrialBalanceRowDto[];
  totalDr: number;
  totalCr: number;
  isBalanced: boolean;
}) {
  const { jsPDF } = await import("jspdf");
  const autoTable  = (await import("jspdf-autotable")).default;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pw  = doc.internal.pageSize.getWidth();
  let y     = 14;

  doc.setFontSize(16); doc.setFont("helvetica", "bold");
  doc.text(opts.tenantName, pw / 2, y, { align: "center" }); y += 7;
  doc.setFontSize(12);
  doc.text("Trial Balance", pw / 2, y, { align: "center" }); y += 5;
  doc.setFontSize(9); doc.setFont("helvetica", "normal");
  doc.text(`Period: ${opts.from ?? "Start"}  to  ${opts.to ?? "End"}`, pw / 2, y, { align: "center" }); y += 2;
  doc.setDrawColor(200, 200, 200); doc.line(14, y + 2, pw - 14, y + 2); y += 7;

  const body = opts.rows.map((r) => [
    r.code,
    r.name,
    r.under_group,
    r.nature,
    r.debit  > 0 ? fmtPDF(r.debit)  : "—",
    r.credit > 0 ? fmtPDF(r.credit) : "—",
    fmtPDF(r.closing_balance),
    r.balance_type,
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [["Code", "Account Head", "Group", "Nature", "Debit", "Credit", "Closing", "Dr/Cr"]],
    body,
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [245, 245, 245], textColor: [60, 60, 60], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: "auto" },
      2: { cellWidth: 32 },
      3: { cellWidth: 20 },
      4: { cellWidth: 26, halign: "right" },
      5: { cellWidth: 26, halign: "right" },
      6: { cellWidth: 26, halign: "right" },
      7: { cellWidth: 14, halign: "center" },
    },
    foot: [[
      { content: "Grand Total", colSpan: 4, styles: { fontStyle: "bold" } },
      { content: fmtPDF(opts.totalDr), styles: { fontStyle: "bold", halign: "right", textColor: [185, 28, 28] } },
      { content: fmtPDF(opts.totalCr), styles: { fontStyle: "bold", halign: "right", textColor: [21, 128, 61] } },
      { content: fmtPDF(Math.abs(opts.totalDr - opts.totalCr)), styles: { fontStyle: "bold", halign: "right" } },
      { content: opts.isBalanced ? "✓" : "!", styles: { fontStyle: "bold", halign: "center", textColor: opts.isBalanced ? [21,128,61] : [185,28,28] } },
    ]],
    footStyles: { fillColor: [245, 245, 245], textColor: [30, 30, 30] },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 7) {
        const val = data.cell.raw as string;
        data.cell.styles.textColor = val === "Dr" ? [185, 28, 28] : [21, 128, 61];
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 6;
  const bc: [number,number,number] = opts.isBalanced ? [21,128,61] : [185,28,28];
  doc.setFillColor(...bc); doc.setDrawColor(...bc);
  doc.roundedRect(14, finalY, pw - 28, 8, 2, 2, "FD");
  doc.setTextColor(255,255,255); doc.setFontSize(8.5); doc.setFont("helvetica","bold");
  doc.text(opts.isBalanced ? "Trial Balance is Balanced ✓" : `Difference: ${fmtPDF(Math.abs(opts.totalDr - opts.totalCr))}`,
    pw / 2, finalY + 5, { align: "center" });
  doc.setTextColor(0,0,0);

  const pageCount = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7); doc.setFont("helvetica","normal"); doc.setTextColor(150,150,150);
    doc.text(`Generated by ${opts.tenantName} · ${new Date().toLocaleString("en-IN")} · Page ${i} of ${pageCount}`,
      pw / 2, doc.internal.pageSize.getHeight() - 6, { align: "center" });
  }

  doc.save(`TrialBalance_${opts.from}_to_${opts.to}.pdf`);
}

// ── Page ──────────────────────────────────────────────────────────────────────
function TrialBalancePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [fromDate, setFromDate] = useState<string>(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [toDate, setToDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  const [exporting, setExporting] = useState(false);

  const tbQ = useQuery({
    queryKey: ["admin", "accounting", "trial-balance", fromDate, toDate],
    queryFn: () => adminApi.getTrialBalance(fromDate, toDate),
  });

  const rows = tbQ.data ?? [];
  const totalDr   = rows.reduce((s, r) => s + r.debit, 0);
  const totalCr   = rows.reduce((s, r) => s + r.credit, 0);
  const isBalanced = Math.abs(totalDr - totalCr) < 0.01;

  async function handleExport() {
    if (rows.length === 0) return;
    setExporting(true);
    try {
      const from = fromDate || undefined;
      const to = toDate || undefined;
      await exportTrialBalancePDF({ tenantName: user?.tenant_name ?? "SipTrack", rows, totalDr, totalCr, from, to, isBalanced });
    } finally { setExporting(false); }
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Trial Balance"
      subtitle="All account heads with debit/credit totals"
    >
      <AccountingTabBar />

      <div className="mb-5 flex flex-wrap items-center gap-3 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <DateInput value={fromDate} onChange={setFromDate} className="h-9 w-[150px]" />

          <DateInput value={toDate} onChange={setToDate} className="h-9" />
        </div>
        {!tbQ.isLoading && rows.length > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
            <Scale className="h-4 w-4 text-muted-foreground" />
            <span className={cn("font-semibold", isBalanced ? "text-success" : "text-destructive")}>
              {isBalanced ? "Balanced ✓" : `Difference: ${fmtINR(Math.abs(totalDr - totalCr))}`}
            </span>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="icon" className="rounded-xl" onClick={() => qc.invalidateQueries({ queryKey: ["admin", "accounting", "trial-balance"] })} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
          {rows.length > 0 && (
            <Button variant="outline" className="rounded-xl gap-2" onClick={handleExport} disabled={exporting}>
              <Download className="h-4 w-4" />
              {exporting ? "Generating…" : "Export PDF"}
            </Button>
          )}
        </div>
      </div>

      {!tbQ.isLoading && rows.length > 0 && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <StatCard label="Total Debit" value={fmtINR(totalDr)} icon={TrendingDown} tone="warning" />
          <StatCard label="Total Credit" value={fmtINR(totalCr)} icon={TrendingUp} tone="success" />
          <StatCard label="Difference" value={fmtINR(Math.abs(totalDr - totalCr))} icon={Scale} tone={isBalanced ? "success" : "primary"} />
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        {tbQ.isLoading ? (
          <div className="space-y-3 p-5">
            {[1,2,3,4,5,6].map((i) => <Skeleton key={i} className="h-10 w-full rounded-xl" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
            No data for this period.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-5 py-3 text-left font-medium">Code</th>
                    <th className="px-4 py-3 text-left font-medium">Account Head</th>
                    <th className="px-4 py-3 text-left font-medium">Group</th>
                    <th className="px-4 py-3 text-left font-medium">Nature</th>
                    <th className="px-4 py-3 text-right font-medium">Debit</th>
                    <th className="px-4 py-3 text-right font-medium">Credit</th>
                    <th className="px-4 py-3 text-right font-medium">Closing</th>
                    <th className="px-5 py-3 text-center font-medium">Dr/Cr</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-b border-border/50 last:border-0 hover:bg-muted/30">
                      <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{r.code}</td>
                      <td className="px-4 py-3 font-medium">{r.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.under_group}</td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", NATURE_CHIP[r.nature] ?? "bg-muted text-muted-foreground")}>
                          {r.nature}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-destructive">{r.debit  > 0 ? fmtINR(r.debit)  : "—"}</td>
                      <td className="px-4 py-3 text-right font-medium text-success">{r.credit > 0 ? fmtINR(r.credit) : "—"}</td>
                      <td className="px-4 py-3 text-right font-semibold">{fmtINR(r.closing_balance)}</td>
                      <td className="px-5 py-3 text-center">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold",
                          r.balance_type === "Dr" ? "bg-destructive/10 text-destructive" : "bg-success/15 text-success")}>
                          {r.balance_type}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border bg-muted/20 font-bold text-sm">
                    <td colSpan={4} className="px-5 py-3 text-xs text-muted-foreground uppercase tracking-wide">Grand Total</td>
                    <td className="px-4 py-3 text-right text-destructive">{fmtINR(totalDr)}</td>
                    <td className="px-4 py-3 text-right text-success">{fmtINR(totalCr)}</td>
                    <td className="px-4 py-3 text-right">{fmtINR(Math.abs(totalDr - totalCr))}</td>
                    <td className="px-5 py-3 text-center">
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold",
                        isBalanced ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive")}>
                        {isBalanced ? "✓" : "!"}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="space-y-2 p-4 md:hidden">
              {rows.map((r, i) => (
                <div key={i} className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-medium">{r.name}</span>
                      <span className="ml-1.5 font-mono text-xs text-muted-foreground">{r.code}</span>
                    </div>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold",
                      r.balance_type === "Dr" ? "bg-destructive/10 text-destructive" : "bg-success/15 text-success")}>
                      {r.balance_type}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">{r.under_group}</div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <div className="text-muted-foreground">Debit</div>
                      <div className="font-semibold text-destructive">{r.debit > 0 ? fmtINR(r.debit) : "—"}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Credit</div>
                      <div className="font-semibold text-success">{r.credit > 0 ? fmtINR(r.credit) : "—"}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Closing</div>
                      <div className="font-semibold">{fmtINR(r.closing_balance)}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AdminDashboardShell>
  );
}
