import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Truck, Briefcase, Bike, ArrowRight, CheckCircle2, BarChart3, MapPin, Shield,
  Users, Package, Star, Zap, TrendingUp, Milk, Newspaper, Droplets, Repeat, Bell, ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FALLBACK_PLANS, PLAN_FEATURES } from "@/lib/plans";
import { useState } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SipTrack — Multipurpose Subscription Delivery & Route Management SaaS" },
      {
        name: "description",
        content:
          "SipTrack is a multipurpose SaaS for daily subscription delivery and route management. Built for businesses that deliver on a recurring basis — milk, water cans, newspapers and other daily essentials.",
      },
      { property: "og:title", content: "SipTrack — Subscription Delivery & Route Management" },
      {
        property: "og:description",
        content:
          "Run any recurring delivery business — milk, water cans, newspapers and other daily essentials — from one platform.",
      },
    ],
  }),
  component: Landing,
});

const roles = [
  {
    label: "Admin",
    desc: "Run your daily delivery business — customers, products, routes & reports.",
    to: "/admin",
    icon: Briefcase,
    accent: "from-primary to-primary-glow",
  },
  {
    label: "Delivery Boy",
    desc: "Open today's route, mark stops delivered or skipped and stay on schedule.",
    to: "/delivery",
    icon: Bike,
    accent: "from-accent to-primary-glow",
  },
] as const;

const verticals = [
  { icon: Milk, label: "Milk", tone: "from-primary to-primary-glow" },
  { icon: Droplets, label: "Water cans", tone: "from-primary-glow to-accent" },
  { icon: Newspaper, label: "Newspapers", tone: "from-accent to-primary" },
  { icon: Package, label: "Daily essentials", tone: "from-primary to-accent" },
] as const;

function SipTrackMark({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-7 w-7" : "h-9 w-9";
  const icon = size === "sm" ? "h-3.5 w-3.5" : "h-4.5 w-4.5";
  return (
    <div
      className={`relative flex ${box} items-center justify-center rounded-xl text-primary-foreground shadow-[var(--shadow-elegant)]`}
      style={{ backgroundImage: "var(--gradient-primary)" }}
    >
      <Truck className={icon} />
      <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-success ring-2 ring-background" />
    </div>
  );
}

function Landing() {
  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-background/70 border-b border-border/40">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <SipTrackMark />
            <span className="text-lg font-bold tracking-tight">SipTrack</span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-muted-foreground">
            <a href="#verticals" className="hover:text-foreground transition-colors">Who it's for</a>
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#roles" className="hover:text-foreground transition-colors">Roles</a>
            <a href="#testimonials" className="hover:text-foreground transition-colors">Customers</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="ghost" className="rounded-full hidden sm:inline-flex">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm" className="rounded-full shadow-[var(--shadow-elegant)]">
              <Link to="/login">Get started <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-background">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-secondary/60 via-background to-background" />
        <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[40rem] w-[40rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute top-40 -right-32 -z-10 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at center, black 40%, transparent 75%)",
          }}
        />

        <div className="relative mx-auto max-w-6xl px-6 pt-20 pb-24 md:pt-28 md:pb-32">
          <div className="mx-auto max-w-3xl text-center">
            <a
              href="#features"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur transition-colors hover:bg-card"
            >
              <span className="flex h-1.5 w-1.5 rounded-full bg-success" />
              <span>New</span>
              <span className="text-muted-foreground">SipTrack v1.0 is live</span>
              <ArrowRight className="h-3 w-3 text-muted-foreground" />
            </a>

            <h1 className="mt-6 text-4xl font-bold leading-[1.05] tracking-tight text-foreground md:text-6xl lg:text-[4.25rem]">
              The multipurpose OS for{" "}
              <span className="bg-gradient-to-r from-primary via-primary-glow to-accent bg-clip-text text-transparent">
                subscription delivery
              </span>{" "}
              businesses.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground md:text-lg leading-relaxed">
              SipTrack is a daily subscription delivery and route management system designed for
              businesses that deliver on a recurring basis — milk, water cans, newspapers and
              other daily essentials.
            </p>

            {/* Vertical pills */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
              {verticals.map((v) => (
                <span
                  key={v.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1.5 text-xs font-medium text-foreground backdrop-blur"
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br ${v.tone} text-primary-foreground`}
                  >
                    <v.icon className="h-3 w-3" />
                  </span>
                  {v.label}
                </span>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                size="lg"
                className="rounded-full shadow-[var(--shadow-elegant)] hover:scale-[1.02] transition-transform"
              >
                <Link to="/login">
                  Start free trial <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-full border-border bg-card hover:bg-secondary"
              >
                <Link to="/contact">Book a demo</Link>
              </Button>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" /> No credit card required
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" /> 14-day free trial
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" /> Cancel anytime
              </div>
            </div>
          </div>

          {/* Product preview */}
          <div className="relative mx-auto mt-16 max-w-5xl">
            <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-primary/20 via-accent/10 to-primary-glow/20 blur-2xl" />
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
              <div className="flex items-center justify-between border-b border-border bg-secondary/60 px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
                </div>
                <div className="hidden items-center gap-2 rounded-md bg-background px-3 py-1 text-xs text-muted-foreground sm:flex">
                  <Shield className="h-3 w-3 text-success" /> app.siptrack.com/admin
                </div>
                <div className="h-4 w-12" />
              </div>

              <div className="grid gap-0 md:grid-cols-[200px_1fr]">
                <aside className="hidden border-r border-border bg-background/50 p-4 md:block">
                  <div className="flex items-center gap-2">
                    <SipTrackMark size="sm" />
                    <span className="text-sm font-semibold">SipTrack</span>
                  </div>
                  <nav className="mt-5 space-y-1">
                    {[
                      { i: BarChart3, l: "Overview", a: true },
                      { i: Users, l: "Customers" },
                      { i: Package, l: "Products" },
                      { i: MapPin, l: "Routes" },
                      { i: Bike, l: "Delivery" },
                    ].map((n) => (
                      <div
                        key={n.l}
                        className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs ${
                          n.a
                            ? "bg-primary/10 text-primary font-semibold"
                            : "text-muted-foreground"
                        }`}
                      >
                        <n.i className="h-3.5 w-3.5" /> {n.l}
                      </div>
                    ))}
                  </nav>
                </aside>

                <div className="p-5 md:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Welcome back, Rohit</p>
                      <h3 className="text-lg font-bold tracking-tight">Today's overview</h3>
                    </div>
                    <span className="hidden items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-xs font-semibold text-success sm:inline-flex">
                      <TrendingUp className="h-3 w-3" /> +18.2% vs yesterday
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3">
                    {[
                      { l: "Revenue", v: "₹92.8k", c: "text-primary" },
                      { l: "Stops", v: "1,284", c: "text-accent" },
                      { l: "On-time", v: "99.2%", c: "text-success" },
                    ].map((s) => (
                      <div
                        key={s.l}
                        className="rounded-xl border border-border bg-background p-3"
                      >
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          {s.l}
                        </p>
                        <p className={`mt-1 text-base font-bold ${s.c}`}>{s.v}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 rounded-xl border border-border bg-background p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold">Revenue this week</p>
                      <span className="text-[10px] text-muted-foreground">Mon – Sun</span>
                    </div>
                    <div className="mt-3 flex h-20 items-end gap-2">
                      {[40, 65, 50, 80, 55, 90, 75].map((h, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-t-md bg-gradient-to-t from-primary to-primary-glow"
                          style={{ height: `${h}%` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="absolute -left-4 top-1/3 hidden rounded-2xl border border-border bg-card px-3 py-2 shadow-xl md:flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent">
                <Bike className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold leading-tight">Suresh delivered</p>
                <p className="text-[10px] text-muted-foreground leading-tight">Route A · just now</p>
              </div>
              <CheckCircle2 className="ml-1 h-4 w-4 text-success" />
            </div>
            <div className="absolute -right-3 top-10 hidden rounded-2xl border border-border bg-card px-3 py-2 shadow-xl md:flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Milk className="h-3.5 w-3.5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold leading-tight">Daily milk subs</p>
                <p className="text-[10px] text-success leading-tight">● 312 active</p>
              </div>
            </div>
          </div>

          {/* Stats strip */}
          <div className="mt-16 grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              ["18k+", "Daily deliveries"],
              ["240+", "Active vendors"],
              ["99.9%", "On-time rate"],
              ["4.9★", "Driver rating"],
            ].map(([v, l]) => (
              <div
                key={l}
                className="rounded-2xl border border-border bg-card p-5 text-center shadow-[var(--shadow-soft)]"
              >
                <div className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                  {v}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Verticals */}
      <section id="verticals" className="border-y border-border bg-secondary/30 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">A multipurpose SaaS</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">One platform, any recurring delivery</h2>
            <p className="mt-3 text-muted-foreground">
              Configure your products, routes and subscription plans once — SipTrack adapts to whatever you deliver, every day.
            </p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Milk,
                title: "Milk delivery",
                body: "Daily, alternate-day or custom subscriptions across multiple SKUs — full cream, toned, curd, paneer — with accurate per-day billing.",
                tone: "from-primary to-primary-glow",
              },
              {
                icon: Droplets,
                title: "Water cans",
                body: "Per-can pricing, deposit tracking, returns and refills, route-wise inventory and clean end-of-month invoices.",
                tone: "from-primary-glow to-accent",
              },
              {
                icon: Newspaper,
                title: "Newspapers & magazines",
                body: "Multiple titles per stop, Sunday supplements, holiday handling, monthly bills and crisp route hand-offs.",
                tone: "from-accent to-primary",
              },
              {
                icon: Package,
                title: "Other daily essentials",
                body: "Bread, eggs, tiffins, groceries — anything you deliver on a recurring schedule. Add a product, plug into routes, go live.",
                tone: "from-primary to-accent",
              },
            ].map((v) => (
              <div
                key={v.title}
                className="group relative overflow-hidden rounded-3xl border border-border bg-card p-7 shadow-[var(--shadow-soft)] transition-all hover:-translate-y-1 hover:shadow-[var(--shadow-elegant)] hover:border-primary/30"
              >
                <div className={`absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br ${v.tone} opacity-10 transition-opacity group-hover:opacity-25`} />
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${v.tone} text-primary-foreground shadow-[var(--shadow-elegant)]`}>
                  <v.icon className="h-6 w-6" />
                </div>
                <h3 className="mt-5 text-xl font-bold tracking-tight">{v.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{v.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="mx-auto max-w-7xl px-6 py-20 relative z-10">
        <div className="mb-10 text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">Built for every role</span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">One platform, two focused experiences</h2>
        </div>
        <div className="mx-auto grid gap-5 md:grid-cols-2 md:max-w-3xl">
          {roles.map((r) => {
            const Icon = r.icon;
            return (
              <Link
                key={r.label}
                to={r.to}
                className="group relative overflow-hidden rounded-3xl border border-border bg-card p-7 shadow-[var(--shadow-soft)] transition-all hover:-translate-y-1.5 hover:shadow-[var(--shadow-elegant)] hover:border-primary/30"
              >
                <div className={`absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br ${r.accent} opacity-10 transition-opacity group-hover:opacity-25`} />
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${r.accent} text-primary-foreground shadow-[var(--shadow-elegant)]`}>
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-5 text-xl font-bold tracking-tight">{r.label}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{r.desc}</p>
                <div className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-primary">
                  Try as {r.label} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-secondary/40 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">Features</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">Everything your recurring ops need.</h2>
            <p className="mt-3 text-muted-foreground">
              Subscriptions, routes, billing and reporting — one system for every product you deliver, every day.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {[
              { icon: MapPin, title: "Route-based delivery", body: "Group customers into routes, sequence stops and assign delivery boys with a beautiful drag-friendly UI." },
              { icon: Repeat, title: "Subscription management", body: "Daily, alternate-day and custom plans per customer & product. Pause, resume or change quantity in seconds." },
              { icon: ClipboardList, title: "Auto-generated invoices", body: "End-of-month invoices from delivery logs — print, share on WhatsApp or download as PDF." },
              { icon: BarChart3, title: "Reports that make sense", body: "Revenue trends, on-time rates and product velocity — surfaced where you actually need them." },
              { icon: Users, title: "Customer ledger", body: "Track balances, last delivery and area in one place. Pagination, search and filters baked in." },
              { icon: Bell, title: "Driver-friendly app", body: "A focused mobile flow for delivery boys: today's queue, tap to deliver or skip, instant cash collection." },
              { icon: Package, title: "Product catalog", body: "Manage SKUs across milk, water and newspaper categories with per-unit pricing." },
              { icon: Shield, title: "Multi-tenant by design", body: "Isolated data, billing and permissions per company. Activate, suspend or extend any vendor in one click." },
              { icon: Zap, title: "Lightning-fast UX", body: "Reusable components scale from desktop tables to a delivery-boy bottom-sheet on Android." },
            ].map((f) => (
              <div key={f.title} className="group rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] transition-all hover:-translate-y-1 hover:shadow-[var(--shadow-elegant)] hover:border-primary/30">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonials" className="py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">Loved by daily-supply vendors</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">Trusted by 240+ growing businesses</h2>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {[
              { name: "Rohit Sharma", role: "Owner, FreshMoo Dairy", quote: "We replaced 3 spreadsheets and a WhatsApp group with SipTrack. Daily milk routes are finally calm.", color: "from-primary to-primary-glow" },
              { name: "Anita Verma", role: "Founder, BlueDrop Water", quote: "Routes that used to take 2 hours to plan now take 5 minutes. Drivers love the mobile flow.", color: "from-primary-glow to-accent" },
              { name: "Mehul Patel", role: "Owner, City News Agency", quote: "Monthly newspaper bills used to be a nightmare. SipTrack now generates them in one click.", color: "from-accent to-primary" },
            ].map((t) => (
              <div key={t.name} className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-warning text-warning" />
                  ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-foreground">"{t.quote}"</p>
                <div className="mt-5 flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${t.color} text-primary-foreground font-semibold`}>
                    {t.name[0]}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <PricingSection />

      {/* CTA */}
      <section className="px-6 pb-24">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] p-10 md:p-16 text-primary-foreground shadow-[var(--shadow-elegant)]" style={{ backgroundImage: "var(--gradient-hero)" }}>
          <div className="absolute -top-20 -right-20 h-72 w-72 rounded-full bg-accent/30 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-primary-glow/40 blur-3xl" />
          <div className="relative grid gap-8 md:grid-cols-[1.5fr_1fr] md:items-center">
            <div>
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl text-white">Ready to modernize your delivery business?</h2>
              <p className="mt-3 text-white/85 max-w-xl">Start with a free demo workspace. No card required. Switch your operation in less than a day.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg" className="rounded-full bg-white text-primary hover:bg-white/95">
                  <Link to="/login">Get started free <ArrowRight className="ml-1 h-4 w-4" /></Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="rounded-full border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white backdrop-blur">
                  <a href="#features">See features</a>
                </Button>
              </div>
            </div>
            <ul className="space-y-3 text-sm text-white/90">
              {["Free 14-day trial", "Unlimited delivery boys", "Cancel anytime", "Priority onboarding"].map((b) => (
                <li key={b} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-accent" /> {b}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-sm text-muted-foreground md:flex-row">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-primary" />
            <span>© {new Date().getFullYear()} SipTrack. All rights reserved.</span>
          </div>
          <div className="flex gap-5">
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
            <Link to="/contact" className="hover:text-foreground">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ----------------------------------------------------------------------------
// Pricing section (uses the same FALLBACK_PLANS catalog as the in-app
// Subscription page so listed prices stay in sync everywhere).
// ----------------------------------------------------------------------------

type Cycle = "month" | "quarter" | "year";

const CYCLE_OPTIONS: { value: Cycle; label: string; tag?: string }[] = [
  { value: "month", label: "Monthly" },
  { value: "quarter", label: "Quarterly", tag: "Save ~10%" },
  { value: "year", label: "Yearly", tag: "Save ~25%" },
];

const CYCLE_SUFFIX: Record<Cycle, string> = {
  month: "/mo",
  quarter: "/quarter",
  year: "/year",
};

function inr(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function PricingSection() {
  const [cycle, setCycle] = useState<Cycle>("month");
  const purchasable = FALLBACK_PLANS.filter((p) => p.is_purchasable);
  const trial = FALLBACK_PLANS.find((p) => p.is_trial);

  return (
    <section id="pricing" className="px-6 pb-20 pt-4">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            Simple, transparent pricing
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight md:text-4xl">
            Pick a plan that fits your route
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Start free for 7 days — no card required. Upgrade when your delivery boys
            join. Cancel anytime from inside the dashboard.
          </p>

          {/* Billing cycle toggle */}
          <div className="mt-7 inline-flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-[var(--shadow-soft)]">
            {CYCLE_OPTIONS.map((opt) => {
              const active = cycle === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setCycle(opt.value)}
                  className={
                    "relative flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors " +
                    (active
                      ? "bg-primary text-primary-foreground shadow-[var(--shadow-elegant)]"
                      : "text-muted-foreground hover:text-foreground")
                  }
                >
                  {opt.label}
                  {opt.tag && (
                    <span
                      className={
                        "rounded-full px-1.5 py-0.5 text-[10px] font-semibold " +
                        (active
                          ? "bg-white/20 text-white"
                          : "bg-success/15 text-success")
                      }
                    >
                      {opt.tag}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Plan cards */}
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {purchasable.map((plan) => {
            const opt = plan.billing_options?.find((o) => o.billing_cycle === cycle);
            const monthlyEquiv =
              opt && cycle !== "month"
                ? Math.round(opt.amount_inr / (cycle === "quarter" ? 3 : 12))
                : null;
            const featured = plan.plan_code === "growth";
            return (
              <div
                key={plan.plan_code}
                className={
                  "relative flex flex-col rounded-2xl border p-6 transition-all " +
                  (featured
                    ? "border-primary/40 bg-card shadow-[var(--shadow-elegant)] md:-translate-y-2"
                    : "border-border bg-card shadow-[var(--shadow-soft)]")
                }
              >
                {featured && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary-foreground shadow-[var(--shadow-elegant)]">
                    Most popular
                  </span>
                )}
                <div className="flex items-baseline justify-between">
                  <h3 className="text-lg font-semibold tracking-tight">{plan.plan_label}</h3>
                  <span className="text-xs text-muted-foreground">{plan.user_limit_label}</span>
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-bold tracking-tight">
                    {opt ? inr(opt.amount_inr) : "—"}
                  </span>
                  <span className="text-sm text-muted-foreground">{CYCLE_SUFFIX[cycle]}</span>
                </div>
                <p className="mt-1 h-5 text-xs text-muted-foreground">
                  {monthlyEquiv ? `≈ ${inr(monthlyEquiv)} / month, billed ${cycle === "quarter" ? "every 3 months" : "annually"}` : ""}
                </p>

                <Button
                  asChild
                  className={
                    "mt-5 rounded-full " +
                    (featured ? "" : "bg-foreground text-background hover:bg-foreground/90")
                  }
                >
                  <Link to="/signup">
                    Start free trial <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>

                <ul className="mt-6 space-y-2.5 text-sm">
                  {(PLAN_FEATURES[plan.plan_code] ?? []).map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      <span className="text-foreground/90">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Trial banner */}
        {trial && (
          <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-secondary/40 p-5 text-center sm:flex-row sm:justify-between sm:text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Zap className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-semibold">{trial.plan_label} — 7 days, free</p>
                <p className="text-sm text-muted-foreground">
                  Try every Admin feature with up to {trial.user_limit_label.toLowerCase()}. No card required.
                </p>
              </div>
            </div>
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/signup">
                Start trial <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Prices in INR, exclusive of applicable taxes. Need a custom plan or invoice billing?{" "}
          <Link to="/contact" className="text-primary hover:underline">Talk to us</Link>.
        </p>
      </div>
    </section>
  );
}
