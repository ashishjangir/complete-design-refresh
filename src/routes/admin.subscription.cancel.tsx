// /admin/subscription/cancel
//
// Reached when the gateway redirects after the user cancels payment
// (or when they back out of a hosted checkout). No backend state has
// changed — we just explain the situation and offer a retry.
import { createFileRoute, Link } from "@tanstack/react-router";
import { XCircle, ArrowLeft, RotateCcw } from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/admin/subscription/cancel")({
  head: () => ({ meta: [{ title: "Payment cancelled · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin"]}>
      <SubscriptionCancelPage />
    </RoleGuard>
  ),
});

function SubscriptionCancelPage() {
  return (
    <AdminDashboardShell
      roleLabel="SipTrack"
      roleSubtitle="Admin Console"
      title="Payment cancelled"
      subtitle="No charge was made and your current plan is unchanged."
    >
      <div className="mx-auto w-full max-w-2xl">
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 shadow-[var(--shadow-soft)]">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Checkout cancelled</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Your payment was not completed and your subscription has not changed.
                You can retry anytime from the subscription page.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/admin/subscription">
                <RotateCcw className="mr-2 h-4 w-4" /> Try again
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin">
                <ArrowLeft className="mr-2 h-4 w-4" /> Back to dashboard
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </AdminDashboardShell>
  );
}
