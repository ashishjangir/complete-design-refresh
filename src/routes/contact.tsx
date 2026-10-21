import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Phone, MapPin, MessageCircle, Send, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MarketingHeader, MarketingFooter } from "@/components/MarketingShell";
import { toast } from "sonner";
import { contactUsApi } from "@/lib/api";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact us — SipTrack" },
      {
        name: "description",
        content:
          "Get in touch with the SipTrack team for sales, onboarding, billing and product help. We respond on every business day.",
      },
    ],
  }),
  component: ContactPage,
});

const SUPPORT_EMAIL = "support@siptrack.in";
const SUPPORT_PHONE = "+91 9214003030";
const SUPPORT_WHATSAPP = "919214003030"; // wa.me format
const OFFICE_ADDRESS = "Siliro Softech\nF1-4, 1st Floor, Komal Complex\nAsota, Nagaur (Raj.) 341306";

function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("General enquiry");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !topic.trim() || !message.trim()) {
      toast.error("Please fill in all fields.");
      return;
    }
    setSubmitting(true);
    try {
      await contactUsApi({ name: name.trim(), email: email.trim(), topic, message: message.trim() });
      setSent(true);
      setName(""); setEmail(""); setTopic("General enquiry"); setMessage("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong. Please try again.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <MarketingHeader />

      <section className="relative isolate overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-secondary/60 via-background to-background" />
        <div className="pointer-events-none absolute -top-32 left-1/2 -z-10 h-[24rem] w-[40rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="mx-auto max-w-5xl px-6 pt-16 pb-10 md:pt-20">
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Talk to us</h1>
          <p className="mt-4 text-base text-muted-foreground md:text-lg leading-relaxed max-w-2xl">
            Whether you're sizing up SipTrack for your route, mid-onboarding, or stuck on
            something specific — we're a small team and we read every message.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        <div className="grid gap-8 md:grid-cols-[1.1fr_1fr]">
          {/* Contact form */}
          <div className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-[var(--shadow-soft)]">
            <h2 className="text-xl font-semibold tracking-tight">Send a message</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Fill the form and we'll get back within one business day.
            </p>

            {sent ? (
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-success/30 bg-success/5 p-4 text-sm">
                <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Message received!</p>
                  <p className="mt-1 text-muted-foreground">
                    Thanks for reaching out. We've received your message and will get back
                    to you within one business day.
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-3 -ml-2"
                    onClick={() => setSent(false)}
                  >
                    Send another message
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-name">Your name</Label>
                    <Input
                      id="contact-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ravi Kumar"
                      autoComplete="name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-email">Email</Label>
                    <Input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@business.com"
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-topic">What's it about?</Label>
                  <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                  >
                    <option>General enquiry</option>
                    <option>Sales & pricing</option>
                    <option>Onboarding help</option>
                    <option>Billing & invoices</option>
                    <option>Bug report</option>
                    <option>Feature request</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us a little about your delivery business and how we can help…"
                    rows={5}
                  />
                </div>

                <Button type="submit" className="rounded-full" disabled={submitting}>
                  {submitting
                    ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</>
                    : <><Send className="h-4 w-4" /> Send message</>}
                </Button>
              </form>
            )}
          </div>

          {/* Direct channels */}
          <div className="space-y-4">
            <ContactCard
              icon={<Mail className="h-5 w-5 text-primary" />}
              title="Email"
              line={SUPPORT_EMAIL}
              href={`mailto:${SUPPORT_EMAIL}`}
              cta="Open mail"
              subline="Best for detailed questions, screenshots and invoices."
            />
            <ContactCard
              icon={<Phone className="h-5 w-5 text-primary" />}
              title="Phone"
              line={SUPPORT_PHONE}
              href={`tel:${SUPPORT_PHONE.replace(/\s+/g, "")}`}
              cta="Call now"
              subline="Mon–Sat · 9 AM to 7 PM IST."
            />
            <ContactCard
              icon={<MessageCircle className="h-5 w-5 text-primary" />}
              title="WhatsApp"
              line="Chat with the team"
              href={`https://wa.me/${SUPPORT_WHATSAPP}`}
              cta="Open chat"
              subline="Quickest for short questions and onboarding help."
              external
            />
            <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                  <MapPin className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Office</p>
                  <p className="mt-1 text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                    {OFFICE_ADDRESS}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}

function ContactCard({
  icon, title, line, href, cta, subline, external,
}: {
  icon: React.ReactNode;
  title: string;
  line: string;
  href: string;
  cta: string;
  subline: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className="group block rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] transition-all hover:border-primary/40 hover:shadow-[var(--shadow-elegant)]"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 shrink-0">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-sm text-foreground truncate">{line}</p>
          <p className="mt-1.5 text-xs text-muted-foreground">{subline}</p>
        </div>
        <span className="text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100 shrink-0 mt-1">
          {cta} →
        </span>
      </div>
    </a>
  );
}
