import logoIcon from "@/assets/logo-icon.png";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Truck, ArrowRight, Lock, Phone, Mail, Building2, User, MapPin, Eye, EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth, defaultRoutePath } from "@/lib/auth";
import { ApiClientError } from "@/lib/api";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Sign up — SipTrack" },
      {
        name: "description",
        content:
          "Create your SipTrack admin account. Set up your delivery business in minutes — no card required for the trial.",
      },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const { signupAdmin, isAuthenticated, role, ready } = useAuth();

  const [companyName, setCompanyName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  function getStrength(p: string): { score: number; label: string; color: string } {
    if (!p) return { score: 0, label: "", color: "" };
    let score = 0;
    if (p.length >= 6) score++;
    if (p.length >= 10) score++;
    if (/[A-Z]/.test(p)) score++;
    if (/[0-9]/.test(p)) score++;
    if (/[^A-Za-z0-9]/.test(p)) score++;
    if (score <= 1) return { score, label: "Weak", color: "bg-destructive" };
    if (score <= 3) return { score, label: "Fair", color: "bg-amber-400" };
    if (score === 4) return { score, label: "Good", color: "bg-blue-500" };
    return { score, label: "Strong", color: "bg-green-500" };
  }

  const strength = getStrength(password);

  // Already signed in? Bounce to home dashboard.
  useEffect(() => {
    if (ready && isAuthenticated) {
      navigate({ to: defaultRoutePath(role), replace: true });
    }
  }, [ready, isAuthenticated, role, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim() || !adminName.trim() || !email.trim() || !mobile.trim() || !password || !city.trim()) {
      toast.error("Please fill in all fields.");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const user = await signupAdmin({
        company_name: companyName.trim(),
        admin_name: adminName.trim(),
        email: email.trim(),
        mobile: mobile.trim(),
        password,
        city: city.trim(),
      });
      toast.success(`Welcome to SipTrack${user.full_name ? `, ${user.full_name}` : ""}`);
      navigate({ to: defaultRoutePath(user.role ?? "Admin"), replace: true });
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Signup failed. Please try again.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-0 -z-10 opacity-90" style={{ backgroundImage: "var(--gradient-hero)" }} />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_10%,white,transparent_40%)] opacity-20" />

      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 text-primary-foreground">
        <Link to="/" className="flex items-center gap-2.5">
          <div
            className="relative flex h-9 w-9 items-center justify-center rounded-xl text-primary-foreground shadow-[var(--shadow-elegant)]"
            style={{ backgroundImage: "var(--gradient-primary)" }}
          >
            <img src={logoIcon} alt="SipTrack" className="absolute inset-0 h-full w-full rounded-xl object-cover" />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-card" />
          </div>
          <span className="text-lg font-bold tracking-tight">SipTrack</span>
        </Link>
        <Link to="/login" className="text-sm text-white/80 hover:text-white">
          Already have an account? Sign in
        </Link>
      </header>

      <main className="mx-auto flex max-w-lg items-center px-6 pb-16 pt-6 lg:pt-12">
        <div className="w-full rounded-3xl border border-border bg-card p-7 shadow-[var(--shadow-elegant)] md:p-10">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Create your admin account</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Get started with SipTrack in minutes — set up your company and invite your delivery team.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 grid gap-4 sm:grid-cols-2">
            <FieldGroup label="Company name" icon={Building2} className="sm:col-span-2">
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Aqua Fresh" autoComplete="organization" required className="h-11 pl-9" />
            </FieldGroup>

            <FieldGroup label="Your full name" icon={User}>
              <Input value={adminName} onChange={(e) => setAdminName(e.target.value)}
                placeholder="Rohit Sharma" autoComplete="name" required className="h-11 pl-9" />
            </FieldGroup>

            <FieldGroup label="City" icon={MapPin}>
              <Input value={city} onChange={(e) => setCity(e.target.value)}
                placeholder="Surat" autoComplete="address-level2" required className="h-11 pl-9" />
            </FieldGroup>

            <FieldGroup label="Email" icon={Mail}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="rohit@example.com" autoComplete="email" required className="h-11 pl-9" />
            </FieldGroup>

            <FieldGroup label="Mobile number" icon={Phone}>
              <Input type="tel" inputMode="numeric" value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="9876543210" autoComplete="tel" required className="h-11 pl-9" />
            </FieldGroup>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters" autoComplete="new-password"
                  minLength={6} required className="h-11 pl-9 pr-10"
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
              {/* Strength indicator */}
              {password.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                          i <= strength.score ? strength.color : "bg-muted"
                        }`}
                      />
                    ))}
                  </div>
                  <p className={`text-xs font-medium transition-colors ${
                    strength.score <= 1 ? "text-destructive" :
                    strength.score <= 3 ? "text-amber-500" :
                    strength.score === 4 ? "text-blue-500" : "text-green-600"
                  }`}>
                    {strength.label}
                    {strength.score <= 1 && " — add uppercase, numbers or symbols"}
                    {strength.score === 2 && " — try adding numbers or symbols"}
                    {strength.score === 3 && " — looking better!"}
                    {strength.score >= 4 && " — great password"}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="confirm">Confirm password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="confirm"
                  type={showConfirm ? "text" : "password"}
                  value={confirm} onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Re-enter your password" autoComplete="new-password"
                  required className="h-11 pl-9 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {confirm.length > 0 && (
                <p className={`text-xs font-medium ${password === confirm ? "text-green-600" : "text-destructive"}`}>
                  {password === confirm ? "✓ Passwords match" : "✗ Passwords do not match"}
                </p>
              )}
            </div>

            <Button type="submit" size="lg" className="h-11 w-full rounded-xl sm:col-span-2" disabled={loading}>
              {loading ? "Creating account…" : (<>Create account <ArrowRight className="ml-1 h-4 w-4" /></>)}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Already onboarded?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in to your dashboard
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function FieldGroup({
  label, icon: Icon, className, children,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label>{label}</Label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        {children}
      </div>
    </div>
  );
}
