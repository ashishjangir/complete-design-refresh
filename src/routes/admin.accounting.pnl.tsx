import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, Percent, Download, RefreshCw } from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { AccountingTabBar } from "@/components/AccountingTabBar";
import { StatCard } from "@/components/StatCard";
import { RoleGuard } from "@/components/RoleGuard";
import { Label } from "@/components/ui/label";
import { DateInput } from "@/components/ui/date-input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format, parseISO, startOfMonth } from "date-fns";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { ProfitLossRowDto } from "@/lib/api-types";
import { todayIndiaISO, cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/accounting/pnl")({
  head: () => ({ meta: [{ title: "Profit & Loss · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <PnLPage />
    </RoleGuard>
  ),
});

function fmtINR(n: number) {
  return `Rs.${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function fmtINRDisplay(n: number) {
  return `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function groupByUnderGroup(rows: ProfitLossRowDto[]) {
  const map = new Map<string, { name: string; amount: number }[]>();
  for (const r of rows) {
    const grp = map.get(r.under_group) ?? [];
    grp.push({ name: r.name, amount: r.amount });
    map.set(r.under_group, grp);
  }
  return map;
}

function SectionTable({ title, rows, totalLabel, totalAmount, totalClass, emptyLabel }: {
  title: string;
  rows: ProfitLossRowDto[];
  totalLabel: string;
  totalAmount: number;
  totalClass: string;
  emptyLabel?: string;
}) {
  const grouped = useMemo(() => groupByUnderGroup(rows), [rows]);

  return (
    <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)] overflow-hidden">
      <div className="border-b border-border bg-muted/30 px-5 py-3">
        <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">{title}</h3>
      </div>
      <div className="overflow-x-auto">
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
                  {emptyLabel ?? "No entries."}
                </td>
              </tr>
            ) : (
              Array.from(grouped.entries()).map(([grp, items]) => {
                const grpTotal     = items.reduce((s, r) => s + Math.abs(r.amount), 0);
                const showSubtotal = items.length > 1;
                return [
                  ...items.map((item, j) => (
                    <tr key={`${grp}-${j}`} className="border-b border-border/30 hover:bg-muted/20">
                      <td className="px-5 py-2.5 text-muted-foreground text-xs">{j === 0 ? grp : ""}</td>
                      <td className="px-4 py-2.5 font-medium">{item.name}</td>
                      <td className="px-5 py-2.5 text-right font-semibold">{fmtINRDisplay(Math.abs(item.amount))}</td>
                    </tr>
                  )),
                  showSubtotal ? (
                    <tr key={`${grp}-subtotal`} className="border-b border-border/50 bg-muted/20">
                      <td className="px-5 py-1.5" />
                      <td className="px-4 py-1.5 text-xs text-muted-foreground italic">Total {grp}</td>
                      <td className={cn("px-5 py-1.5 text-right text-xs font-bold", totalClass)}>{fmtINRDisplay(grpTotal)}</td>
                    </tr>
                  ) : null,
                ];
              })
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-border bg-muted/30 font-bold">
              <td colSpan={2} className={cn("px-5 py-3 text-sm", totalClass)}>{totalLabel}</td>
              <td className={cn("px-5 py-3 text-right text-base", totalClass)}>{fmtINRDisplay(Math.abs(totalAmount))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ── PDF export ──────────────────────────────────────────────────────────────
async function exportPDF(opts: {
  tenantName: string;
  from: string;
  to: string;
  tradingCreditRows: ProfitLossRowDto[];
  tradingDebitRows: ProfitLossRowDto[];
  tradingCreditTotal: number;
  tradingDebitTotal: number;
  grossProfit: number;
  plCreditRows: ProfitLossRowDto[];
  plDebitRows: ProfitLossRowDto[];
  plCreditTotal: number;
  plDebitTotal: number;
  netProfit: number;
}) {
  const { jsPDF } = await import("jspdf");
  const autoTable  = (await import("jspdf-autotable")).default;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pw  = doc.internal.pageSize.getWidth();
  let y     = 14;

  // ── Header ─────────────────────────────────────────────────────────────
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(opts.tenantName, pw / 2, y, { align: "center" });
  y += 7;

  doc.setFontSize(12);
  doc.text("Profit & Loss Statement", pw / 2, y, { align: "center" });
  y += 5;

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`Period: ${opts.from}  to  ${opts.to}`, pw / 2, y, { align: "center" });
  y += 2;
  doc.setDrawColor(200, 200, 200);
  doc.line(14, y + 2, pw - 14, y + 2);
  y += 7;

  const colWidths = [55, 85, 40]; // group | account head | amount
  const tableOpts = (head: string[][], body: (string | { content: string; styles: object }[][])): object => ({
    startY: y,
    margin: { left: 14, right: 14 },
    tableWidth: pw - 28,
    head,
    body,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [245, 245, 245], textColor: [80, 80, 80], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: colWidths[0] },
      1: { cellWidth: colWidths[1] },
      2: { cellWidth: colWidths[2], halign: "right" },
    },
  });

  function buildBody(rows: ProfitLossRowDto[], subtotalColor: [number, number, number]) {
    const grouped = groupByUnderGroup(rows);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: any[][] = [];
    for (const [grp, items] of grouped.entries()) {
      items.forEach((item, j) => {
        body.push([j === 0 ? grp : "", item.name, fmtINR(Math.abs(item.amount))]);
      });
      if (items.length > 1) {
        const sub = items.reduce((s, r) => s + Math.abs(r.amount), 0);
        body.push([
          "",
          { content: `Total ${grp}`, styles: { fontStyle: "italic", textColor: subtotalColor } },
          { content: fmtINR(sub), styles: { fontStyle: "bold", halign: "right", textColor: subtotalColor } },
        ]);
      }
    }
    return body;
  }

  // ── Trading Account ─────────────────────────────────────────────────────
  if (opts.tradingCreditRows.length > 0 || opts.tradingDebitRows.length > 0) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(60, 60, 60);
    doc.text("TRADING ACCOUNT", pw / 2, y, { align: "center" });
    y += 5;

    if (opts.tradingCreditRows.length > 0) {
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(21, 128, 61);
      doc.text("Sales / Revenue (Credit)", 14, y);
      doc.setTextColor(0, 0, 0);
      y += 3;

      autoTable(doc, {
        ...tableOpts(
          [["Group", "Account Head", "Amount"]],
          buildBody(opts.tradingCreditRows, [21, 128, 61]),
        ),
        startY: y,
        foot: [[{ content: "Total Sales", colSpan: 2, styles: { fontStyle: "bold", fillColor: [240, 253, 244], textColor: [21, 128, 61] } }, { content: fmtINR(opts.tradingCreditTotal), styles: { fontStyle: "bold", halign: "right", fillColor: [240, 253, 244], textColor: [21, 128, 61] } }]],
        footStyles: { fillColor: [240, 253, 244] },
      });
      y = (doc as any).lastAutoTable.finalY + 4;
    }

    if (opts.tradingDebitRows.length > 0) {
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(185, 28, 28);
      doc.text("Cost of Goods / Direct Expenses (Debit)", 14, y);
      doc.setTextColor(0, 0, 0);
      y += 3;

      autoTable(doc, {
        ...tableOpts(
          [["Group", "Account Head", "Amount"]],
          buildBody(opts.tradingDebitRows, [185, 28, 28]),
        ),
        startY: y,
        foot: [[{ content: "Total Cost", colSpan: 2, styles: { fontStyle: "bold", fillColor: [255, 241, 242], textColor: [185, 28, 28] } }, { content: fmtINR(opts.tradingDebitTotal), styles: { fontStyle: "bold", halign: "right", fillColor: [255, 241, 242], textColor: [185, 28, 28] } }]],
        footStyles: { fillColor: [255, 241, 242] },
      });
      y = (doc as any).lastAutoTable.finalY + 4;
    }

    // Gross profit/loss banner
    const gpColor: [number, number, number] = opts.grossProfit >= 0 ? [21, 128, 61] : [185, 28, 28];
    doc.setFillColor(...gpColor);
    doc.setDrawColor(...gpColor);
    doc.roundedRect(14, y, pw - 28, 8, 2, 2, "FD");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text(opts.grossProfit >= 0 ? "Gross Profit" : "Gross Loss", 18, y + 5);
    doc.text(fmtINR(Math.abs(opts.grossProfit)), pw - 18, y + 5, { align: "right" });
    doc.setTextColor(0, 0, 0);
    y += 13;
  }

  // ── P&L Account ─────────────────────────────────────────────────────────
  if (opts.plCreditRows.length > 0 || opts.plDebitRows.length > 0) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(60, 60, 60);
    doc.text("PROFIT & LOSS ACCOUNT", pw / 2, y, { align: "center" });
    y += 5;

    if (opts.plCreditRows.length > 0) {
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(21, 128, 61);
      doc.text("Other Income / Indirect Income (Credit)", 14, y);
      doc.setTextColor(0, 0, 0);
      y += 3;

      autoTable(doc, {
        ...tableOpts(
          [["Group", "Account Head", "Amount"]],
          buildBody(opts.plCreditRows, [21, 128, 61]),
        ),
        startY: y,
        foot: [[{ content: "Total Other Income", colSpan: 2, styles: { fontStyle: "bold", fillColor: [240, 253, 244], textColor: [21, 128, 61] } }, { content: fmtINR(opts.plCreditTotal), styles: { fontStyle: "bold", halign: "right", fillColor: [240, 253, 244], textColor: [21, 128, 61] } }]],
        footStyles: { fillColor: [240, 253, 244] },
      });
      y = (doc as any).lastAutoTable.finalY + 4;
    }

    if (opts.plDebitRows.length > 0) {
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(185, 28, 28);
      doc.text("Operating Expenses / Indirect Expenses (Debit)", 14, y);
      doc.setTextColor(0, 0, 0);
      y += 3;

      autoTable(doc, {
        ...tableOpts(
          [["Group", "Account Head", "Amount"]],
          buildBody(opts.plDebitRows, [185, 28, 28]),
        ),
        startY: y,
        foot: [[{ content: "Total Expenses", colSpan: 2, styles: { fontStyle: "bold", fillColor: [255, 241, 242], textColor: [185, 28, 28] } }, { content: fmtINR(opts.plDebitTotal), styles: { fontStyle: "bold", halign: "right", fillColor: [255, 241, 242], textColor: [185, 28, 28] } }]],
        footStyles: { fillColor: [255, 241, 242] },
      });
      y = (doc as any).lastAutoTable.finalY + 4;
    }

    // Net profit/loss banner
    const npColor: [number, number, number] = opts.netProfit >= 0 ? [21, 128, 61] : [185, 28, 28];
    doc.setFillColor(...npColor);
    doc.setDrawColor(...npColor);
    doc.roundedRect(14, y, pw - 28, 8, 2, 2, "FD");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text(opts.netProfit >= 0 ? "Net Profit" : "Net Loss", 18, y + 5);
    doc.text(fmtINR(Math.abs(opts.netProfit)), pw - 18, y + 5, { align: "right" });
    doc.setTextColor(0, 0, 0);
    y += 13;
  }

  // ── Footer ──────────────────────────────────────────────────────────────
  const pageCount = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Generated by ${opts.tenantName} · ${new Date().toLocaleString("en-IN")} · Page ${i} of ${pageCount}`,
      pw / 2,
      doc.internal.pageSize.getHeight() - 6,
      { align: "center" },
    );
  }

  doc.save(`PnL_${opts.from}_to_${opts.to}.pdf`);
}

// ── Page ────────────────────────────────────────────────────────────────────
function PnLPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const today = todayIndiaISO();

  const [fromDate, setFromDate] = useState<string>(format(startOfMonth(parseISO(today)), "yyyy-MM-dd"));
  const [toDate, setToDate] = useState<string>(today);
  const [exporting, setExport] = useState(false);

  const plQ = useQuery({
    queryKey: ["admin", "accounting", "pnl", fromDate, toDate],
    queryFn: () => adminApi.getProfitLoss(fromDate, toDate),
  });

  const rows = plQ.data ?? [];

  const tradingDebitRows  = rows.filter((r) => r.report_type === "Trading"    && r.entry_side === "Debit");
  const tradingCreditRows = rows.filter((r) => r.report_type === "Trading"    && r.entry_side === "Credit");
  const plDebitRows       = rows.filter((r) => r.report_type === "ProfitLoss" && r.entry_side === "Debit");
  const plCreditRows      = rows.filter((r) => r.report_type === "ProfitLoss" && r.entry_side === "Credit");

  const tradingDebitTotal  = tradingDebitRows.reduce((s, r) => s + Math.abs(r.amount), 0);
  const tradingCreditTotal = tradingCreditRows.reduce((s, r) => s + Math.abs(r.amount), 0);
  const grossProfit        = tradingCreditTotal - tradingDebitTotal;

  const plDebitTotal  = plDebitRows.reduce((s, r) => s + Math.abs(r.amount), 0);
  const plCreditTotal = plCreditRows.reduce((s, r) => s + Math.abs(r.amount), 0);
  const netProfit     = (tradingCreditTotal + plCreditTotal) - (tradingDebitTotal + plDebitTotal);

  const tradingRows = [...tradingDebitRows, ...tradingCreditRows];
  const plRows      = [...plDebitRows, ...plCreditRows];
  const profitBase  = tradingCreditTotal;

  async function handleExport() {
    setExport(true);
    try {
      await exportPDF({
        tenantName: user?.tenant_name ?? "SipTrack",
        from: fromDate,
        to: toDate,
        tradingCreditRows, tradingDebitRows,
        tradingCreditTotal, tradingDebitTotal,
        grossProfit,
        plCreditRows, plDebitRows,
        plCreditTotal, plDebitTotal,
        netProfit,
      });
    } finally {
      setExport(false);
    }
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Profit & Loss"
      subtitle="Trading account and profit & loss statement"
    >
      <AccountingTabBar />

      {/* Date filters + export */}
      <div className="mb-5 flex flex-wrap items-center gap-3 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <DateInput value={fromDate} onChange={setFromDate} className="h-9 w-[150px]" />

          <DateInput value={toDate} onChange={setToDate} className="h-9" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="icon" className="rounded-xl" onClick={() => qc.invalidateQueries({ queryKey: ["admin", "accounting", "pnl"] })} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
          {rows.length > 0 && (
            <Button
              variant="outline"
              className="rounded-xl gap-2"
              onClick={handleExport}
              disabled={exporting}
            >
              <Download className="h-4 w-4" />
              {exporting ? "Generating…" : "Export PDF"}
            </Button>
          )}
        </div>
      </div>

      {plQ.isLoading ? (
        <div className="space-y-3">
          {[1,2,3,4,5].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-border text-sm text-muted-foreground">
          No P&L data for this period.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <StatCard
              label={grossProfit >= 0 ? "Gross Profit" : "Gross Loss"}
              value={fmtINRDisplay(Math.abs(grossProfit))}
              icon={grossProfit >= 0 ? TrendingUp : TrendingDown}
              tone={grossProfit >= 0 ? "success" : "warning"}
            />
            <StatCard
              label={netProfit >= 0 ? "Net Profit" : "Net Loss"}
              value={fmtINRDisplay(Math.abs(netProfit))}
              icon={netProfit >= 0 ? TrendingUp : TrendingDown}
              tone={netProfit >= 0 ? "success" : "primary"}
            />
            <StatCard
              label={netProfit >= 0 ? "Profit %" : "Loss %"}
              value={profitBase > 0 ? `${Math.round(Math.abs(netProfit / profitBase) * 100)}%` : "—"}
              icon={Percent}
              tone={netProfit >= 0 ? "success" : "warning"}
            />
          </div>

          {/* Trading Account */}
          {tradingRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">TRADING ACCOUNT</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <SectionTable
                  title="Sales / Revenue (Credit)"
                  rows={tradingCreditRows}
                  totalLabel="Total Sales"
                  totalAmount={tradingCreditTotal}
                  totalClass="text-success"
                  emptyLabel="No sales entries."
                />
                <SectionTable
                  title="Cost of Goods / Direct Expenses (Debit)"
                  rows={tradingDebitRows}
                  totalLabel="Total Cost"
                  totalAmount={tradingDebitTotal}
                  totalClass="text-destructive"
                  emptyLabel="No cost entries."
                />
              </div>
              <div className={cn(
                "flex items-center justify-between rounded-2xl border px-6 py-4 font-bold",
                grossProfit >= 0 ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive",
              )}>
                <span className="text-sm uppercase tracking-wide">{grossProfit >= 0 ? "Gross Profit" : "Gross Loss"}</span>
                <span className="text-lg">{fmtINRDisplay(Math.abs(grossProfit))}</span>
              </div>
            </div>
          )}

          {/* P&L Account */}
          {plRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">PROFIT & LOSS ACCOUNT</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <SectionTable
                  title="Other Income / Indirect Income (Credit)"
                  rows={plCreditRows}
                  totalLabel="Total Other Income"
                  totalAmount={plCreditTotal}
                  totalClass="text-success"
                  emptyLabel="No indirect income."
                />
                <SectionTable
                  title="Operating Expenses / Indirect Expenses (Debit)"
                  rows={plDebitRows}
                  totalLabel="Total Expenses"
                  totalAmount={plDebitTotal}
                  totalClass="text-destructive"
                  emptyLabel="No indirect expenses."
                />
              </div>
              <div className={cn(
                "flex items-center justify-between rounded-2xl border px-6 py-4 font-bold",
                netProfit >= 0 ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive",
              )}>
                <span className="text-sm uppercase tracking-wide">{netProfit >= 0 ? "Net Profit" : "Net Loss"}</span>
                <span className="text-lg">{fmtINRDisplay(Math.abs(netProfit))}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminDashboardShell>
  );
}
