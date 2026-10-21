import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2, Mail, Phone, MapPin, BadgeCheck, CreditCard, Calendar,
  Hourglass, ArrowRight, AlertTriangle, Clock, CheckCircle2, Save, QrCode,
} from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminApi } from "@/lib/api-admin";
import { RoleGuard } from "@/components/RoleGuard";
import type { AdminProfileDto, AdminSubscriptionDto } from "@/lib/api-types";
import { createUpiQrDataUrl, createUpiQrPayload } from "@/lib/upi-qr";

export const Route = createFileRoute("/admin/profile")({
  head: () => ({ meta: [{ title: "Profile · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin"]}>
      <AdminProfilePage />
    </RoleGuard>
  ),
});

function fmtDate(s: string | null | undefined) {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function AdminProfilePage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => adminApi.profile(),
  });

  // The subscription endpoint is the source of truth for plan dates;
  // the profile endpoint sometimes omits them. We fetch both and let
  // the view fall back to the subscription record when needed.
  const subQ = useQuery({
    queryKey: ["admin", "subscription"],
    queryFn: () => adminApi.subscription(),
  });

  return (
    <AdminDashboardShell
      roleLabel={data?.company_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Profile"
      subtitle="Your account, company, and current plan."
    >
      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-72 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive">
          Could not load your profile. {(error as Error)?.message}
        </div>
      ) : (
        <ProfileView profile={data ?? null} subscription={subQ.data ?? null} />
      )}
    </AdminDashboardShell>
  );
}

function ProfileView({
  profile,
  subscription,
}: {
  profile: AdminProfileDto | null;
  subscription: AdminSubscriptionDto | null;
}) {
  const p = profile;
  const s = subscription;
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    company_name: "",
    city: "",
    mobile: "",
    upi_id: "",
  });
  const [upiQr, setUpiQr] = useState<{ payload: string; src: string } | null>(null);

  useEffect(() => {
    setForm({
      company_name: p?.company_name ?? "",
      city: p?.city ?? "",
      mobile: p?.mobile ?? "",
      upi_id: p?.upi_id ?? "",
    });
  }, [p?.company_name, p?.city, p?.mobile, p?.upi_id]);

  const updateProfile = useMutation({
    mutationFn: () =>
      adminApi.updateProfile({
        company_name: form.company_name.trim(),
        city: form.city.trim(),
        mobile: form.mobile.trim(),
        upi_id: form.upi_id.trim() || null,
      }),
    onSuccess: async () => {
      toast.success("Profile and UPI ID updated successfully!");
      await queryClient.invalidateQueries({ queryKey: ["admin", "profile"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setField = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  useEffect(() => {
    let cancelled = false;
    const upiId = form.upi_id.trim();
    if (!upiId) {
      setUpiQr(null);
      return () => {
        cancelled = true;
      };
    }
    const payload = createUpiQrPayload(upiId, form.company_name || p?.company_name);
    createUpiQrDataUrl(payload)
      .then((src) => {
        if (!cancelled) setUpiQr({ payload, src });
      })
      .catch(() => {
        if (!cancelled) setUpiQr(null);
      });
    return () => {
      cancelled = true;
    };
  }, [form.company_name, form.upi_id, p?.company_name]);

  // Prefer the profile field; fall back to the subscription endpoint
  // if the profile didn't populate it.
  const planLabel = p?.plan_label ?? s?.plan_label ?? p?.plan_code ?? s?.plan_code ?? "—";
  const startDate = p?.start_date ?? p?.plan_start_date ?? s?.start_date ?? null;
  const endDate = p?.end_date ?? p?.plan_end_date ?? s?.end_date ?? null;
  const trialEndsAt = p?.trial_ends_at ?? s?.trial_ends_at ?? null;
  const isExpired = p?.is_expired ?? s?.is_expired ?? false;
  const isTrial = p?.is_trial ?? s?.is_trial ?? false;
  const daysLeft = p?.days_left ?? s?.days_left ?? null;
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-base font-semibold">Profile settings</h3>
            <p className="text-sm text-muted-foreground">Your company details and business UPI collection ID.</p>
          </div>
          <Button
            type="submit"
            form="admin-profile-form"
            disabled={updateProfile.isPending}
            className="shrink-0"
          >
            <Save className="mr-2 h-4 w-4" />
            {updateProfile.isPending ? "Saving..." : "Save Profile"}
          </Button>
        </div>

        <form
          id="admin-profile-form"
          className="mt-6 grid gap-5 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            updateProfile.mutate();
          }}
        >
          <Field
            icon={Building2}
            label="Company"
            value={form.company_name}
            onChange={(value) => setField("company_name", value)}
            placeholder="PaniWala Express"
            required
          />
          <Field
            icon={Phone}
            label="Mobile"
            value={form.mobile}
            onChange={(value) => setField("mobile", value)}
            placeholder="9876543210"
            required
          />
          <Field
            icon={MapPin}
            label="City"
            value={form.city}
            onChange={(value) => setField("city", value)}
            placeholder="Jaipur"
            required
          />
          <Field
            icon={CreditCard}
            label="Business UPI ID"
            value={form.upi_id}
            onChange={(value) => setField("upi_id", value)}
            placeholder="e.g. 9876543210@paytm or shopname@upi"
          />
        </form>

        <UpiQrPreview upiId={form.upi_id} qrSrc={upiQr?.src ?? null} payload={upiQr?.payload ?? null} />

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Detail icon={BadgeCheck} label="Status" value={p?.status ?? "—"} />
          <Detail icon={Mail} label="Email" value={p?.email} />
          <Detail icon={BadgeCheck} label="Full name" value={p?.full_name} />
        </div>
      </section>

      <aside className="rounded-2xl border border-border bg-gradient-to-br from-primary to-[oklch(0.4_0.18_258)] p-6 text-primary-foreground shadow-[var(--shadow-elegant)]">
        <div className="flex items-center gap-2 text-sm text-white/80">
          <CreditCard className="h-4 w-4" />
          Current plan
        </div>
        <h3 className="mt-1 text-2xl font-bold">{planLabel}</h3>

        <PlanStatusPill
          isExpired={isExpired}
          isTrial={isTrial}
          daysLeft={daysLeft}
        />

        <div className="mt-6 space-y-3 text-sm">
          <Row icon={Calendar} k="Plan starts" v={fmtDate(startDate)} />
          <Row icon={Calendar} k="Plan ends" v={fmtDate(endDate)} />
          <Row icon={Hourglass} k="Trial ends" v={fmtDate(trialEndsAt)} />
        </div>

        <Button asChild variant="secondary" className="mt-6 w-full">
          <Link to="/admin/subscription">
            Manage subscription <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </aside>
    </div>
  );
}

function UpiQrPreview({
  upiId,
  qrSrc,
  payload,
}: {
  upiId: string;
  qrSrc: string | null;
  payload: string | null;
}) {
  const hasUpi = upiId.trim().length > 0;
  return (
    <div className="mt-6 rounded-xl border border-border bg-secondary/30 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <QrCode className="h-4 w-4" />
        Business UPI QR
      </div>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-lg border border-border bg-white p-2">
          {qrSrc ? (
            <img src={qrSrc} alt="Business UPI QR code" className="h-full w-full" />
          ) : (
            <QrCode className="h-12 w-12 text-muted-foreground/50" />
          )}
        </div>
        <div className="min-w-0 text-sm">
          <div className="font-medium">{hasUpi ? upiId.trim() : "Add a Business UPI ID to generate QR"}</div>
          <p className="mt-1 text-muted-foreground">
            Scan this QR with any UPI app to verify the business payment ID before saving.
          </p>
          {payload ? (
            <code className="mt-3 block max-w-full truncate rounded-md bg-background px-2 py-1 text-xs text-muted-foreground">
              {payload}
            </code>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Field({
  icon: Icon,
  label,
  value,
  onChange,
  placeholder,
  required,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </Label>
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
      />
    </div>
  );
}

function Detail({
  icon: Icon, label, value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="mt-1 truncate text-sm font-semibold">{value || "—"}</div>
    </div>
  );
}

function PlanStatusPill({
  isExpired, isTrial, daysLeft,
}: { isExpired: boolean; isTrial: boolean; daysLeft: number | null }) {
  let Icon = CheckCircle2;
  let label = isTrial ? "On trial" : "Active";
  let tone = "bg-white/15 text-white";

  if (isExpired) {
    Icon = AlertTriangle;
    label = isTrial ? "Trial expired" : "Plan expired";
    tone = "bg-red-500/25 text-red-50";
  } else if (typeof daysLeft === "number" && daysLeft <= 7) {
    Icon = Clock;
    label = `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
    tone = "bg-amber-400/25 text-amber-50";
  }

  return (
    <span className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
      <Icon className="h-3.5 w-3.5" /> {label}
    </span>
  );
}

function Row({
  icon: Icon, k, v,
}: {
  icon: React.ComponentType<{ className?: string }>;
  k: string;
  v: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-white/10 pb-2">
      <span className="inline-flex items-center gap-2 text-white/80">
        <Icon className="h-3.5 w-3.5" /> {k}
      </span>
      <span className="font-semibold">{v}</span>
    </div>
  );
}
