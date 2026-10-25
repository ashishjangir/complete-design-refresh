import logoIcon from "@/assets/logo-icon.png";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Truck, ArrowRight, Lock, Phone, Mail, Building2, User, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useAuth, defaultRoutePath } from "@/lib/auth";
import { forgotPasswordApi, ApiClientError } from "@/lib/api";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Login — SipTrack" },
      { name: "description", content: "Sign in to your SipTrack dashboard. You'll be routed to the right workspace based on your role." },
      { property: "og:title", content: "Login — SipTrack" },
      { property: "og:description", content: "Sign in to your SipTrack dashboard." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { login, isAuthenticated, role, ready } = useAuth();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // If already authenticated, bounce to home dashboard
  useEffect(() => {
    if (ready && isAuthenticated) {
      navigate({ to: defaultRoutePath(role), replace: true });
    }
  }, [ready, isAuthenticated, role, navigate]);

  // Forgot password dialog
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotPhone, setForgotPhone] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  // Request access dialog (still local — no backend endpoint)
  const [requestOpen, setRequestOpen] = useState(false);
  const [reqLoading, setReqLoading] = useState(false);
  const [reqForm, setReqForm] = useState({
    name: "", company: "", email: "", phone: "", role: "Admin", message: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(phone.trim(), password);
      toast.success(`Welcome${user.full_name ? `, ${user.full_name}` : ""}`);
      navigate({ to: defaultRoutePath(user.role), replace: true });
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Login failed. Please try again.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!forgotPhone.trim()) {
      toast.error("Enter your registered phone number.");
      return;
    }
    setForgotLoading(true);
    try {
      await forgotPasswordApi(forgotPhone.trim());
      toast.success("Reset link sent", {
        description: `If an account exists for ${forgotPhone}, a password reset SMS has been dispatched.`,
      });
      setForgotOpen(false);
      setForgotPhone("");
    } catch (err) {
      // Backend returns 200 for security; only network/server errors land here.
      const msg = err instanceof ApiClientError ? err.message : "Could not send reset link. Try again.";
      toast.error(msg);
    } finally {
      setForgotLoading(false);
    }
  }

  function handleRequestSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reqForm.name || !reqForm.email || !reqForm.phone) {
      toast.error("Please fill in name, email and phone.");
      return;
    }
    setReqLoading(true);
    setTimeout(() => {
      setReqLoading(false);
      setRequestOpen(false);
      toast.success("Access requested", {
        description: `Thanks ${reqForm.name}, our team will reach out at ${reqForm.email} within 24 hours.`,
      });
      setReqForm({ name: "", company: "", email: "", phone: "", role: "Admin", message: "" });
    }, 600);
  }

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-0 -z-10 opacity-90" style={{ backgroundImage: "var(--gradient-hero)" }} />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_10%,white,transparent_40%)] opacity-20" />

      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 text-primary-foreground">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl text-primary-foreground shadow-[var(--shadow-elegant)]" style={{ backgroundImage: "var(--gradient-primary)" }}>
            <img src={logoIcon} alt="SipTrack" className="absolute inset-0 h-full w-full rounded-xl object-cover" />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-card" />
          </div>
          <span className="text-lg font-bold tracking-tight">SipTrack</span>
        </Link>

      </header>

      <main className="mx-auto flex max-w-md items-center px-6 pb-16 pt-6 lg:pt-16">
        <div className="w-full rounded-3xl border border-border bg-card p-7 shadow-[var(--shadow-elegant)] md:p-10">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Sign in to SipTrack</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Enter your registered phone number and password.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone number</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="phone" type="tel" inputMode="numeric"
                  placeholder="Enter your phone number"
                  value={phone} onChange={(e) => setPhone(e.target.value)}
                  className="h-11 pl-9" required autoComplete="username"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <button
                  type="button"
                  onClick={() => { setForgotPhone(phone); setForgotOpen(true); }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot?
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password" type={showPassword ? "text" : "password"} placeholder="••••••••"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  className="h-11 pl-9 pr-10" required autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" className="mt-2 h-11 w-full rounded-xl" disabled={loading}>
              {loading ? "Signing in…" : (<>Sign in <ArrowRight className="ml-1 h-4 w-4" /></>)}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            New to SipTrack?{" "}
            <Link to="/signup" className="font-medium text-primary hover:underline">
              SignUp
            </Link>
          </p>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Joining an existing company?{" "}
            <button type="button" onClick={() => setRequestOpen(true)} className="font-medium text-primary hover:underline">
              Request access
            </button>
          </p>
        </div>
      </main>

      {/* Forgot password */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset your password</DialogTitle>
            <DialogDescription>
              Enter your registered phone number. We'll send a one-time reset link via SMS.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="forgot-phone">Phone number</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="forgot-phone" type="tel" inputMode="numeric"
                  placeholder="10-digit mobile number"
                  value={forgotPhone} onChange={(e) => setForgotPhone(e.target.value)}
                  className="h-11 pl-9" required />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={forgotLoading}>
                {forgotLoading ? "Sending…" : "Send reset link"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Request access */}
      <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Request access to SipTrack</DialogTitle>
            <DialogDescription>
              Tell us a bit about your business. Our onboarding team will set up your workspace within 24 hours.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRequestSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="req-name">Full name</Label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="req-name" placeholder="Rohit Sharma" value={reqForm.name}
                  onChange={(e) => setReqForm({ ...reqForm, name: e.target.value })}
                  className="h-10 pl-9" required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="req-company">Company</Label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="req-company" placeholder="AquaPure Co." value={reqForm.company}
                  onChange={(e) => setReqForm({ ...reqForm, company: e.target.value })}
                  className="h-10 pl-9" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="req-email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="req-email" type="email" placeholder="rohit@aquapure.in" value={reqForm.email}
                  onChange={(e) => setReqForm({ ...reqForm, email: e.target.value })}
                  className="h-10 pl-9" required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="req-phone">Phone</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="req-phone" type="tel" inputMode="numeric" placeholder="+91 98xxx xxxxx" value={reqForm.phone}
                  onChange={(e) => setReqForm({ ...reqForm, phone: e.target.value })}
                  className="h-10 pl-9" required />
              </div>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="req-role">I want to use SipTrack as</Label>
              <select id="req-role" value={reqForm.role}
                onChange={(e) => setReqForm({ ...reqForm, role: e.target.value })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option>Admin (water company owner)</option>
                <option>Delivery Boy</option>
                <option>Customer</option>
                <option>Other</option>
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="req-message">Anything else? (optional)</Label>
              <Textarea id="req-message" placeholder="Approx number of customers, city, current setup…"
                value={reqForm.message}
                onChange={(e) => setReqForm({ ...reqForm, message: e.target.value })}
                rows={3} />
            </div>
            <DialogFooter className="gap-2 sm:col-span-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setRequestOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={reqLoading}>
                {reqLoading ? "Submitting…" : "Submit request"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
