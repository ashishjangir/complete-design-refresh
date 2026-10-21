import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ChevronDown, ChevronUp, Trash2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { AccountingTabBar } from "@/components/AccountingTabBar";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { format, startOfMonth } from "date-fns";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { VoucherDto, CreateVoucherLineRequest } from "@/lib/api-types";
import { todayIndiaISO, cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/accounting/vouchers")({
  head: () => ({ meta: [{ title: "Vouchers · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <VouchersPage />
    </RoleGuard>
  ),
});

const VOUCHER_TYPES = ["Journal", "Payment", "Receipt", "Contra", "Debit Note", "Credit Note"];

// Source type badge styling
function sourceBadge(v: VoucherDto) {
  const t = (v.source_type ?? "").toLowerCase();
  const m = (v.source_module ?? "").toLowerCase();
  if (t === "manual" || !t) return { label: "Manual", cls: "bg-muted text-muted-foreground" };
  if (m.includes("billing") || m.includes("invoice")) return { label: "Billing", cls: "bg-blue-50 text-blue-700" };
  if (m.includes("sales")) return { label: "Sales", cls: "bg-amber-50 text-amber-700" };
  if (m.includes("subscription")) return { label: "Subscription", cls: "bg-violet-50 text-violet-700" };
  if (m.includes("payment") || m.includes("collection")) return { label: "Operations", cls: "bg-green-50 text-green-700" };
  return { label: v.source_type ?? "Auto", cls: "bg-primary/10 text-primary" };
}

function fmtINR(n: number) {
  return `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

type LineForm = { account_head_id: string; debit: string; credit: string };

function blankLine(): LineForm {
  return { account_head_id: "", debit: "", credit: "" };
}

function VouchersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const today = todayIndiaISO();

  const [fromDate, setFromDate] = useState<string>(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [toDate, setToDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  const [vType, setVType]         = useState("all");
  const [expandedId, setExpanded] = useState<number | null>(null);
  const [createOpen, setCreate]   = useState(false);

  // Create form state
  const [fType, setFType]       = useState("Journal");
  const [fDate, setFDate]       = useState(today);
  const [fRef, setFRef]         = useState("");
  const [fNarr, setFNarr]       = useState("");
  const [lines, setLines]       = useState<LineForm[]>([blankLine(), blankLine()]);
  const [saving, setSaving]     = useState(false);

  const vouchersQ = useQuery({
    queryKey: ["admin", "accounting", "vouchers", fromDate, toDate, vType],
    queryFn: () => adminApi.listVouchers({
      from: fromDate,
      to: toDate,
      voucher_type: vType === "all" ? undefined : vType,
    }),
  });

  const headsQ = useQuery({
    queryKey: ["admin", "accounting", "heads"],
    queryFn: () => adminApi.listAccountHeads(),
    staleTime: 60_000,
  });

  const heads = headsQ.data ?? [];
  const vouchers = vouchersQ.data ?? [];

  const totalDr = useMemo(() => lines.reduce((s, l) => s + (parseFloat(l.debit) || 0), 0), [lines]);
  const totalCr = useMemo(() => lines.reduce((s, l) => s + (parseFloat(l.credit) || 0), 0), [lines]);
  const balanced = Math.abs(totalDr - totalCr) < 0.01;

  function addLine() { setLines((l) => [...l, blankLine()]); }
  function removeLine(i: number) { setLines((l) => l.filter((_, idx) => idx !== i)); }
  function updateLine(i: number, field: keyof LineForm, val: string) {
    setLines((l) => l.map((row, idx) => idx === i ? { ...row, [field]: val } : row));
  }

  async function handleCreate() {
    if (lines.length < 2) { toast.error("At least 2 lines required"); return; }
    if (!balanced) { toast.error("Total Debit must equal Total Credit"); return; }
    const invalid = lines.find((l) => !l.account_head_id || (parseFloat(l.debit) > 0 && parseFloat(l.credit) > 0));
    if (invalid) { toast.error("Each line must have an account head and only debit OR credit"); return; }

    const payload: CreateVoucherLineRequest[] = lines.map((l) => ({
      account_head_id: parseInt(l.account_head_id),
      debit: parseFloat(l.debit) || 0,
      credit: parseFloat(l.credit) || 0,
    }));

    setSaving(true);
    try {
      await adminApi.createVoucher({
        voucher_type: fType,
        voucher_date: fDate,
        reference: fRef || undefined,
        narration: fNarr || undefined,
        lines: payload,
      });
      toast.success("Voucher created");
      await qc.invalidateQueries({ queryKey: ["admin", "accounting", "vouchers"] });
      setCreate(false);
      setLines([blankLine(), blankLine()]);
      setFRef(""); setFNarr(""); setFType("Journal");
    } catch {
      toast.error("Failed to create voucher");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Vouchers"
      subtitle="Debit/credit vouchers — manual and auto-posted"
    >
      <AccountingTabBar />

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-center gap-3 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <DateInput value={fromDate} onChange={setFromDate} className="h-9 w-[150px]" />

          <DateInput value={toDate} onChange={setToDate} className="h-9" />
        </div>
        <Select value={vType} onValueChange={setVType}>
          <SelectTrigger className="w-40 h-9">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {VOUCHER_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 ml-auto">
          <Button variant="outline" size="icon" className="rounded-xl" onClick={() => qc.invalidateQueries({ queryKey: ["admin", "accounting", "vouchers"] })} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button className="rounded-xl gap-2" onClick={() => setCreate(true)}>
            <Plus className="h-4 w-4" /> New Voucher
          </Button>
        </div>
      </div>

      {/* Voucher list */}
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        {vouchersQ.isLoading ? (
          <div className="space-y-3 p-5">
            {[1,2,3,4].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
          </div>
        ) : vouchers.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
            No vouchers for this period.
          </div>
        ) : (
          <div>
            {/* Desktop header */}
            <div className="hidden border-b border-border px-5 py-3 md:grid md:grid-cols-[120px_110px_100px_1fr_1fr_120px] text-xs font-medium text-muted-foreground">
              <span>Voucher No</span>
              <span>Type</span>
              <span>Date</span>
              <span>Reference</span>
              <span>Narration</span>
              <span>Source</span>
            </div>

            {vouchers.map((v) => {
              const badge = sourceBadge(v);
              const expanded = expandedId === v.id;
              const drTotal = (v.lines ?? []).reduce((s, l) => s + l.debit, 0);
              const crTotal = (v.lines ?? []).reduce((s, l) => s + l.credit, 0);

              return (
                <div key={v.id} className="border-b border-border/60 last:border-0">
                  {/* Row */}
                  <button
                    type="button"
                    className="w-full text-left px-5 py-3 hover:bg-muted/30 transition-colors"
                    onClick={() => setExpanded(expanded ? null : v.id)}
                  >
                    {/* Desktop */}
                    <div className="hidden md:grid md:grid-cols-[120px_110px_100px_1fr_1fr_120px] items-center gap-2 text-sm">
                      <span className="font-semibold font-mono text-primary">{v.voucher_no}</span>
                      <span className="text-muted-foreground">{v.voucher_type}</span>
                      <span className="text-muted-foreground">{v.voucher_date}</span>
                      <span className="truncate">{v.reference || "—"}</span>
                      <span className="truncate text-muted-foreground">{v.narration || "—"}</span>
                      <div className="flex items-center justify-between">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", badge.cls)}>{badge.label}</span>
                        {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                      </div>
                    </div>

                    {/* Mobile */}
                    <div className="md:hidden">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold font-mono text-primary">{v.voucher_no}</span>
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", badge.cls)}>{badge.label}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                        <span>{v.voucher_type}</span>
                        <span>·</span>
                        <span>{v.voucher_date}</span>
                        {v.narration && <><span>·</span><span className="truncate max-w-48">{v.narration}</span></>}
                      </div>
                    </div>
                  </button>

                  {/* Expanded lines */}
                  {expanded && (
                    <div className="border-t border-border/40 bg-muted/10 px-5 py-4">
                      <div className="overflow-x-auto rounded-xl border border-border bg-card">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border text-xs text-muted-foreground">
                              <th className="px-4 py-2 text-left font-medium">Account Head</th>
                              <th className="px-4 py-2 text-right font-medium">Debit</th>
                              <th className="px-4 py-2 text-right font-medium">Credit</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(v.lines ?? []).map((l, i) => (
                              <tr key={i} className="border-b border-border/40 last:border-0">
                                <td className="px-4 py-2">{l.account_head}</td>
                                <td className="px-4 py-2 text-right font-medium text-destructive">
                                  {l.debit > 0 ? fmtINR(l.debit) : "—"}
                                </td>
                                <td className="px-4 py-2 text-right font-medium text-success">
                                  {l.credit > 0 ? fmtINR(l.credit) : "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-border bg-muted/20 text-xs font-semibold">
                              <td className="px-4 py-2 text-muted-foreground uppercase tracking-wide">Total</td>
                              <td className="px-4 py-2 text-right text-destructive">{fmtINR(drTotal)}</td>
                              <td className="px-4 py-2 text-right text-success">{fmtINR(crTotal)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Voucher Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreate}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Manual Voucher</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Header fields */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1.5 sm:col-span-1">
                <Label>Type</Label>
                <Select value={fType} onValueChange={setFType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {VOUCHER_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Date</Label>
                <DateInput value={fDate} onChange={setFDate} max={today} className="w-full" />
              </div>
              <div className="space-y-1.5">
                <Label>Reference</Label>
                <Input placeholder="JV-TEST" value={fRef} onChange={(e) => setFRef(e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-1">
                <Label>Narration</Label>
                <Input placeholder="Description…" value={fNarr} onChange={(e) => setFNarr(e.target.value)} />
              </div>
            </div>

            {/* Lines grid */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Lines</Label>
                <Button type="button" variant="outline" size="sm" className="rounded-lg h-7 text-xs gap-1" onClick={addLine}>
                  <Plus className="h-3 w-3" /> Add line
                </Button>
              </div>

              <div className="rounded-xl border border-border overflow-hidden">
                <div className="grid grid-cols-[1fr_100px_100px_32px] gap-0 border-b border-border bg-muted/30 px-3 py-2 text-xs font-medium text-muted-foreground">
                  <span>Account Head</span>
                  <span className="text-right">Debit (Dr)</span>
                  <span className="text-right">Credit (Cr)</span>
                  <span />
                </div>

                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-[1fr_100px_100px_32px] items-center gap-0 border-b border-border/50 last:border-0 px-3 py-2">
                    <select
                      className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 mr-2"
                      value={l.account_head_id}
                      onChange={(e) => updateLine(i, "account_head_id", e.target.value)}
                    >
                      <option value="">— Select head —</option>
                      {heads.map((h) => (
                        <option key={h.id} value={String(h.id)}>{h.code} · {h.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0"
                      value={l.debit}
                      onChange={(e) => updateLine(i, "debit", e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-right text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 mx-1"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0"
                      value={l.credit}
                      onChange={(e) => updateLine(i, "credit", e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-right text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 mx-1"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-lg text-muted-foreground hover:text-destructive"
                      disabled={lines.length <= 2}
                      onClick={() => removeLine(i)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}

                {/* Totals */}
                <div className="grid grid-cols-[1fr_100px_100px_32px] border-t border-border bg-muted/20 px-3 py-2 text-sm font-semibold">
                  <span className="text-xs text-muted-foreground uppercase tracking-wide self-center">Total</span>
                  <span className={cn("text-right", totalDr > 0 ? "text-destructive" : "text-muted-foreground")}>
                    {fmtINR(totalDr)}
                  </span>
                  <span className={cn("text-right mx-1", totalCr > 0 ? "text-success" : "text-muted-foreground")}>
                    {fmtINR(totalCr)}
                  </span>
                  <span />
                </div>
              </div>

              {!balanced && totalDr > 0 && (
                <p className="mt-2 text-xs text-destructive">
                  Difference: {fmtINR(Math.abs(totalDr - totalCr))} — Debit must equal Credit
                </p>
              )}
              {balanced && totalDr > 0 && (
                <p className="mt-2 text-xs text-success">✓ Balanced</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving || !balanced || totalDr === 0}>
              {saving ? "Saving…" : "Post Voucher"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminDashboardShell>
  );
}
