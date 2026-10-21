// Razorpay integration helper.
//
// We deliberately don't ship the Razorpay SDK as an npm dependency —
// it's a small browser-only script and the recommended path is the CDN
// loader. The backend tells us which gateway to use and (when present)
// includes the Razorpay key + gateway order id so we can open the
// hosted checkout. If those fields aren't there we fall back gracefully
// to a hosted payment_url or, as a last resort, redirect to success_url
// so the polling page can take over.
import type { CheckoutSessionDto } from "./api-types";

const RAZORPAY_SRC = "https://checkout.razorpay.com/v1/checkout.js";

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

type RazorpayOptions = {
  key: string;
  amount: number;        // in paise
  currency: string;
  name: string;
  description?: string;
  order_id: string;
  handler?: (resp: RazorpayPaymentResponse) => void;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  modal?: { ondismiss?: () => void };
};

type RazorpayInstance = {
  open: () => void;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
};

export type RazorpayPaymentResponse = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

let scriptPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SRC}"]`,
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => {
        scriptPromise = null;
        resolve(false);
      });
      return;
    }
    const s = document.createElement("script");
    s.src = RAZORPAY_SRC;
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export type LaunchCheckoutArgs = {
  session: CheckoutSessionDto;
  prefill?: { name?: string; email?: string; contact?: string };
  onSuccess: (response?: RazorpayPaymentResponse) => void; // passes payment IDs for backend verification
  onDismiss: () => void;          // user closed the Razorpay modal
};

export type LaunchOutcome =
  | { kind: "razorpay" }
  | { kind: "redirect"; url: string }
  | { kind: "fallback_redirect"; url: string }
  | { kind: "unsupported" };

/**
 * Launch the appropriate gateway flow for a checkout session.
 *
 * Priority:
 *  1. Razorpay JS SDK if the session has razorpay_key_id + gateway_order_id
 *  2. Hosted payment_url if present (any gateway)
 *  3. Redirect to success_url (so the polling page can confirm later)
 */
export async function launchCheckout(args: LaunchCheckoutArgs): Promise<LaunchOutcome> {
  const { session, prefill, onSuccess, onDismiss } = args;

  // 1. Razorpay SDK path.
  if (
    session.gateway_name?.toLowerCase() === "razorpay" &&
    session.razorpay_key_id &&
    session.gateway_order_id
  ) {
    const ok = await loadRazorpayScript();
    if (ok && typeof window !== "undefined" && window.Razorpay) {
      const rzp = new window.Razorpay({
        key: session.razorpay_key_id,
        amount: Math.round(session.amount_inr * 100), // paise
        currency: session.currency || "INR",
        name: "SipTrack",
        description: `${session.plan_label} · ${session.billing_label}`,
        order_id: session.gateway_order_id,
        prefill,
        notes: { order_code: session.order_code },
        theme: { color: "#2563eb" },
        handler: (resp: RazorpayPaymentResponse) => onSuccess(resp),
        modal: { ondismiss: () => onDismiss() },
      });
      rzp.open();
      return { kind: "razorpay" };
    }
    // Script failed to load — fall through to other strategies.
  }

  // 2. Hosted checkout URL (Stripe-style or backend-provided).
  if (session.payment_url) {
    if (typeof window !== "undefined") {
      window.location.href = session.payment_url;
    }
    return { kind: "redirect", url: session.payment_url };
  }

  // 3. Fallback: jump straight to the success page so polling takes over.
  // This won't actually capture money — it's only useful in test/dev when
  // the gateway is auto-completing on the backend.
  const fallback = appendOrderCode(session.success_url, session.order_code);
  if (typeof window !== "undefined") {
    window.location.href = fallback;
  }
  return { kind: "fallback_redirect", url: fallback };
}

function appendOrderCode(url: string, orderCode: string): string {
  try {
    const u = new URL(url);
    if (!u.searchParams.has("order_code")) u.searchParams.set("order_code", orderCode);
    return u.toString();
  } catch {
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}order_code=${encodeURIComponent(orderCode)}`;
  }
}
