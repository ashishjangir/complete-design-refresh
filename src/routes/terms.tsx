import { createFileRoute } from "@tanstack/react-router";
import { MarketingPage } from "@/components/MarketingShell";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — SipTrack" },
      {
        name: "description",
        content:
          "The terms that govern your use of SipTrack — subscription, acceptable use, billing and cancellation.",
      },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <MarketingPage
      title="Terms of Service"
      intro="By creating a SipTrack workspace or using the mobile app you agree to the terms below. Please read them carefully — they are written in plain language on purpose."
      updatedOn="April 30, 2026"
    >
      <h2>1. The service</h2>
      <p>
        SipTrack provides software to help you manage subscription deliveries — customers,
        routes, daily delivery queues, invoices and cash collection. We provide the tools;
        you remain responsible for the deliveries you make and the business you operate.
      </p>

      <h2>2. Your account</h2>
      <ul>
        <li>You must be 18 or older and have the legal authority to enter into this agreement on behalf of your business.</li>
        <li>You are responsible for all activity that happens under your Admin account, including the actions of Delivery Boys you invite.</li>
        <li>Keep your password safe. Notify us immediately if you suspect unauthorised access.</li>
      </ul>

      <h2>3. Plans, trials and billing</h2>
      <ul>
        <li>New workspaces start on a free 7-day trial with full Admin features.</li>
        <li>Paid plans (Starter, Growth, Pro) are billed monthly, quarterly or yearly in advance, in INR.</li>
        <li>Payments are processed by our payment partner. Successful payments extend your active period.</li>
        <li>Prices may change with at least 30 days notice; existing prepaid periods are honoured.</li>
      </ul>

      <h2>4. Cancellation and refunds</h2>
      <ul>
        <li>You can cancel renewal at any time from the Subscription page. Your workspace stays active until the end of the paid period.</li>
        <li>Fees already paid are non-refundable except where required by law.</li>
        <li>If we terminate your account for a reason other than a breach of these terms, we will refund any unused prepaid fee on a pro-rata basis.</li>
      </ul>

      <h2>5. Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>Use SipTrack to send spam, harass anyone, or break any law.</li>
        <li>Attempt to reverse engineer, probe, scrape or overload the service.</li>
        <li>Upload data you don't have the right to use, or anything illegal or harmful.</li>
        <li>Resell or sublicense SipTrack to third parties without our written consent.</li>
      </ul>

      <h2>6. Your data</h2>
      <p>
        You own the data you put into SipTrack. We use it only to run the service for you,
        as described in our <a href="/privacy">Privacy Policy</a>. You can export key
        records (invoices, ledger entries) from inside the dashboard at any time.
      </p>

      <h2>7. Service availability</h2>
      <p>
        We aim for high uptime but the service is provided on an "as is" and "as available"
        basis. We may schedule maintenance, and outages can occasionally happen. We will
        not be liable for losses caused by such interruptions.
      </p>

      <h2>8. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, our total liability for any claim relating
        to SipTrack is limited to the amount you paid us for the service in the three
        months immediately before the event giving rise to the claim. We are not liable
        for indirect, incidental or consequential damages.
      </p>

      <h2>9. Termination</h2>
      <p>
        You may stop using SipTrack at any time. We may suspend or terminate your access
        if you breach these terms, fail to pay, or use the service in a way that risks
        other users or the platform.
      </p>

      <h2>10. Changes</h2>
      <p>
        We may update these terms from time to time. If a change is material we will
        notify Admins inside the dashboard at least 14 days before it takes effect.
        Continued use of SipTrack after the change means you accept the new terms.
      </p>

      <h2>11. Governing law</h2>
      <p>
        These terms are governed by the laws of India. Any dispute will be subject to the
        exclusive jurisdiction of the courts at our registered office.
      </p>

      <h2>12. Contact</h2>
      <p>
        Need help understanding any of this? Write to us via the{" "}
        <a href="/contact">Contact</a> page.
      </p>
    </MarketingPage>
  );
}
