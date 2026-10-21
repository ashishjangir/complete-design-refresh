// @ts-nocheck
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CreditCard, Calendar, Hourglass, AlertTriangle, CheckCircle2, IndianRupee,
  Clock, Sparkles, Users, Loader2, Check, ArrowRight, CalendarClock, X,
} from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { useAuth } from "@/lib/auth";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/api-admin";
import { FALLBACK_PLANS } from "@/lib/plans";
import type {
  AdminSubscriptionDto,
  SubscriptionPlanDto,
  SubscriptionPlanBillingOptionDto,
  CheckoutSessionDto,
} from "@/lib/api-types";

const ORDER_CODE_KEY = "siptrack_pending_order_code";
const UPCOMING_PLAN_KEY = "siptrack_upcoming_plan";

// Shape we persist in localStorage when a payment is confirmed as upcoming
type StoredUpcomingPlan = {
  plan_code: string;
  plan_label: string;
  billing_label: string;
  amount_inr: number;
  currency: string;
  preview_start_date: string;
  preview_end_date: string;
  user_limit_label: string;
  order_code: string;
};

export const Route = createFileRoute("/admin/subscription/")({
  head: () => ({ meta: [{ title: "Subscription · SipTrack" }] }),
  component: AdminSubscriptionPage,
});

// ---------- Helpers ----------

function fmtDate(s: string | null | undefined) {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtMoney(n: number | null | undefined) {
  if (n === null || n === undefined) return "—";
  return `₹${Number(n).toLocaleString("en-IN")}`;
}

function cycleShort(cycle: string) {
  switch (cycle.toLowerCase()) {
    case "month": return "mo";
    case "quarter": return "qtr";
    case "year": return "yr";
    default: return cycle;
  }
}

function cycleLong(cycle: string) {
  switch (cycle.toLowerCase()) {
    case "month": return "month";
    case "quarter": return "quarter";
    case "year": return "year";
    default: return cycle;
  }
}

function savingsHint(o: SubscriptionPlanBillingOptionDto, all: SubscriptionPlanBillingOptionDto[]) {
  const monthly = all.find((x) => x.billing_cycle === "month");
  if (!monthly || o.billing_cycle === "month" || monthly.amount_inr <= 0) return "Billed once per cycle";
  const months = o.billing_cycle === "quarter" ? 3 : o.billing_cycle === "year" ? 12 : 1;
  const fullPrice = monthly.amount_inr * months;
  if (fullPrice <= o.amount_inr) return "Billed once per cycle";
  const saved = fullPrice - o.amount_inr;
  const pct = Math.round((saved / fullPrice) * 100);
  return `Save ${fmtMoney(saved)} (${pct}%) vs monthly`;
}

// Returns true if previewStart is strictly after today (i.e. plan is upcoming)
function isUpcomingDate(previewStart: string | null | undefined): boolean {
  if (!previewStart) return false;
  const start = new Date(previewStart);
  if (Number.isNaN(start.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return start > today;
}

function readStoredUpcomingPlan(): StoredUpcomingPlan | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(UPCOMING_PLAN_KEY);
    return raw ? (JSON.parse(raw) as StoredUpcomingPlan) : null;
  } catch {
    return null;
  }
}

function clearStoredUpcomingPlan() {
  if (typeof window !== "undefined") localStorage.removeItem(UPCOMING_PLAN_KEY);
}

// ---------- Page ----------

function AdminSubscriptionPage() {
  const { user } = useAuth();
  const subQ = useQuery({
    queryKey: ["admin", "subscription"],
    queryFn: () => adminApi.subscription(),
  });
  const plansQ = useQuery({
    queryKey: ["admin", "subscription", "plans"],
    queryFn: () => adminApi.subscriptionPlans(),
    staleTime: 5 * 60 * 1000,
  });

  const plans = useMemo<SubscriptionPlanDto[]>(() => {
    const fromApi = plansQ.data ?? [];
    if (fromApi.length === 0) return FALLBACK_PLANS;
    const fallbackByCode = new Map(FALLBACK_PLANS.map((p) => [p.plan_code.toLowerCase(), p]));
    return fromApi.map((p) => {
      const fb = fallbackByCode.get(p.plan_code.toLowerCase());
      const apiOptions = p.billing_options ?? [];
      // is_purchasable may be absent from the API response — default it so
      // non-trial plans are always purchasable unless the API explicitly
      // returns false.
      const isPurchasable = p.is_purchasable ?? fb?.is_purchasable ?? !p.is_trial;
      return {
        ...p,
        is_purchasable: isPurchasable,
        billing_options: apiOptions.length > 0 ? apiOptions : (fb?.billing_options ?? []),
      };
    });
  }, [plansQ.data]);

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanDto | null>(null);

  // Upcoming plan stored after a successful queued payment — read once on mount
  const [upcomingPlan, setUpcomingPlan] = useState<StoredUpcomingPlan | null>(() =>
    readStoredUpcomingPlan()
  );

  // Auto-clear the upcoming banner once the current subscription has switched
  // to match the upcoming plan (backend midnight scheduler activated it).
  useEffect(() => {
    if (!upcomingPlan || !subQ.data) return;
    const sub = subQ.data;
    // Upcoming has become the current plan when plan_code + start_date match
    if (
      sub.plan_code?.toLowerCase() === upcomingPlan.plan_code.toLowerCase() &&
      sub.start_date === upcomingPlan.preview_start_date
    ) {
      clearStoredUpcomingPlan();
      setUpcomingPlan(null);
    }
  }, [subQ.data, upcomingPlan]);

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Subscription"
      subtitle="Your current plan, billing window, and renewal details."
    >
      {subQ.isLoading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-72 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : subQ.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive">
          Could not load your subscription. {(subQ.error as Error)?.message}
        </div>
      ) : (
        <SubscriptionView sub={subQ.data ?? null} />
      )}

      {upcomingPlan && (
        <UpcomingPlanCard
          upcoming={upcomingPlan}
          onDismiss={() => {
            clearStoredUpcomingPlan();
            setUpcomingPlan(null);
          }}
        />
      )}

      <PlansSection
        plans={plans}
        loading={plansQ.isLoading}
        currentPlanCode={subQ.data?.plan_code ?? null}
        onChoose={(p) => setSelectedPlan(p)}
      />

      <UpiCheckoutDialog
        plan={selectedPlan}
        currentEndDate={subQ.data?.end_date ?? null}
        onClose={() => setSelectedPlan(null)}
        onUpcomingConfirmed={(stored) => setUpcomingPlan(stored)}
      />
    </AdminDashboardShell>
  );
}

// ---------- Upcoming plan banner ----------

function UpcomingPlanCard({
  upcoming, onDismiss,
}: { upcoming: StoredUpcomingPlan; onDismiss: () => void }) {
  return (
    <div className="mt-6 flex items-start gap-3 rounded-2xl border border-blue-500/30 bg-blue-500/5 p-4 shadow-[var(--shadow-soft)]">
      <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-foreground">Upcoming plan scheduled</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{upcoming.plan_label}</span>
          {" · "}{upcoming.billing_label}{" · "}{fmtMoney(upcoming.amount_inr)}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Effective{" "}
          <span className="font-medium text-foreground">{fmtDate(upcoming.preview_start_date)}</span>
          {" "}to{" "}
          <span className="font-medium text-foreground">{fmtDate(upcoming.preview_end_date)}</span>
          . Your current plan stays active until then — activation is automatic.
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Dismiss upcoming plan notice"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

// ---------- Current plan summary ----------

function SubscriptionView({ sub }: { sub: AdminSubscriptionDto | null }) {
  const s = sub;
  const expired = !!s?.is_expired;
  const trial = !!s?.is_trial;
  const daysLeft = s?.days_left ?? null;

  let bannerTone: "danger" | "warning" | "muted" = "muted";
  let bannerTitle = "Plan active";
  let bannerBody = "Your subscription is in good standing.";
  let BannerIcon = CheckCircle2;

  if (expired) {
    bannerTone = "danger";
    bannerTitle = trial ? "Trial expired" : "Plan expired";
    bannerBody = trial
      ? "Your free trial period has ended. Pick a paid plan below to continue using SipTrack."
      : "Your plan has ended. Renew below to continue without interruption.";
    BannerIcon = AlertTriangle;
  } else if (typeof daysLeft === "number" && daysLeft <= 7) {
    bannerTone = "warning";
    bannerTitle = trial
      ? `Trial ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`
      : `Plan renews in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
    bannerBody = "Renew or upgrade below to avoid an interruption.";
    BannerIcon = Clock;
  } else if (trial) {
    bannerTone = "muted";
    bannerTitle = "On free trial";
    bannerBody = `${daysLeft ?? "—"} days remaining in your trial.`;
    BannerIcon = Hourglass;
  }

  return (
    <div className="space-y-6">
      <div className={[
        "flex items-start gap-3 rounded-2xl border p-4",
        bannerTone === "danger" ? "border-destructive/30 bg-destructive/10" :
        bannerTone === "warning" ? "border-amber-500/30 bg-amber-500/10" :
        "border-border bg-secondary/40",
      ].join(" ")}>
        <BannerIcon className={`mt-0.5 h-5 w-5 shrink-0 ${
          bannerTone === "danger" ? "text-destructive" :
          bannerTone === "warning" ? "text-amber-600" : "text-primary"
        }`} />
        <div>
          <p className="font-semibold">{bannerTitle}</p>
          <p className="mt-1 text-sm text-muted-foreground">{bannerBody}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <h3 className="text-base font-semibold">Current plan</h3>
          <p className="text-sm text-muted-foreground">Your active subscription details from the backend.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Detail icon={CreditCard} label="Plan" value={s?.plan_label ?? s?.plan_code} />
            <Detail icon={CheckCircle2} label="Status" value={s?.status} />
            <Detail icon={IndianRupee} label="Plan price" value={fmtMoney(s?.amount_inr)} />
            <Detail icon={Hourglass} label="Trial" value={s?.is_trial ? "Yes" : "No"} />
            <Detail icon={Calendar} label="Starts" value={fmtDate(s?.start_date)} />
            <Detail icon={Calendar} label="Ends" value={fmtDate(s?.end_date)} />
            {s?.trial_ends_at && (
              <Detail icon={Hourglass} label="Trial ends" value={fmtDate(s.trial_ends_at)} />
            )}
            <Detail
              icon={Clock}
              label="Days left"
              value={typeof s?.days_left === "number" ? String(s.days_left) : "—"}
            />
          </div>
        </section>

        <aside className="rounded-2xl border border-border bg-gradient-to-br from-primary to-[oklch(0.4_0.18_258)] p-6 text-primary-foreground shadow-[var(--shadow-elegant)]">
          <div className="text-sm text-white/80 inline-flex items-center gap-2">
            <CreditCard className="h-4 w-4" /> Plan summary
          </div>
          <h3 className="mt-1 text-2xl font-bold">{s?.plan_label ?? s?.plan_code ?? "—"}</h3>
          <div className="mt-6 space-y-2 text-sm">
            <Row k="Status" v={s?.status ?? "—"} />
            <Row k="Price" v={fmtMoney(s?.amount_inr)} />
            <Row k="Starts" v={fmtDate(s?.start_date)} />
            <Row k="Ends" v={fmtDate(s?.end_date)} />
            <Row k="Days left" v={typeof s?.days_left === "number" ? String(s.days_left) : "—"} />
          </div>
          <div className="mt-6 border-t border-white/20 pt-4 text-xs text-white/80">
            Pick a plan below to renew or upgrade. Payments processed securely via UPI Gateway.
          </div>
        </aside>
      </div>
    </div>
  );
}

// ---------- Plan catalog ----------

function PlansSection({
  plans, loading, currentPlanCode, onChoose,
}: {
  plans: SubscriptionPlanDto[];
  loading: boolean;
  currentPlanCode: string | null;
  onChoose: (p: SubscriptionPlanDto) => void;
}) {
  return (
    <section className="mt-8">
      <div>
        <h3 className="text-base font-semibold">Choose a plan</h3>
        <p className="text-sm text-muted-foreground">Pick the plan that fits your team. Switch billing cycles before checkout.</p>
      </div>
      {loading ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((p) => (
            <PlanCard
              key={p.plan_code}
              plan={p}
              isCurrent={!!currentPlanCode && currentPlanCode.toLowerCase() === p.plan_code.toLowerCase()}
              onChoose={() => onChoose(p)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function PlanCard({ plan, isCurrent, onChoose }: {
  plan: SubscriptionPlanDto; isCurrent: boolean; onChoose: () => void;
}) {
  const options = plan.billing_options ?? [];
  const startingAt = options.find((o) => o.billing_cycle === "month") ?? options[0];
  const recommended = plan.plan_code.toLowerCase() === "growth";

  return (
    <div className={[
      "relative flex flex-col rounded-2xl border p-5 transition-shadow",
      recommended
        ? "border-primary/50 bg-primary/5 shadow-[var(--shadow-elegant)]"
        : "border-border bg-card shadow-[var(--shadow-soft)]",
    ].join(" ")}>
      {recommended && (
        <span className="absolute -top-2 right-4 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground shadow">
          Popular
        </span>
      )}
      {isCurrent && (
        <span className="absolute -top-2 left-4 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          <Check className="h-3 w-3" /> Current
        </span>
      )}

      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-lg font-bold">{plan.plan_label}</h4>
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Users className="h-3.5 w-3.5" /> {plan.user_limit_label}
          </p>
        </div>
        {plan.is_trial && <Sparkles className="h-5 w-5 text-amber-500" />}
      </div>

      <div className="mt-4">
        {plan.is_trial ? (
          <div>
            <p className="text-2xl font-bold">Free</p>
            <p className="text-xs text-muted-foreground">7-day trial · no card needed</p>
          </div>
        ) : startingAt ? (
          <div>
            <p className="text-2xl font-bold">
              {fmtMoney(startingAt.amount_inr)}
              <span className="ml-1 text-sm font-normal text-muted-foreground">/ {cycleShort(startingAt.billing_cycle)}</span>
            </p>
            <p className="text-xs text-muted-foreground">Pick any cycle at checkout</p>
          </div>
        ) : (
          <p className="text-2xl font-bold">—</p>
        )}
      </div>

      <ul className="mt-4 flex-1 space-y-1.5 text-sm">
        {options.map((o) => (
          <li key={o.billing_cycle} className="flex items-center justify-between gap-2 text-muted-foreground">
            <span>{o.billing_label}</span>
            <span className="font-medium text-foreground">{plan.is_trial ? "Free" : fmtMoney(o.amount_inr)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5">
        {plan.is_trial ? (
          <Button variant="outline" className="w-full" disabled>Included on signup</Button>
        ) : (
          <Button className="w-full" onClick={onChoose} disabled={plan.is_purchasable === false}>
            {isCurrent ? "Renew" : "Choose plan"}
          </Button>
        )}
      </div>
    </div>
  );
}

// ---------- UPI Gateway checkout dialog (two-step) ----------
// Step 1: pick billing cycle
// Step 2: confirm effective dates (from API response) → redirect to gateway

type DialogStep = "pick_cycle" | "confirm";

function UpiCheckoutDialog({
  plan, currentEndDate, onClose, _onUpcomingConfirmed,
}: {
  plan: SubscriptionPlanDto | null;
  currentEndDate: string | null;
  onClose: () => void;
  _onUpcomingConfirmed: (stored: StoredUpcomingPlan) => void;
}) {
  const open = !!plan;
  const options = plan?.billing_options ?? [];
  const defaultCycle = options.find((o) => o.billing_cycle === "month")?.billing_cycle ?? options[0]?.billing_cycle ?? "month";

  const [step, setStep] = useState<DialogStep>("pick_cycle");
  const [cycle, setCycle] = useState<string>(defaultCycle);
  const [pendingSession, setPendingSession] = useState<CheckoutSessionDto | null>(null);

  // Reset on plan change
  useEffect(() => {
    setCycle(defaultCycle);
    setStep("pick_cycle");
    setPendingSession(null);
  }, [defaultCycle, plan]);

  const selectedOption: SubscriptionPlanBillingOptionDto | undefined =
    options.find((o) => o.billing_cycle === cycle) ?? options[0];

  // Determine if the preview dates represent an upcoming (queued) purchase
  const upcoming = pendingSession ? isUpcomingDate(pendingSession.preview_start_date) : false;

  const checkoutM = useMutation({
    mutationFn: async () => {
      if (!plan || !selectedOption) throw new Error("No plan selected");
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      return adminApi.createSubscriptionCheckout({
        plan_code: plan.plan_code,
        billing_cycle: selectedOption.billing_cycle,
        gateway_name: "upigateway",
        success_url: `${origin}/admin/subscription/success`,
        cancel_url: `${origin}/admin/subscription/cancel`,
      });
    },
    onSuccess: (session) => {
      // Store order_code before redirect so success page can find it
      if (typeof window !== "undefined") {
        localStorage.setItem(ORDER_CODE_KEY, session.order_code);
      }
      setPendingSession(session);
      setStep("confirm");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleProceedToGateway() {
    if (!pendingSession) return;
    const redirectUrl = pendingSession.checkout_url ?? pendingSession.payment_url;
    if (redirectUrl) {
      toast.message("Redirecting to payment gateway…");
      window.location.href = redirectUrl;
    } else {
      window.location.href = `/admin/subscription/success?order_code=${encodeURIComponent(pendingSession.order_code)}`;
    }
  }

  function handleClose() {
    if (!checkoutM.isPending) {
      setStep("pick_cycle");
      setPendingSession(null);
      onClose();
    }
  }

  const submitting = checkoutM.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="sm:max-w-lg">
        {step === "pick_cycle" ? (
          <>
            <DialogHeader>
              <DialogTitle>{plan ? `Subscribe to ${plan.plan_label}` : "Subscribe"}</DialogTitle>
              <DialogDescription>
                {plan?.user_limit_label}. Choose how often you want to be billed.
              </DialogDescription>
            </DialogHeader>

            {plan && (
              <div className="space-y-3">
                {options.map((o) => {
                  const active = o.billing_cycle === cycle;
                  return (
                    <button
                      key={o.billing_cycle}
                      type="button"
                      onClick={() => setCycle(o.billing_cycle)}
                      className={[
                        "flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors",
                        active ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40",
                      ].join(" ")}
                    >
                      <div>
                        <p className="font-semibold">{o.billing_label}</p>
                        <p className="text-xs text-muted-foreground">{savingsHint(o, options)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{fmtMoney(o.amount_inr)}</p>
                        <p className="text-[11px] text-muted-foreground">per {cycleLong(o.billing_cycle)}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={handleClose} disabled={submitting}>Cancel</Button>
              <Button onClick={() => checkoutM.mutate()} disabled={submitting || !selectedOption}>
                {submitting ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating order…</>
                ) : (
                  <>Continue <ArrowRight className="ml-2 h-4 w-4" /></>
                )}
              </Button>
            </DialogFooter>
          </>
        ) : (
          /* Step 2: Confirm effective dates before gateway redirect */
          <>
            <DialogHeader>
              <DialogTitle>Confirm your order</DialogTitle>
              <DialogDescription>
                Review the details below before proceeding to the payment gateway.
              </DialogDescription>
            </DialogHeader>

            {pendingSession && (
              <div className="space-y-3">
                {/* Plan summary rows */}
                <div className="rounded-xl border border-border bg-secondary/40 divide-y divide-border">
                  <ConfirmRow label="Plan" value={`${pendingSession.plan_label} · ${pendingSession.user_limit_label}`} />
                  <ConfirmRow label="Billing" value={pendingSession.billing_label} />
                  <ConfirmRow label="Amount" value={fmtMoney(pendingSession.amount_inr)} bold />
                  <ConfirmRow label="Effective from" value={fmtDate(pendingSession.preview_start_date)} icon={Calendar} />
                  <ConfirmRow label="Effective until" value={fmtDate(pendingSession.preview_end_date)} icon={Calendar} />
                </div>

                {/* Upcoming notice when plan is queued */}
                {upcoming ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-blue-500/30 bg-blue-500/8 p-3 text-sm">
                    <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <p className="text-muted-foreground">
                      This plan will start after your current subscription ends
                      {currentEndDate ? ` on ${fmtDate(currentEndDate)}` : ""}.
                      {" "}Activation is automatic — no action required.
                    </p>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-3 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <p className="text-muted-foreground">
                      This plan will become active immediately after payment is confirmed.
                    </p>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  You'll be redirected to the UPI Gateway to complete the payment securely.
                  Your current plan continues until payment is confirmed.
                </p>
              </div>
            )}

            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => { setStep("pick_cycle"); setPendingSession(null); }}>
                Back
              </Button>
              <Button onClick={handleProceedToGateway}>
                Pay {pendingSession ? fmtMoney(pendingSession.amount_inr) : ""} via UPI
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------- Small presentational helpers ----------

function ConfirmRow({ label, value, bold, icon: Icon }: {
  label: string; value: string; bold?: boolean; icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {Icon && <Icon className="h-3.5 w-3.5" />} {label}
      </span>
      <span className={bold ? "font-bold" : "font-medium"}>{value}</span>
    </div>
  );
}

function Detail({ icon: Icon, label, value }: {
  icon: React.ComponentType<{ className?: string }>; label: string; value: string | null | undefined;
}) {
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="mt-1 truncate text-sm font-semibold">{value || "—"}</div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/10 pb-2">
      <span className="text-white/80">{k}</span>
      <span className="font-semibold">{v}</span>
    </div>
  );
}

// Re-export the type so success.tsx can import it if needed
export type { StoredUpcomingPlan };
