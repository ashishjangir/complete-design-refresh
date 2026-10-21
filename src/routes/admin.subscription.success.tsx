// /admin/subscription/success?order_code=…
//
// Reached after the UPI Gateway redirects back. We poll the
// checkout-status endpoint until the backend webhook flips the order
// to Paid (or Failed), then refresh the current-subscription cache so
// the rest of the app picks up the new plan.
//
// Upcoming plans: if preview_start_date is in the future, payment is
// confirmed but the plan is queued — the backend activates it
// automatically via midnight scheduler. We show the appropriate message
// and store the session in localStorage so the subscription page can
// display an "Upcoming plan scheduled" banner.
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2, Loader2, AlertTriangle, Clock, ArrowLeft, ReceiptText, CalendarClock,
} from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi } from "@/lib/api-admin";
import { RoleGuard } from "@/components/RoleGuard";
import type { CheckoutSessionDto } from "@/lib/api-types";

const ORDER_CODE_KEY = "siptrack_pending_order_code";
const UPCOMING_PLAN_KEY = "siptrack_upcoming_plan";

type SuccessSearch = { order_code?: string };

export const Route = createFileRoute("/admin/subscription/success")({
  head: () => ({ meta: [{ title: "Payment confirmation · SipTrack" }] }),
  validateSearch: (raw: Record<string, unknown>): SuccessSearch => ({
    order_code: typeof raw.order_code === "string" ? raw.order_code : undefined,
  }),
  component: () => (
    <RoleGuard allow={["Admin"]}>
      <SubscriptionSuccessPage />
    </RoleGuard>
  ),
});

// Poll for up to ~2 minutes; webhook delivery is usually <5s but we wait
// longer to survive transient delays.
const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 40; // 40 × 3s = 120s

function isPaid(s?: string | null) {
  return !!s && /^paid$/i.test(s);
}
function isFailed(s?: string | null) {
  return !!s && /^(failed|cancell?ed|expired)$/i.test(s);
}

// Returns true if the preview_start_date is strictly after today, meaning
// the plan is queued as upcoming rather than active immediately.
function isUpcoming(session: CheckoutSessionDto): boolean {
  const start = new Date(session.preview_start_date);
  if (Number.isNaN(start.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return start > today;
}

function storeUpcomingPlan(session: CheckoutSessionDto) {
  if (typeof window === "undefined") return;
  const stored = {
    plan_code: session.plan_code,
    plan_label: session.plan_label,
    billing_label: session.billing_label,
    amount_inr: session.amount_inr,
    currency: session.currency,
    preview_start_date: session.preview_start_date,
    preview_end_date: session.preview_end_date,
    user_limit_label: session.user_limit_label,
    order_code: session.order_code,
  };
  localStorage.setItem(UPCOMING_PLAN_KEY, JSON.stringify(stored));
}

function SubscriptionSuccessPage() {
  const { order_code: orderCodeFromUrl } = useSearch({ from: "/admin/subscription/success" });

  // UPI Gateway may redirect without preserving query params — fall back to
  // the order_code we stored in localStorage just before redirecting.
  const order_code = useMemo(() => {
    if (orderCodeFromUrl) return orderCodeFromUrl;
    if (typeof window !== "undefined") {
      return localStorage.getItem(ORDER_CODE_KEY) ?? undefined;
    }
    return undefined;
  }, [orderCodeFromUrl]);

  const queryClient = useQueryClient();
  const [polls, setPolls] = useState(0);
  const refreshedRef = useRef(false);

  const enabled = !!order_code;
  const { data, isError, error, refetch } = useQuery({
    queryKey: ["admin", "subscription", "checkout", order_code],
    queryFn: () => adminApi.getSubscriptionCheckout(order_code!),
    enabled,
    refetchInterval: (q) => {
      const status = (q.state.data as CheckoutSessionDto | undefined)?.status;
      if (isPaid(status) || isFailed(status)) return false;
      if (polls >= MAX_POLLS) return false;
      return POLL_INTERVAL_MS;
    },
    refetchOnWindowFocus: false,
  });

  // Count polls to bound the polling window
  useEffect(() => {
    if (!data) return;
    setPolls((n) => n + 1);
  }, [data]);

  // When the order flips to Paid:
  // - invalidate the subscription + profile caches
  // - if the plan is upcoming (queued), persist to localStorage so the
  //   subscription page can show the "Upcoming plan scheduled" banner
  // - clean up the pending order_code from localStorage
  useEffect(() => {
    if (refreshedRef.current) return;
    if (data && isPaid(data.status)) {
      refreshedRef.current = true;
      localStorage.removeItem(ORDER_CODE_KEY);
      queryClient.invalidateQueries({ queryKey: ["admin", "subscription"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "profile"] });
      if (isUpcoming(data)) {
        storeUpcomingPlan(data);
      }
    }
  }, [data, queryClient]);

  const stoppedPolling = polls >= MAX_POLLS;
  const phase: "missing" | "loading" | "paid" | "failed" | "pending" | "timeout" | "error" = useMemo(() => {
    if (!order_code) return "missing";
    if (isError) return "error";
    if (!data) return "loading";
    if (isPaid(data.status)) return "paid";
    if (isFailed(data.status)) return "failed";
    if (stoppedPolling) return "timeout";
    return "pending";
  }, [order_code, isError, data, stoppedPolling]);

  return (
    <AdminDashboardShell
      roleLabel="SipTrack"
      roleSubtitle="Admin Console"
      title="Payment confirmation"
      subtitle="We're verifying your payment with the gateway."
    >
      <div className="mx-auto w-full max-w-2xl">
        {phase === "missing" && (
          <StatusCard
            tone="danger"
            icon={AlertTriangle}
            title="Missing order reference"
            body="We couldn't find an order code in the URL. If you completed a payment, please return to the subscription page and check the latest status."
            action={<BackToSubscription />}
          />
        )}

        {phase === "loading" && <LoadingCard />}

        {phase === "error" && (
          <StatusCard
            tone="danger"
            icon={AlertTriangle}
            title="Could not check payment status"
            body={(error as Error)?.message ?? "Please try again."}
            action={
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => refetch()}>Retry</Button>
                <BackToSubscription />
              </div>
            }
          />
        )}

        {phase === "pending" && data && (
          <PendingCard session={data} pollCount={polls} maxPolls={MAX_POLLS} />
        )}

        {phase === "paid" && data && <PaidCard session={data} />}

        {phase === "failed" && data && (
          <StatusCard
            tone="danger"
            icon={AlertTriangle}
            title="Payment failed"
            body={`The gateway reported the order as ${data.status}. No subscription change was made. You can try again from the subscription page.`}
            action={<BackToSubscription label="Back to plans" />}
          />
        )}

        {phase === "timeout" && data && (
          <StatusCard
            tone="warning"
            icon={Clock}
            title="Still waiting for confirmation"
            body="The payment gateway hasn't confirmed your payment yet. This usually clears within a few minutes. You can check again, or head back to the subscription page."
            action={
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => { setPolls(0); refetch(); }}>
                  <Loader2 className="mr-2 h-4 w-4" /> Check again
                </Button>
                <BackToSubscription />
              </div>
            }
          />
        )}
      </div>
    </AdminDashboardShell>
  );
}

// ---------- Card components ----------

function fmtDate(s: string | null | undefined) {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtMoney(n: number | null | undefined, currency = "INR") {
  if (n === null || n === undefined) return "—";
  const sym = currency === "INR" ? "₹" : "";
  return `${sym}${Number(n).toLocaleString("en-IN")}`;
}

function LoadingCard() {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
      <div className="flex items-center gap-3">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <p className="font-semibold">Checking payment status…</p>
      </div>
      <div className="mt-6 space-y-3">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

function PendingCard({
  session, pollCount, maxPolls,
}: { session: CheckoutSessionDto; pollCount: number; maxPolls: number }) {
  const pct = Math.min(100, Math.round((pollCount / maxPolls) * 100));
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
      <div className="flex items-center gap-3">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <div>
          <p className="font-semibold">Waiting for confirmation</p>
          <p className="text-sm text-muted-foreground">
            Order <span className="font-mono">{session.order_code}</span> · status{" "}
            <span className="font-medium">{session.status}</span>
          </p>
        </div>
      </div>

      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full bg-primary transition-[width] duration-500 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
        <Field k="Plan" v={session.plan_label} />
        <Field k="Cycle" v={session.billing_label} />
        <Field k="Amount" v={fmtMoney(session.amount_inr, session.currency)} />
        <Field k="Users" v={session.user_limit_label} />
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        Don't close this page — we'll auto-refresh as soon as the gateway confirms your payment.
      </p>
    </div>
  );
}

function PaidCard({ session }: { session: CheckoutSessionDto }) {
  const upcoming = isUpcoming(session);

  return (
    <div className={[
      "rounded-2xl border p-6 shadow-[var(--shadow-soft)]",
      upcoming
        ? "border-blue-500/30 bg-blue-500/5"
        : "border-emerald-500/30 bg-emerald-500/5",
    ].join(" ")}>
      <div className="flex items-center gap-3">
        {upcoming ? (
          <CalendarClock className="h-6 w-6 text-blue-600" />
        ) : (
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
        )}
        <div>
          <p className={[
            "text-base font-semibold",
            upcoming ? "text-blue-700 dark:text-blue-400" : "text-emerald-700 dark:text-emerald-400",
          ].join(" ")}>
            {upcoming ? "Payment successful — plan scheduled" : "Payment successful"}
          </p>
          <p className="text-sm text-muted-foreground">
            {upcoming
              ? "Your new plan is queued as upcoming and will start automatically after the current plan ends."
              : "Your subscription is now active."}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
        <Field k="Plan" v={session.plan_label} />
        <Field k="Cycle" v={session.billing_label} />
        <Field k="Amount paid" v={fmtMoney(session.amount_inr, session.currency)} />
        <Field k="Users" v={session.user_limit_label} />
        <Field k={upcoming ? "Starts on" : "Active from"} v={fmtDate(session.preview_start_date)} />
        <Field k={upcoming ? "Ends on" : "Renews on"} v={fmtDate(session.preview_end_date)} />
        {session.payment_reference && (
          <Field k="Payment ref" v={session.payment_reference} />
        )}
        <Field k="Order code" v={session.order_code} mono />
      </div>

      {upcoming && (
        <div className="mt-4 rounded-xl border border-blue-500/20 bg-blue-500/8 px-3 py-2.5 text-sm text-muted-foreground">
          Your current subscription continues until it expires. The new plan will activate automatically
          on <span className="font-semibold text-foreground">{fmtDate(session.preview_start_date)}</span> — no action required.
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild>
          <Link to="/admin/subscription">
            <ReceiptText className="mr-2 h-4 w-4" /> View subscription
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/admin">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}

function StatusCard({
  tone, icon: Icon, title, body, action,
}: {
  tone: "danger" | "warning" | "muted";
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  const colors = tone === "danger"
    ? "border-destructive/30 bg-destructive/5"
    : tone === "warning"
      ? "border-amber-500/30 bg-amber-500/5"
      : "border-border bg-card";
  const iconColor = tone === "danger" ? "text-destructive" : tone === "warning" ? "text-amber-600" : "text-primary";
  return (
    <div className={`rounded-2xl border p-6 shadow-[var(--shadow-soft)] ${colors}`}>
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
        <div className="flex-1">
          <p className="font-semibold text-foreground">{title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{body}</p>
        </div>
      </div>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

function BackToSubscription({ label = "Back to subscription" }: { label?: string }) {
  return (
    <Button asChild variant="outline">
      <Link to="/admin/subscription">
        <ArrowLeft className="mr-2 h-4 w-4" /> {label}
      </Link>
    </Button>
  );
}

function Field({ k, v, mono }: { k: string; v: string | null | undefined; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{k}</p>
      <p className={`mt-0.5 text-sm font-semibold ${mono ? "font-mono" : ""}`}>{v || "—"}</p>
    </div>
  );
}
