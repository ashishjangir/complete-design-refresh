import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/lib/auth";

/**
 * Visible only to delivery boys when the backend has reported a trial-expired
 * 403 from any /api/v1/deliveryboy/* endpoint. Renders a clear blocked-state
 * banner. Login session is intentionally kept intact.
 */
export function TrialExpiredBanner() {
  const { trialExpired, trialExpiredMessage, role } = useAuth();
  if (!trialExpired || role !== "DeliveryBoy") return null;

  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-foreground"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
      <div className="min-w-0">
        <p className="font-semibold text-destructive">Delivery operations paused</p>
        <p className="mt-1 text-muted-foreground">
          {trialExpiredMessage ??
            "Your company's trial has expired. Delivery operations are temporarily unavailable until the admin renews the subscription."}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          You're still signed in. Please ask your admin to renew the plan, then refresh this page.
        </p>
      </div>
    </div>
  );
}
