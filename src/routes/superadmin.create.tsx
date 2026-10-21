// @ts-nocheck
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { useMutation } from "@tanstack/react-query";
import { CalendarIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/DashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, localDateStr } from "@/lib/utils";
import { superAdminNav } from "@/lib/nav";
import { superadminApi } from "@/lib/api-superadmin";
import { RoleGuard } from "@/components/RoleGuard";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/superadmin/create")({
  head: () => ({ meta: [{ title: "Create Admin · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["SuperAdmin"]}>
      <CreateAdmin />
    </RoleGuard>
  ),
});

const PLAN_META: Record<string, { label: string; price: string; trialDays?: number }> = {
  trial:   { label: "Free Trial — 14 days", price: "₹0",     trialDays: 14 },
  starter: { label: "Starter — ₹999/mo",     price: "₹999"   },
  growth:  { label: "Growth — ₹2,499/mo",    price: "₹2,499" },
  scale:   { label: "Scale — ₹5,999/mo",     price: "₹5,999" },
};

function addMonthsTo(d: Date, months: number) { const x = new Date(d); x.setMonth(x.getMonth()+months); return x; }
function addDaysTo(d: Date, days: number) { const x = new Date(d); x.setDate(x.getDate()+days); return x; }
function toISO(d: Date) { return localDateStr(d); }

function CreateAdmin() {
  const navigate = useNavigate();

  const [companyName, setCompanyName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [plan, setPlan] = useState("growth");
  const [status, setStatus] = useState("Active");
  const [bulkMonthly, setBulkMonthly] = useState(false);
  const [deliveryBoyEnabled, setDeliveryBoyEnabled] = useState(true);
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date | undefined>(() => addMonthsTo(new Date(), 12));

  const planInfo = PLAN_META[plan] || PLAN_META.growth;

  function applyPlan(next: string) {
    setPlan(next);
    const meta = PLAN_META[next] || PLAN_META.growth;
    if (meta.trialDays) setEndDate(addDaysTo(startDate, meta.trialDays));
    else setEndDate(addMonthsTo(startDate, 12));
  }
  function applyStart(d: Date | undefined) {
    if (!d) return;
    setStartDate(d);
    if (planInfo.trialDays) setEndDate(addDaysTo(d, planInfo.trialDays));
    else if (endDate && endDate <= d) setEndDate(addMonthsTo(d, 12));
  }

  const durationLabel = useMemo(() => {
    if (!endDate) return "—";
    const ms = endDate.getTime() - startDate.getTime();
    const days = Math.max(0, Math.round(ms / (1000 * 60 * 60 * 24)));
    if (days < 60) return `${days} day${days === 1 ? "" : "s"}`;
    const months = Math.round(days / 30);
    return `${months} month${months === 1 ? "" : "s"}`;
  }, [startDate, endDate]);

  const createM = useMutation({
    mutationFn: () => superadminApi.createTenant({
      company_name: companyName,
      admin_full_name: adminName,
      admin_email: adminEmail,
      admin_password: adminPassword,
      phone: phone || undefined,
      city: city || undefined,
      plan_code: plan,
      status,
      start_date: toISO(startDate),
      end_date: endDate ? toISO(endDate) : undefined,
      bulk_monthly_delivery_enabled: bulkMonthly || undefined,
      delivery_boy_feature_enabled: deliveryBoyEnabled,
    }),
    onSuccess: () => {
      toast.success("Admin created", { description: `${planInfo.label} · ${format(startDate, "PP")} → ${endDate ? format(endDate, "PP") : "—"}` });
      navigate({ to: "/superadmin/tenants" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!endDate || endDate <= startDate) { toast.error("End date must be after start date"); return; }
    if (!companyName || !adminName || !adminEmail || !adminPassword) {
      toast.error("Please fill in all required fields"); return;
    }
    createM.mutate();
  }

  return (
    <DashboardShell
      roleLabel="Platform"
      roleSubtitle="Super Admin Console"
      items={superAdminNav}
      title="Create Admin"
      subtitle="Onboard a new water company onto the SipTrack platform."
    >
      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <h3 className="text-base font-semibold">Company & admin details</h3>
          <p className="text-sm text-muted-foreground">All required fields must be filled.</p>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <Field label="Company name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="AquaPure Co." required />
            <Field label="Admin name" value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Rohit Sharma" required />
            <Field label="Admin email" type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="rohit@aquapure.in" required />
            <Field label="Admin password" type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="Min 8 characters" required />
            <Field label="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98xxx xxxxx" />
            <Field label="City" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Mumbai" />

            <div className="space-y-1.5">
              <Label>Subscription plan</Label>
              <Select value={plan} onValueChange={applyPlan}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PLAN_META).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Trial">Trial</SelectItem>
                  <SelectItem value="Inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Subscription start date</Label>
              <DatePickerField date={startDate} onChange={applyStart} />
            </div>
            <div className="space-y-1.5">
              <Label>Subscription end date</Label>
              <DatePickerField date={endDate} onChange={setEndDate} fromDate={startDate} />
              <p className="text-xs text-muted-foreground">Duration: {durationLabel}</p>
            </div>

            <div className="md:col-span-2 space-y-3">
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-medium">Delivery Boy Feature</Label>
                    <p className="text-xs text-muted-foreground">
                      Enable delivery boy app access and delivery boy operations for this tenant.
                    </p>
                  </div>
                  <Switch
                    checked={deliveryBoyEnabled}
                    onCheckedChange={setDeliveryBoyEnabled}
                    aria-label="Toggle delivery boy feature"
                  />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-medium">Monthly Bulk Delivery Mode</Label>
                    <p className="text-xs text-muted-foreground">
                      Use month-end bulk delivery and invoice flow instead of daily stop marking.
                    </p>
                  </div>
                  <Switch
                    checked={bulkMonthly}
                    onCheckedChange={setBulkMonthly}
                    aria-label="Toggle monthly bulk delivery mode"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex justify-end gap-2">
            <Button asChild variant="outline" type="button"><Link to="/superadmin/tenants">Cancel</Link></Button>
            <Button type="submit" disabled={createM.isPending}>
              {createM.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Create Admin
            </Button>
          </div>
        </div>

        <aside className="rounded-2xl border border-border bg-gradient-to-br from-primary to-[oklch(0.4_0.18_258)] p-6 text-primary-foreground shadow-[var(--shadow-elegant)]">
          <h3 className="text-base font-semibold">Plan summary</h3>
          <p className="mt-1 text-sm text-white/80">{planInfo.label}</p>
          <div className="mt-6 space-y-2 text-sm">
            <Row k="Start" v={format(startDate, "PP")} />
            <Row k="End"   v={endDate ? format(endDate, "PP") : "—"} />
            <Row k="Duration" v={durationLabel} />
            <Row k="Plan rate" v={`${planInfo.price}${planInfo.trialDays ? "" : "/mo"}`} />
          </div>
          <div className="mt-6 border-t border-white/20 pt-4 text-sm">
            <div className="flex items-center justify-between">
              <span>Billed</span>
              <span className="text-2xl font-bold">{planInfo.price}</span>
            </div>
            <div className="text-xs text-white/70">
              {planInfo.trialDays ? "No charge during trial" : "+ GST · billed monthly"}
            </div>
          </div>
        </aside>
      </form>
    </DashboardShell>
  );
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input {...props} />
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/10 pb-2">
      <span className="text-white/80">{k}</span>
      <span className="font-semibold">{v}</span>
    </div>
  );
}

function DatePickerField({
  date, onChange, fromDate,
}: {
  date: Date | undefined;
  onChange: (d: Date | undefined) => void;
  fromDate?: Date;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" type="button"
          className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground")}>
          <CalendarIcon className="mr-2 h-4 w-4" />
          {date ? format(date, "PPP") : <span>Pick a date</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={date} onSelect={onChange}
          disabled={fromDate ? (d) => d <= fromDate : undefined}
          initialFocus className={cn("p-3 pointer-events-auto")} />
      </PopoverContent>
    </Popover>
  );
}