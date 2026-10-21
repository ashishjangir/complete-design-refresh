import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, TrendingUp, TrendingDown, Scale, Download, RefreshCw } from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { AccountingTabBar } from "@/components/AccountingTabBar";
import { StatCard } from "@/components/StatCard";
import { RoleGuard } from "@/components/RoleGuard";
import { Label } from "@/components/ui/label";
import { DateInput } from "@/components/ui/date-input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { BalanceSheetRowDto } from "@/lib/api-types";
import { todayIndiaISO, cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/accounting/balance-sheet")({
  head: () => ({ meta: [{ title: "Balance Sheet · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <BalanceSheetPage />
    </RoleGuard>
  ),
});

function fmtINR(n: number) {
  return `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
function fmtPDF(n: number) {
  return `Rs.${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function groupRows(rows: BalanceSheetRowDto[]) {
  const map = new Map<string, BalanceSheetRowDto[]>();
  for (const r of rows) {
    const arr = map.get(r.under_group) ?? [];
    arr.push(r);
    map.set(r.under_group, arr);
  }
  return map;
}

function SideTable({ title, rows, tone }: {
  title: string;
  rows: BalanceSheetRowDto[];
  tone: "blue" | "orange";
}) {
  const grouped = useMemo(() => groupRows(rows), [rows]);
  const total   = rows.reduce((s, r) => s + Math.abs(r.amount), 0);

  const headerCls = tone === "blue"
    ? "bg-blue-50/60 text-blue-700 border-blue-100"
    : "bg-orange-50/60 text-orange-700 border-orange-100";
  const totalCls = tone === "blue" ? "text-blue-700" : "text-orange-700";

  return (
    <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)] overflow-hidden flex flex-col">
      <div className={cn("border-b px-5 py-3", headerCls)}>
        <h3 className="font-semibold text-sm uppercase tracking-wide">{title}</h3>
      </div>
      <div className="overflow-x-auto flex-1">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/60 text-xs text-muted-foreground">
              <th className="px-5 py-2 text-left font-medium">Group</th>
              <th className="px-4 py-2 text-left font-medium">Account Head</th>
              <th className="px-5 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-5 py-8 text-center text-xs text-muted-foreground">
                  No {title.toLowerCase()} entries.
                </td>
              </tr>
            ) : (
              Array.from(grouped.entries()).map(([grp, items]) => {
                const grpTotal = items.reduce((s, r) => s + Math.abs(r.amount), 0);
                const showSubtotal = items.length > 1;
                return [
                  ...items.map((item, j) => (
                    <tr key={`${grp}-${j}`} className="border-b border-border/30 hover:bg-muted/20">
                      <td className="px-5 py-2.5 text-xs text-muted-foreground">{j === 0 ? grp : ""}</td>
                      <td className="px-4 py-2.5 font-medium">{item.name}</td>
                      <td className="px-5 py-2.5 text-right font-semibold">{fmtINR(Math.abs(item.amount))}</td>
                    </tr>
                  )),
                  showSubtotal ? (
                    <tr key={`${grp}-subtotal`} className="border-b border-border/50 bg-muted/20">
                      <td className="px-5 py-1.5" />
                      <td className="px-4 py-1.5 text-xs text-muted-foreground italic">Total {grp}</td>
                      <td className={cn("px-5 py-1.5 text-right text-xs font-bold", totalCls)}>{fmtINR(grpTotal)}</td>
                    </tr>
                  ) : null,
                ];
              })
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-border bg-muted/30 font-bold">
              <td colSpan={2} className={cn("px-5 py-3 text-sm uppercase tracking-wide", totalCls)}>
                Total {title}
              </td>
              <td className={cn("px-5 py-3 text-right text-base", totalCls)}>
                {fmtINR(total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ── PDF Export ────────────────────────────────────────────────────────────────
async function exportPDF(opts: {
  tenantName: string;
  asOn: string;
  liabilityRows: BalanceSheetRowDto[];
  assetRows: BalanceSheetRowDto[];
  totalLiabilities: number;
  totalAssets: number;
  isBalanced: boolean;
}) {
  const { jsPDF } = await import("jspdf");
  const autoTable  = (await import("jspdf-autotable")).default;

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pw  = doc.internal.pageSize.getWidth();
  let y     = 14;

  doc.setFontSize(16); doc.setFont("helvetica", "bold");
  doc.text(opts.tenantName, pw / 2, y, { align: "center" }); y += 7;
  doc.setFontSize(12);
  doc.text("Balance Sheet", pw / 2, y, { align: "center" }); y += 5;
  doc.setFontSize(9); doc.setFont("helvetica", "normal");
  doc.text(`As on: ${opts.asOn}`, pw / 2, y, { align: "center" }); y += 2;
  doc.setDrawColor(200, 200, 200); doc.line(14, y + 2, pw - 14, y + 2); y += 8;

  function buildSideBody(rows: BalanceSheetRowDto[], subtotalColor: [number,number,number]) {
    const grouped = groupRows(rows);
    const body: (string | { content: string; styles: object })[][] = [];
    for (const [grp, items] of grouped.entries()) {
      items.forEach((item, j) => {
        body.push([j === 0 ? grp : "", item.name, fmtPDF(Math.abs(item.amount))]);
      });
      if (items.length > 1) {
        const sub = items.reduce((s, r) => s + Math.abs(r.amount), 0);
        body.push([
          "",
          { content: `Total ${grp}`, styles: { fontStyle: "italic", textColor: subtotalColor } },
          { content: fmtPDF(sub), styles: { fontStyle: "bold", halign: "right", textColor: subtotalColor } },
        ]);
      }
    }
    return body;
  }

  const half = (pw - 28 - 6) / 2;
  const colW = [45, 60, 35]; // group | name | amount

  // Liabilities (left half)
  doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(194, 65, 12);
  doc.text("LIABILITIES (CREDIT)", 14, y); doc.setTextColor(0, 0, 0); y += 3;

  autoTable(doc, {
    startY: y, margin: { left: 14, right: pw / 2 + 3 },
    tableWidth: half,
    head: [["Group", "Account Head", "Amount"]],
    body: buildSideBody(opts.liabilityRows, [194, 65, 12]),
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [255, 237, 213], textColor: [194, 65, 12], fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: colW[0] }, 1: { cellWidth: colW[1] }, 2: { cellWidth: colW[2], halign: "right" } },
    foot: [[{ content: "Total Liabilities", colSpan: 2, styles: { fontStyle: "bold", fillColor: [255, 237, 213], textColor: [194, 65, 12] } }, { content: fmtPDF(opts.totalLiabilities), styles: { fontStyle: "bold", halign: "right", fillColor: [255, 237, 213], textColor: [194, 65, 12] } }]],
    footStyles: { fillColor: [255, 237, 213] },
  });
  const liabY = (doc as any).lastAutoTable.finalY;

  // Reset y to after header before drawing assets
  const assetsStartY = y;

  // Assets (right half)
  doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(29, 78, 216);
  doc.text("ASSETS (DEBIT)", pw / 2 + 3, assetsStartY - 3);
  doc.setTextColor(0, 0, 0);

  autoTable(doc, {
    startY: assetsStartY, margin: { left: pw / 2 + 3, right: 14 },
    tableWidth: half,
    head: [["Group", "Account Head", "Amount"]],
    body: buildSideBody(opts.assetRows, [29, 78, 216]),
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [219, 234, 254], textColor: [29, 78, 216], fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: colW[0] }, 1: { cellWidth: colW[1] }, 2: { cellWidth: colW[2], halign: "right" } },
    foot: [[{ content: "Total Assets", colSpan: 2, styles: { fontStyle: "bold", fillColor: [219, 234, 254], textColor: [29, 78, 216] } }, { content: fmtPDF(opts.totalAssets), styles: { fontStyle: "bold", halign: "right", fillColor: [219, 234, 254], textColor: [29, 78, 216] } }]],
    footStyles: { fillColor: [219, 234, 254] },
  });
  const assetsY = (doc as any).lastAutoTable.finalY;

  y = Math.max(liabY, assetsY) + 6;

  // Balance check banner
  const balanced = opts.isBalanced;
  const bc: [number,number,number] = balanced ? [21,128,61] : [185,28,28];
  doc.setFillColor(...bc); doc.setDrawColor(...bc);
  doc.roundedRect(14, y, pw - 28, 8, 2, 2, "FD");
  doc.setTextColor(255, 255, 255); doc.setFontSize(8.5); doc.setFont("helvetica", "bold");
  doc.text(balanced ? "Balance Sheet Balanced ✓" : `Difference: ${fmtPDF(Math.abs(opts.totalAssets - opts.totalLiabilities))}`, pw / 2, y + 5, { align: "center" });
  doc.setTextColor(0, 0, 0); y += 13;

  // Footer
  const pageCount = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7); doc.setFont("helvetica", "normal"); doc.setTextColor(150, 150, 150);
    doc.text(`Generated by ${opts.tenantName} · ${new Date().toLocaleString("en-IN")} · Page ${i} of ${pageCount}`,
      pw / 2, doc.internal.pageSize.getHeight() - 6, { align: "center" });
  }

  doc.save(`BalanceSheet_${opts.asOn}.pdf`);
}

// ── Page ──────────────────────────────────────────────────────────────────────
function BalanceSheetPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const today = todayIndiaISO();
  const [asOn, setAsOn]         = useState(today);
  const [exporting, setExporting] = useState(false);

  const bsQ = useQuery({
    queryKey: ["admin", "accounting", "balance-sheet", asOn],
    queryFn: () => adminApi.getBalanceSheet(asOn),
  });

  const rows = bsQ.data ?? [];
  const nonZeroRows   = rows.filter((r) => Math.abs(r.amount) >= 0.01);
  const assetRows     = nonZeroRows.filter((r) => r.entry_side === "Debit");
  const liabilityRows = nonZeroRows.filter((r) => r.entry_side === "Credit");

  const totalAssets      = assetRows.reduce((s, r) => s + Math.abs(r.amount), 0);
  const totalLiabilities = liabilityRows.reduce((s, r) => s + Math.abs(r.amount), 0);
  const isBalanced       = Math.abs(totalAssets - totalLiabilities) < 0.01;

  async function handleExport() {
    setExporting(true);
    try {
      await exportPDF({ tenantName: user?.tenant_name ?? "SipTrack", asOn, liabilityRows, assetRows, totalLiabilities, totalAssets, isBalanced });
    } finally { setExporting(false); }
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Balance Sheet"
      subtitle="Assets and liabilities as on date"
    >
      <AccountingTabBar />

      <div className="mb-5 flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">As on Date</Label>
          <DateInput value={asOn} onChange={setAsOn} className="w-36" />
        </div>
        {!bsQ.isLoading && rows.length > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
            <Scale className="h-4 w-4 text-muted-foreground" />
            <span className={cn("font-semibold", isBalanced ? "text-success" : "text-destructive")}>
              {isBalanced ? "Balanced ✓" : `Difference: ${fmtINR(Math.abs(totalAssets - totalLiabilities))}`}
            </span>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="icon" className="rounded-xl" onClick={() => qc.invalidateQueries({ queryKey: ["admin", "accounting", "balance-sheet"] })} title="Refresh">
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

      {bsQ.isLoading ? (
        <div className="space-y-3">
          {[1,2,3,4,5,6].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-border text-sm text-muted-foreground gap-2">
          <Layers className="h-5 w-5" />
          No balance sheet data for this date.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <StatCard label="Total Assets" value={fmtINR(totalAssets)} icon={TrendingUp} tone="primary" />
            <StatCard label="Total Liabilities" value={fmtINR(totalLiabilities)} icon={TrendingDown} tone="warning" />
            <StatCard label="Difference" value={fmtINR(Math.abs(totalAssets - totalLiabilities))} icon={Scale} tone={isBalanced ? "success" : "primary"} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SideTable title="Liabilities (Credit)" rows={liabilityRows} tone="orange" />
            <SideTable title="Assets (Debit)" rows={assetRows} tone="blue" />
          </div>

          <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-6 py-4",
            isBalanced ? "border-success/30 bg-success/10" : "border-destructive/30 bg-destructive/10")}>
            <span className="text-sm font-medium text-muted-foreground">Assets = Liabilities + Capital</span>
            <span className={cn("font-bold text-base", isBalanced ? "text-success" : "text-destructive")}>
              {fmtINR(totalAssets)} {isBalanced ? "=" : "≠"} {fmtINR(totalLiabilities)}
              {isBalanced ? " ✓" : ` (Diff: ${fmtINR(Math.abs(totalAssets - totalLiabilities))})`}
            </span>
          </div>
        </div>
      )}
    </AdminDashboardShell>
  );
}
