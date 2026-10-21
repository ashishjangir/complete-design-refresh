import { createFileRoute } from "@tanstack/react-router";
import { MarketingPage } from "@/components/MarketingShell";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — SipTrack" },
      {
        name: "description",
        content:
          "How SipTrack collects, uses and protects data for delivery business owners, their staff and their customers.",
      },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <MarketingPage
      title="Privacy Policy"
      intro="SipTrack helps small delivery businesses run their daily operations. This page explains what information we collect, why we collect it, and the choices you have."
      updatedOn="April 30, 2026"
    >
      <h2>1. Who we are</h2>
      <p>
        SipTrack ("we", "us", "our") is a software service operated for delivery business
        owners — milk, water can, newspaper, gas and similar route-based deliveries —
        primarily in India. When you create a workspace on SipTrack you become an
        "Admin", and you can invite "Delivery Boys" to use the mobile workflow.
      </p>

      <h2>2. Information we collect</h2>
      <h3>Account information</h3>
      <ul>
        <li>Business name, admin name, mobile number, email and city at sign-up.</li>
        <li>Login password (stored only as a hashed value — we never see the plain password).</li>
      </ul>

      <h3>Operational data you enter</h3>
      <ul>
        <li>Customers, addresses, routes and the products / SKUs you sell.</li>
        <li>Subscription schedules (daily, alternate, weekly), one-off sales and deliveries.</li>
        <li>Delivery boys' names, mobile numbers and route assignments.</li>
        <li>Cash collection, invoices and ledger entries.</li>
      </ul>

      <h3>Technical information</h3>
      <ul>
        <li>Device and browser type, IP address and basic usage logs needed to keep the service secure.</li>
        <li>Diagnostic information when something goes wrong (errors, request paths) — never the contents of personal messages.</li>
      </ul>

      <h2>3. How we use your information</h2>
      <ul>
        <li>To run your workspace — generate delivery queues, invoices and reports.</li>
        <li>To authenticate users and prevent unauthorised access.</li>
        <li>To send you essential service messages (billing, security, downtime).</li>
        <li>To improve reliability and performance of the product.</li>
      </ul>

      <h2>4. Sharing your data</h2>
      <p>
        We do <strong>not</strong> sell your data. We share it only with:
      </p>
      <ul>
        <li>Payment processors (e.g. Razorpay) to collect your subscription fee.</li>
        <li>Hosting and infrastructure providers that run our servers and database.</li>
        <li>Authorities, when we are legally required to do so.</li>
      </ul>

      <h2>5. Data retention</h2>
      <p>
        We keep your operational data for as long as your workspace is active and for a
        short period after you close it, so that invoices and ledgers can be retrieved
        for legal and accounting purposes. You can request earlier deletion at any time.
      </p>

      <h2>6. Security</h2>
      <p>
        Data is transmitted over HTTPS and stored on managed cloud infrastructure with
        industry-standard access controls. Even so, no system is perfectly secure — please
        use a strong password and keep your devices up to date.
      </p>

      <h2>7. Your choices and rights</h2>
      <ul>
        <li>You can review and edit your business profile, customers and staff at any time from the Admin dashboard.</li>
        <li>You can request a copy or deletion of your workspace data by writing to us (see Contact).</li>
        <li>Delivery Boys can update their own profile from the mobile app.</li>
      </ul>

      <h2>8. Children</h2>
      <p>SipTrack is built for businesses and is not intended for use by anyone under 18.</p>

      <h2>9. Changes to this policy</h2>
      <p>
        If we make material changes we will update the "Last updated" date above and,
        where appropriate, notify Admins inside the dashboard before the change takes
        effect.
      </p>

      <h2>10. Contact</h2>
      <p>
        Questions about this policy? Reach us via the <a href="/contact">Contact</a>
        {" "}page.
      </p>
    </MarketingPage>
  );
}
