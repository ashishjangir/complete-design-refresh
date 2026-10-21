import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  CalendarCheck2, CheckCircle2, AlertCircle, Loader2,
  CheckSquare, Square, Calendar,
} from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import { todayIndiaISO, cn } from "@/lib/utils";
import { toast } from "sonner";
import type { BulkDeliverMonthResponse } from "@/lib/api-types";

export const Route = createFileRoute("/admin/bulk-delivery")({
  head: () => ({ meta: [{ title: "Monthly Invoice · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <BulkDeliveryPage />
    </RoleGuard>
  ),
});

function getDatesInMonth(monthKey: string): string[] {
  if (!monthKey) return [];
  const [year, month] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(year ?? 0, month ?? 0, 0).getDate();
  const dates: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    dates.push(
      `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    );
  }
  return dates;
}

function fmtDate(iso: string) {
  const [, , day] = iso.split("-");
  return parseInt(day ?? "1", 10);
}

function fmtDayName(iso: string) {
  return new Date(iso + "T12:00:00").toLocaleDateString("en-IN", { weekday: "short" });
}

function BulkDeliveryPage() {
  const { user } = useAuth();
  const today = todayIndiaISO();
  const defaultMonth = today.slice(0, 7);

  const [monthKey, setMonthKey] = useState(defaultMonth);
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  const [generateInvoices, setGenerateInvoices] = useState(true);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [result, setResult] = useState<BulkDeliverMonthResponse | null>(null);

  const profileQ = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => adminApi.profile(),
    staleTime: 5 * 60_000,
  });
  const bulkEnabled = profileQ.data?.bulk_monthly_delivery_enabled === true;

  const allDates = useMemo(() => getDatesInMonth(monthKey), [monthKey]);

  const todayOrPastDates = useMemo(
    () => allDates.filter((d) => d <= today),
    [allDates, today],
  );

  function toggleDate(d: string) {
    setSelectedDates((prev) => {
      const next = new Set(prev);
      next.has(d) ? next.delete(d) : next.add(d);
      return next;
    });
  }

  function selectAll() {
    setSelectedDates(new Set(todayOrPastDates));
  }

  function clearAll() {
    setSelectedDates(new Set());
  }

  function selectTillToday() {
    setSelectedDates(new Set(todayOrPastDates));
  }

  function handleMonthChange(val: string) {
    setMonthKey(val);
    setSelectedDates(new Set());
    setResult(null);
  }

  const bulkM = useMutation({
    mutationFn: () =>
      adminApi.bulkDeliverMonth({
        month_key: monthKey,
        generate_invoices: generateInvoices,
        update_existing_invoices: updateExisting,
        selected_dates: Array.from(selectedDates).sort(),
      }),
    onSuccess: (res) => {
      setResult(res);
      setSelectedDates(new Set());
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Monthly Invoice"
      subtitle="Select only the dates that were actually delivered. Unchecked dates will be skipped."
    >
      {profileQ.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-48 rounded-xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : !bulkEnabled ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-12 text-center">
          <AlertCircle className="h-10 w-10 text-muted-foreground/50 mb-4" />
          <p className="text-base font-semibold text-foreground">Feature not enabled</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Monthly bulk delivery mode is not enabled for this account. Contact support to enable it.
          </p>
        </div>
      ) : result ? (
        <ResultCard result={result} onReset={() => setResult(null)} />
      ) : (
        <div className="space-y-6">
          {/* Month picker */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold">Select Month</h2>
            </div>
            <input
              type="month"
              value={monthKey}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="flex h-10 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          {/* Date grid */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-sm font-semibold">
                Select Delivered Dates
                {selectedDates.size > 0 && (
                  <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    {selectedDates.size} selected
                  </span>
                )}
              </h2>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={selectTillToday}>
                  <CheckSquare className="mr-1.5 h-3.5 w-3.5" />
                  Till today
                </Button>
                <Button size="sm" variant="outline" onClick={selectAll}>
                  <CheckSquare className="mr-1.5 h-3.5 w-3.5" />
                  All
                </Button>
                <Button size="sm" variant="outline" onClick={clearAll}>
                  <Square className="mr-1.5 h-3.5 w-3.5" />
                  Clear
                </Button>
              </div>
            </div>

            <p className="mb-4 text-xs text-muted-foreground">
              Tap a date to toggle it. Only checked dates will be marked as delivered — unchecked dates are skipped.
            </p>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {allDates.map((d) => {
                const selected = selectedDates.has(d);
                const isFuture = d > today;
                const dayNum = fmtDate(d);
                const dayName = fmtDayName(d);
                const isSun = dayName === "Sun";

                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDate(d)}
                    className={cn(
                      "relative flex flex-col items-center rounded-xl py-2.5 px-1 text-xs font-medium transition-all",
                      "border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "bg-primary text-primary-foreground border-primary shadow-[var(--shadow-soft)] scale-[1.04]"
                        : isFuture
                        ? "border-border bg-muted/40 text-muted-foreground/50 cursor-pointer"
                        : isSun
                        ? "border-border/60 bg-transparent text-orange-500 hover:bg-secondary"
                        : "border-border bg-transparent text-foreground hover:bg-secondary",
                    )}
                    aria-pressed={selected}
                    aria-label={d}
                  >
                    <span className="text-[10px] font-normal opacity-70 leading-none">{dayName}</span>
                    <span className="mt-0.5 text-sm font-semibold leading-none">{dayNum}</span>
                    {selected && (
                      <span className="mt-0.5 h-1 w-1 rounded-full bg-primary-foreground/70" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Options */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
            <h2 className="text-sm font-semibold mb-4">Bulk Action Options</h2>
            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={generateInvoices}
                  onChange={(e) => setGenerateInvoices(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
                />
                <div>
                  <div className="text-sm font-medium">Generate invoices after bulk delivery</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    New invoices will be created from the delivered logs for the selected dates.
                  </div>
                </div>
              </label>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={updateExisting}
                  onChange={(e) => setUpdateExisting(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
                />
                <div>
                  <div className="text-sm font-medium">Update existing month invoices if already generated</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Existing invoices for this month will be recalculated. Paid amounts are preserved, but billed totals may change.
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* Validation + Submit */}
          {selectedDates.size === 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-warning/40 bg-warning/5 px-4 py-3 text-sm text-warning-foreground">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Select at least one delivered date for this month.
            </div>
          )}

          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={selectedDates.size === 0 || bulkM.isPending}
            onClick={() => setConfirmOpen(true)}
          >
            {bulkM.isPending ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing…</>
            ) : (
              <><CalendarCheck2 className="mr-2 h-4 w-4" /> Bulk Mark Delivered ({selectedDates.size} dates)</>
            )}
          </Button>
        </div>
      )}

      {/* Confirmation dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Monthly Invoice</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  This will mark <strong className="text-foreground">{selectedDates.size} date{selectedDates.size !== 1 ? "s" : ""}</strong> in{" "}
                  <strong className="text-foreground">{monthKey}</strong> as delivered, skip unchecked dates, and optionally generate or update invoices.
                </p>
                {updateExisting && (
                  <p className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-warning-foreground">
                    Existing month invoices will be recalculated from delivered logs. Paid amounts will be preserved, but invoice lines and billed totals may change.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmOpen(false);
                bulkM.mutate();
              }}
            >
              <CalendarCheck2 className="mr-2 h-4 w-4" />
              Confirm & Run
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminDashboardShell>
  );
}

function ResultCard({
  result,
  onReset,
}: {
  result: BulkDeliverMonthResponse;
  onReset: () => void;
}) {
  return (
    <div className="rounded-2xl border border-success/30 bg-success/5 p-6 shadow-[var(--shadow-soft)]">
      <div className="flex items-center gap-2 text-base font-semibold text-success">
        <CheckCircle2 className="h-5 w-5" />
        Bulk delivery complete
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Month <span className="font-medium text-foreground">{result.month_key}</span> — {result.start_date} to {result.end_date}
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Stops marked delivered", value: result.stops_marked_delivered ?? 0 },
          { label: "Delivery logs inserted", value: result.logs_inserted },
          { label: "New invoices created", value: result.invoices_inserted },
          { label: "Invoices updated", value: result.invoices_updated ?? 0 },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-border bg-card p-4">
            <dt className="text-xs text-muted-foreground leading-snug">{label}</dt>
            <dd className="mt-1.5 text-2xl font-bold text-foreground">{value.toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>

      <Button variant="outline" size="sm" className="mt-5" onClick={onReset}>
        Run another month
      </Button>
    </div>
  );
}
