import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Lock, Search, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { AccountingTabBar } from "@/components/AccountingTabBar";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { AccountHeadDto } from "@/lib/api-types";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

export const Route = createFileRoute("/admin/accounting/account-heads")({
  head: () => ({ meta: [{ title: "Account Heads · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <AccountHeadsPage />
    </RoleGuard>
  ),
});

const REPORT_TYPES = ["BalanceSheet", "ProfitLoss", "Trading"];

const NATURE_CHIP: Record<string, string> = {
  Asset:     "bg-blue-50 text-blue-700",
  Liability: "bg-orange-50 text-orange-700",
  Income:    "bg-green-50 text-green-700",
  Expense:   "bg-red-50 text-red-700",
};

const RT_CHIP: Record<string, string> = {
  BalanceSheet: "bg-violet-50 text-violet-700",
  ProfitLoss:   "bg-amber-50 text-amber-700",
  Trading:      "bg-cyan-50 text-cyan-700",
};

// Cascading options — derived from report_type selection
const NATURES_FOR_REPORT: Record<string, string[]> = {
  Trading:      ["Income", "Expense"],
  ProfitLoss:   ["Income", "Expense"],
  BalanceSheet: ["Asset", "Liability"],
};

function entrySide(nature: string): "Debit" | "Credit" {
  return nature === "Asset" || nature === "Expense" ? "Debit" : "Credit";
}

const ENTRY_SIDE_CHIP: Record<string, string> = {
  Debit:  "bg-rose-50 text-rose-700",
  Credit: "bg-emerald-50 text-emerald-700",
};

const UNDER_GROUPS_FOR: Record<string, Record<string, string[]>> = {
  Trading: {
    Income:  ["Sales", "Trading Income"],
    Expense: ["Purchase", "Direct Expense"],
  },
  ProfitLoss: {
    Income:  ["Indirect Income"],
    Expense: ["Indirect Expense"],
  },
  BalanceSheet: {
    Asset:     ["Current Assets", "Fixed Assets", "Loans & Advances", "Other Assets"],
    Liability: ["Current Liabilities", "Capital", "Loans", "Duties & Taxes"],
  },
};

// All distinct natures for the filter bar
const ALL_NATURES = ["Asset", "Liability", "Income", "Expense"];

type FormState = {
  code: string;
  name: string;
  under_group: string;
  nature: string;
  report_type: string;
  is_active: boolean;
};

const BLANK: FormState = { code: "", name: "", under_group: "", nature: "Asset", report_type: "BalanceSheet", is_active: true };

function AccountHeadsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [search, setSearch]         = useState("");
  const debouncedSearch             = useDebouncedValue(search.trim(), 600);
  const [natFilter, setNatFilter]   = useState("all");
  const [rtFilter, setRtFilter]     = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing]       = useState<AccountHeadDto | null>(null);
  const [form, setForm]             = useState<FormState>(BLANK);
  const [saving, setSaving]         = useState(false);

  const headsQ = useQuery({
    queryKey: ["admin", "accounting", "heads", debouncedSearch, natFilter, rtFilter],
    queryFn: () => adminApi.listAccountHeads({
      search: debouncedSearch || undefined,
      nature: natFilter === "all" ? undefined : natFilter,
      report_type: rtFilter === "all" ? undefined : rtFilter,
    }),
  });

  const heads = headsQ.data ?? [];

  // Derive valid natures and under_groups from the current form's report_type
  const validNatures     = useMemo(() => NATURES_FOR_REPORT[form.report_type] ?? ALL_NATURES, [form.report_type]);
  const validUnderGroups = useMemo(
    () => UNDER_GROUPS_FOR[form.report_type]?.[form.nature] ?? [],
    [form.report_type, form.nature],
  );

  function handleReportTypeChange(rt: string) {
    const natures = NATURES_FOR_REPORT[rt] ?? ALL_NATURES;
    const nature  = natures[0] ?? "";
    const groups  = UNDER_GROUPS_FOR[rt]?.[nature] ?? [];
    setForm((f) => ({ ...f, report_type: rt, nature, under_group: groups[0] ?? "" }));
  }

  function handleNatureChange(nat: string) {
    const groups = UNDER_GROUPS_FOR[form.report_type]?.[nat] ?? [];
    setForm((f) => ({ ...f, nature: nat, under_group: groups[0] ?? "" }));
  }

  function openCreate() {
    setEditing(null);
    setForm(BLANK);
    setDialogOpen(true);
  }

  function openEdit(h: AccountHeadDto) {
    if (h.is_system_head) return;
    setEditing(h);
    setForm({
      code: h.code,
      name: h.name,
      under_group: h.under_group,
      nature: h.nature,
      report_type: h.report_type,
      is_active: h.is_active,
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.code.trim() || !form.name.trim() || !form.under_group.trim()) {
      toast.error("Code, name and group are required");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await adminApi.updateAccountHead(editing.id, form);
        toast.success("Account head updated");
      } else {
        await adminApi.createAccountHead(form);
        toast.success("Account head created");
      }
      await qc.invalidateQueries({ queryKey: ["admin", "accounting", "heads"] });
      setDialogOpen(false);
    } catch {
      toast.error("Failed to save account head");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Account Heads"
      subtitle="Chart of accounts — manage debit/credit heads"
    >
      <AccountingTabBar />

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-9 pl-9 bg-secondary border-transparent focus-visible:bg-card"
            placeholder="Search heads…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={natFilter} onValueChange={setNatFilter}>
          <SelectTrigger className="h-9 w-36">
            <SelectValue placeholder="Nature" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All natures</SelectItem>
            {ALL_NATURES.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={rtFilter} onValueChange={setRtFilter}>
          <SelectTrigger className="h-9 w-40">
            <SelectValue placeholder="Report type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {REPORT_TYPES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 ml-auto">
          <Button variant="outline" size="icon" className="rounded-xl" onClick={() => qc.invalidateQueries({ queryKey: ["admin", "accounting", "heads"] })} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button onClick={openCreate} className="rounded-xl gap-2">
            <Plus className="h-4 w-4" /> New Head
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        {headsQ.isLoading ? (
          <div className="space-y-3 p-5">
            {[1,2,3,4,5].map((i) => <Skeleton key={i} className="h-10 w-full rounded-xl" />)}
          </div>
        ) : heads.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
            No account heads found.
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-5 py-3 text-left font-medium">Code</th>
                    <th className="px-4 py-3 text-left font-medium">Name</th>
                    <th className="px-4 py-3 text-left font-medium">Group</th>
                    <th className="px-4 py-3 text-left font-medium">Nature</th>
                    <th className="px-4 py-3 text-left font-medium">Entry Side</th>
                    <th className="px-4 py-3 text-left font-medium">Report</th>
                    <th className="px-4 py-3 text-left font-medium">Type</th>
                    <th className="px-4 py-3 text-center font-medium">Active</th>
                    <th className="px-5 py-3 text-right font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {heads.map((h) => (
                    <tr key={h.id} className="border-b border-border/50 last:border-0 hover:bg-muted/30">
                      <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{h.code}</td>
                      <td className="px-4 py-3 font-medium">{h.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{h.under_group}</td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", NATURE_CHIP[h.nature] ?? "bg-muted text-muted-foreground")}>
                          {h.nature}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", ENTRY_SIDE_CHIP[entrySide(h.nature)])}>
                          {entrySide(h.nature)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", RT_CHIP[h.report_type] ?? "bg-muted text-muted-foreground")}>
                          {h.report_type}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {h.is_system_head ? (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Lock className="h-3 w-3" /> System
                          </span>
                        ) : (
                          <span className="text-xs text-primary">Custom</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={cn("inline-block h-2 w-2 rounded-full", h.is_active ? "bg-success" : "bg-muted-foreground")} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        {!h.is_system_head && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={() => openEdit(h)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile */}
            <div className="space-y-2 p-4 md:hidden">
              {heads.map((h) => (
                <div
                  key={h.id}
                  className={cn("rounded-xl border border-border/60 bg-muted/20 px-4 py-3", !h.is_system_head && "cursor-pointer hover:bg-muted/40")}
                  onClick={() => openEdit(h)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-medium">{h.name}</div>
                      <div className="mt-0.5 font-mono text-xs text-muted-foreground">{h.code}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", NATURE_CHIP[h.nature] ?? "bg-muted text-muted-foreground")}>{h.nature}</span>
                      {h.is_system_head && <Lock className="h-3 w-3 text-muted-foreground" />}
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span>{h.under_group}</span>
                    <span>·</span>
                    <span className={cn("rounded-full px-1.5 py-0.5 font-semibold", RT_CHIP[h.report_type] ?? "bg-muted text-muted-foreground")}>{h.report_type}</span>
                    <span>·</span>
                    <span className={cn("rounded-full px-1.5 py-0.5 font-semibold", ENTRY_SIDE_CHIP[entrySide(h.nature)])}>{entrySide(h.nature)}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Create / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Account Head" : "New Account Head"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ah-code">Code</Label>
                <Input id="ah-code" placeholder="AC-5001" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ah-name">Name</Label>
                <Input id="ah-name" placeholder="Fuel Expense" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
            </div>

            {/* Report Type drives nature + under_group options */}
            <div className="space-y-1.5">
              <Label>Report Type</Label>
              <Select value={form.report_type} onValueChange={handleReportTypeChange}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REPORT_TYPES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nature</Label>
                <Select value={form.nature} onValueChange={handleNatureChange}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {validNatures.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Under Group</Label>
                <Select
                  value={form.under_group}
                  onValueChange={(v) => setForm((f) => ({ ...f, under_group: v }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Select group" />
                  </SelectTrigger>
                  <SelectContent>
                    {validUnderGroups.length > 0 ? (
                      validUnderGroups.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)
                    ) : (
                      <SelectItem value={form.under_group || "_"} disabled>
                        {form.under_group || "No groups available"}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
                {/* Show current value when editing an old head whose group may not match a preset */}
                {editing && form.under_group && !validUnderGroups.includes(form.under_group) && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Current: <span className="font-medium">{form.under_group}</span> (legacy — consider updating)
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Switch
                id="ah-active"
                checked={form.is_active}
                onCheckedChange={(v) => setForm((f) => ({ ...f, is_active: v }))}
              />
              <Label htmlFor="ah-active">Active</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : editing ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminDashboardShell>
  );
}
