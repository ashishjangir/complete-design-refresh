import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Phone, Pencil, Loader2, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { EntityFormDialog, type FieldDef } from "@/components/EntityFormDialog";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { CreateDeliveryBoyRequest, UpdateDeliveryBoyRequest } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/admin/delivery-boys")({
  head: () => ({ meta: [{ title: "Delivery Boys · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <DeliveryBoysPage />
    </RoleGuard>
  ),
});


function DeliveryBoysPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const profileQ = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => adminApi.profile(),
    staleTime: 5 * 60_000,
  });

  const featureEnabled = profileQ.data?.delivery_boy_feature_enabled !== false;

  const boysQ = useQuery({
    queryKey: ["admin", "delivery-boys"],
    queryFn: () => adminApi.listDeliveryBoys({ page: 1, page_size: 100 }),
  });
  const routesQ = useQuery({
    queryKey: ["admin", "lookups", "routes"],
    queryFn: () => adminApi.routeLookups(),
  });

  const boys = boysQ.data?.items ?? [];
  const routes = routesQ.data ?? [];

  const fields: FieldDef[] = useMemo(() => ([
    { name: "name", label: "Full name", type: "text", placeholder: "Suresh Kumar", required: true },
    { name: "phone", label: "Phone", type: "tel", placeholder: "+91 98xxx xxxxx", required: true },
    { name: "email", label: "Email", type: "email", placeholder: "name@example.com" },
    { name: "temp_password", label: "Temp password", type: "text", placeholder: "Welcome@123" },
    {
      name: "route_id", label: "Assigned route", type: "select", placeholder: "Unassigned",
      options: routes.map((r) => ({ value: String(r.id), label: r.name })),
    },
    { name: "active", label: "Active / Available", type: "switch" },
  ]), [routes]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "delivery-boys"] });

  const createM = useMutation({
    mutationFn: (body: CreateDeliveryBoyRequest) => adminApi.createDeliveryBoy(body),
    onSuccess: () => { toast.success("Delivery boy added"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const updateM = useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateDeliveryBoyRequest }) => adminApi.updateDeliveryBoy(id, body),
    onSuccess: () => { toast.success("Updated"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const toggleM = useMutation({
    mutationFn: ({ id, active, boy }: { id: number; active: boolean; boy: typeof boys[number] }) =>
      adminApi.updateDeliveryBoy(id, {
        name: boy.name ?? undefined,
        phone: boy.phone ?? undefined,
        email: boy.email ?? undefined,
        route_id: boy.route_id ?? undefined,
        active,
      }),
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });

  if (!profileQ.isLoading && !featureEnabled) {
    return (
      <AdminDashboardShell
        roleLabel={user?.tenant_name ?? "SipTrack"}
        roleSubtitle="Admin Console"
        title="Delivery boys"
        subtitle="Toggle availability and assign routes."
      >
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-card px-8 py-20 text-center shadow-[var(--shadow-soft)]">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            <ShieldOff className="h-7 w-7 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-base font-semibold">Delivery Boy Feature Disabled</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              The delivery boy feature is currently disabled for your account. Please contact your platform administrator to enable it.
            </p>
          </div>
        </div>
      </AdminDashboardShell>
    );
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Delivery boys"
      subtitle="Toggle availability and assign routes."
    >
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h3 className="font-semibold">Team ({boys.length})</h3>
          <EntityFormDialog
            title="Add delivery boy"
            description="Onboard a new team member."
            fields={fields}
            submitLabel="Add member"
            onSubmit={(v) => createM.mutateAsync({
              name: String(v.name),
              phone: String(v.phone),
              email: v.email ? String(v.email) : undefined,
              temp_password: v.temp_password ? String(v.temp_password) : undefined,
              route_id: v.route_id ? Number(v.route_id) : undefined,
            })}
            trigger={<Button size="sm"><Plus className="mr-1 h-4 w-4" /> Add member</Button>}
          />
        </div>

        {boysQ.isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {boys.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-4 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                    {(b.name ?? "?").split(" ").map((p) => p[0]).slice(0, 2).join("")}
                  </div>
                  <div>
                    <div className="font-semibold">{b.name}</div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone className="h-3 w-3" /> {b.phone}
                    </div>
                  </div>
                </div>
                <div className="flex-1" />
                <div className="hidden md:block text-sm text-muted-foreground">
                  Route · <span className="font-semibold text-foreground">{b.route ?? "—"}</span>
                </div>
                <div className="hidden md:block text-sm text-muted-foreground">
                  Today · <span className="font-semibold text-foreground">{b.deliveries}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{b.active ? "Active" : "Off"}</span>
                  <Switch
                    checked={b.active}
                    disabled={toggleM.isPending}
                    onCheckedChange={(v) => toggleM.mutate({ id: b.id, active: v, boy: b })}
                  />
                  <EntityFormDialog
                    title="Edit delivery boy"
                    description={`Update details for ${b.name}.`}
                    fields={fields}
                    initialValues={{ ...b, route_id: b.route_id ? String(b.route_id) : "" } as unknown as Record<string, unknown>}
                    submitLabel="Save changes"
                    onSubmit={(v) => updateM.mutateAsync({
                      id: b.id,
                      body: {
                        name: String(v.name),
                        phone: String(v.phone),
                        email: v.email ? String(v.email) : undefined,
                        temp_password: v.temp_password ? String(v.temp_password) : undefined,
                        route_id: v.route_id ? Number(v.route_id) : undefined,
                        active: Boolean(v.active),
                      },
                    })}
                    trigger={
                      <Button variant="ghost" size="icon" aria-label={`Edit ${b.name}`}>
                        {updateM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
                      </Button>
                    }
                  />
                </div>
              </li>
            ))}
            {boys.length === 0 && (
              <li className="p-12 text-center text-sm text-muted-foreground">
                No delivery boys yet. Add your first team member.
              </li>
            )}
          </ul>
        )}
      </div>
    </AdminDashboardShell>
  );
}
