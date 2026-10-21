// Static plan catalog used as the source of truth for pricing on the
// public landing page, and as a fallback for the admin Subscription
// page when the backend's /plans endpoint hasn't populated
// `billing_options` yet. Keep these numbers in sync with what billing
// actually charges — they're shown to prospects.
import type { SubscriptionPlanDto } from "@/lib/api-types";

export const FALLBACK_PLANS: SubscriptionPlanDto[] = [
  {
    plan_code: "trial",
    plan_label: "Trial",
    user_limit: 3,
    user_limit_label: "3 users",
    is_trial: true,
    is_purchasable: false,
    billing_options: [
      { billing_cycle: "trial", billing_label: "7-day free trial", amount_inr: 0, currency: "INR" },
    ],
  },
  {
    plan_code: "starter",
    plan_label: "Starter",
    user_limit: 3,
    user_limit_label: "3 users",
    is_trial: false,
    is_purchasable: true,
    billing_options: [
      { billing_cycle: "month", billing_label: "Monthly", amount_inr: 499, currency: "INR" },
      { billing_cycle: "quarter", billing_label: "Quarterly", amount_inr: 1299, currency: "INR" },
      { billing_cycle: "year", billing_label: "Yearly", amount_inr: 4499, currency: "INR" },
    ],
  },
  {
    plan_code: "growth",
    plan_label: "Growth",
    user_limit: 10,
    user_limit_label: "10 users",
    is_trial: false,
    is_purchasable: true,
    billing_options: [
      { billing_cycle: "month", billing_label: "Monthly", amount_inr: 999, currency: "INR" },
      { billing_cycle: "quarter", billing_label: "Quarterly", amount_inr: 2699, currency: "INR" },
      { billing_cycle: "year", billing_label: "Yearly", amount_inr: 8999, currency: "INR" },
    ],
  },
  {
    plan_code: "pro",
    plan_label: "Pro",
    user_limit: null,
    user_limit_label: "Unlimited users",
    is_trial: false,
    is_purchasable: true,
    billing_options: [
      { billing_cycle: "month", billing_label: "Monthly", amount_inr: 1999, currency: "INR" },
      { billing_cycle: "quarter", billing_label: "Quarterly", amount_inr: 5499, currency: "INR" },
      { billing_cycle: "year", billing_label: "Yearly", amount_inr: 17999, currency: "INR" },
    ],
  },
];

/** Per-plan feature bullets shown next to the price on the landing page. */
export const PLAN_FEATURES: Record<string, string[]> = {
  trial: [
    "Full Admin & Delivery Boy access",
    "Unlimited customers & routes",
    "Daily / alternate / weekly subscriptions",
    "End-of-month invoices & WhatsApp share",
  ],
  starter: [
    "Up to 3 users (1 admin + 2 boys)",
    "Unlimited customers & routes",
    "Daily / alternate / weekly subscriptions",
    "End-of-month invoices & WhatsApp share",
    "Mobile-first delivery flow",
  ],
  growth: [
    "Up to 10 users",
    "Everything in Starter, plus:",
    "Multi-route assignment per boy",
    "Walk-in & ad-hoc orders",
    "Sales reports & cash collection ledger",
  ],
  pro: [
    "Unlimited users",
    "Everything in Growth, plus:",
    "Priority support",
    "Custom report exports (CSV/PDF)",
    "Onboarding assistance",
  ],
};
