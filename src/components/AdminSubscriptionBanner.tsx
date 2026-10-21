// Admin-facing banner that shows on every admin page when the current
// subscription is expired or close to expiry. Sourced from
// GET /api/v1/admin/subscription — the backend is the source of truth
// for `is_expired` and `days_left`.
//
// Admin keeps full UI access after expiry (per spec); this component
// just makes the payment-required state unmistakable and one click
// away from the renew flow.
import { Link, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Clock, ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { adminApi } from "@/lib/api-admin";
import { Button } from "@/components/ui/button";

const NEAR_EXPIRY_DAYS = 7;

export function AdminSubscriptionBanner() {
  const { role, isAuthenticated } = useAuth();
  const location = useLocation();
  const onSubscriptionPage = location.pathname.startsWith("/admin/subscription");
  const enabled = isAuthenticated && role === "Admin";

  const { data } = useQuery({
    queryKey: ["admin", "subscription"],
    queryFn: () => adminApi.subscription(),
    enabled,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });

  if (!enabled || !data || onSubscriptionPage) return null;

  const expired = !!data.is_expired;
  const trial = !!data.is_trial;
  const daysLeft = data.days_left;
  const nearExpiry =
    !expired && typeof daysLeft === "number" && daysLeft <= NEAR_EXPIRY_DAYS;

  if (!expired && !nearExpiry) return null;

  const tone = expired ? "danger" : "warning";
  const Icon = expired ? AlertTriangle : Clock;

  const title = expired
    ? trial
      ? "Trial expired — payment required"
      : "Subscription expired — payment required"
    : trial
      ? `Trial ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`
      : `Plan renews in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;

  const body = expired
    ? "Your delivery boys can no longer record deliveries. Renew now to restore service for your team."
    : "Pick a plan or renew to avoid an interruption to your daily deliveries.";

  return (
    <div
      role="alert"
      className={[
        "mb-4 grid grid-cols-[20px_minmax(0,1fr)] items-start gap-x-3 gap-y-3 rounded-lg border px-4 py-3 text-sm sm:grid-cols-[20px_minmax(0,1fr)_auto] sm:items-center",
        tone === "danger"
          ? "border-destructive/30 bg-destructive/10"
          : "border-amber-500/40 bg-amber-500/10",
      ].join(" ")}
    >
      <Icon
        className={[
          "mt-0.5 h-5 w-5 shrink-0 sm:mt-0",
          tone === "danger" ? "text-destructive" : "text-amber-600",
        ].join(" ")}
      />
      <div className="min-w-0 flex-1">
        <p
          className={[
            "font-semibold",
            tone === "danger" ? "text-destructive" : "text-foreground",
          ].join(" ")}
        >
          {title}
        </p>
        <p className="mt-0.5 break-words text-xs leading-5 text-muted-foreground">{body}</p>
      </div>
      <Button
        asChild
        size="sm"
        variant={expired ? "destructive" : "outline"}
        className="col-start-2 w-fit gap-2 sm:col-start-3 sm:row-start-1"
      >
        <Link to="/admin/subscription">
          {expired ? "Renew now" : "View plans"} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </Button>
    </div>
  );
}
