import logoIcon from "@/assets/logo-icon.png";
// Shared header + footer for the public marketing pages
// (landing, pricing, privacy, terms, contact). Keeps the chrome
// consistent so visitors always see the same nav / brand bar.
import { Link } from "@tanstack/react-router";
import { Truck, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";

export function SipTrackMark({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-7 w-7" : "h-9 w-9";
  const icon = size === "sm" ? "h-3.5 w-3.5" : "h-4.5 w-4.5";
  return (
    <div
      className={`relative flex ${box} items-center justify-center rounded-xl text-primary-foreground shadow-[var(--shadow-elegant)]`}
      style={{ backgroundImage: "var(--gradient-primary)" }}
    >
      <img src={logoIcon} alt="SipTrack" className="absolute inset-0 h-full w-full rounded-xl object-cover" />
      <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-success ring-2 ring-background" />
    </div>
  );
}

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-xl bg-background/70 border-b border-border/40">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2.5">
          <SipTrackMark />
          <span className="text-lg font-bold tracking-tight">SipTrack</span>
        </Link>
        <nav className="hidden md:flex items-center gap-7 text-sm text-muted-foreground">
          <Link to="/" hash="features" className="hover:text-foreground transition-colors">
            Features
          </Link>
          <Link to="/" hash="pricing" className="hover:text-foreground transition-colors">
            Pricing
          </Link>
          <Link to="/contact" className="hover:text-foreground transition-colors">
            Contact
          </Link>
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
  );
}

export function MarketingFooter() {
  return (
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
  );
}

/**
 * Standard wrapper for static marketing pages (privacy / terms /
 * contact). Renders the shared header + footer with a centered prose
 * column for the page body.
 */
export function MarketingPage({
  title,
  intro,
  updatedOn,
  children,
}: {
  title: string;
  intro?: string;
  updatedOn?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <MarketingHeader />

      <section className="relative isolate overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-secondary/60 via-background to-background" />
        <div className="pointer-events-none absolute -top-32 left-1/2 -z-10 h-[24rem] w-[40rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

        <div className="mx-auto max-w-3xl px-6 pt-16 pb-10 md:pt-20">
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">{title}</h1>
          {intro && (
            <p className="mt-4 text-base text-muted-foreground md:text-lg leading-relaxed">{intro}</p>
          )}
          {updatedOn && (
            <p className="mt-3 text-xs text-muted-foreground">Last updated · {updatedOn}</p>
          )}
        </div>
      </section>

      <main className="mx-auto max-w-3xl px-6 pb-24">
        <div
          className={[
            "text-foreground leading-relaxed text-[15px]",
            "[&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight",
            "[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold",
            "[&_p]:mb-4 [&_p]:text-muted-foreground",
            "[&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_ul>li]:text-muted-foreground",
            "[&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1.5 [&_ol>li]:text-muted-foreground",
            "[&_a]:text-primary [&_a]:underline-offset-4 hover:[&_a]:underline",
            "[&_strong]:text-foreground [&_strong]:font-semibold",
          ].join(" ")}
        >
          {children}
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
