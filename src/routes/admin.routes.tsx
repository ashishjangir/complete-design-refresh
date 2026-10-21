import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Plus, UserPlus, Pencil, Loader2, ListOrdered } from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { FilterBar, initialFilterState, type FilterState } from "@/components/FilterBar";
import { EntityFormDialog, type FieldDef } from "@/components/EntityFormDialog";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { CreateRouteRequest, UpdateRouteRequest } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/admin/routes")({
  head: () => ({ meta: [{ title: "Routes · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <RoutesPage />
    </RoleGuard>
  ),
});

function RoutesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const routesQ = useQuery({
    queryKey: ["admin", "routes"],
    queryFn: () => adminApi.listRoutes({ page: 1, page_size: 100 }),
  });
  const boysQ = useQuery({
    queryKey: ["admin", "lookups", "boys"],
    queryFn: () => adminApi.deliveryBoyLookups(),
  });

  const routes = routesQ.data?.items ?? [];
  const boys = boysQ.data ?? [];

  const fields: FieldDef[] = useMemo(() => ([
    { name: "name", label: "Route name", type: "text", placeholder: "Route D", required: true },
    { name: "area", label: "Area covered", type: "text", placeholder: "Bandra · Juhu" },
    {
      name: "assigned_to", label: "Assign delivery boy", type: "select", placeholder: "Unassigned",
      options: boys.map((b) => ({ value: String(b.id), label: b.name })),
    },
    { name: "is_active", label: "Active route", type: "switch" },
  ]), [boys]);

  const assignFields: FieldDef[] = useMemo(() => ([
    {
      name: "assigned_to", label: "Delivery boy", type: "select", placeholder: "Unassigned",
      options: boys.map((b) => ({ value: String(b.id), label: b.name })),
    },
  ]), [boys]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "routes"] });

  const createM = useMutation({
    mutationFn: (body: CreateRouteRequest) => adminApi.createRoute(body),
    onSuccess: () => { toast.success("Route created"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const updateM = useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateRouteRequest }) => adminApi.updateRoute(id, body),
    onSuccess: () => { toast.success("Route updated"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Route management"
      subtitle="Create routes and assign delivery boys."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {routesQ.isLoading ? (
            [0, 1].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)
          ) : (
            <>
              {routes.map((r) => (
                <div key={r.id} className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border p-4 gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-primary shrink-0" />
                        <h3 className="font-semibold line-clamp-1">{r.name}</h3>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {r.area ?? "—"} · {r.stop_count ?? r.customer_count ?? 0} customers · Assigned to {r.assigned_to_name ?? "—"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 sm:shrink-0">
                      <EntityFormDialog
                        title="Edit route"
                        description={`Update ${r.name}.`}
                        fields={fields}
                        initialValues={{
                          name: r.name,
                          area: r.area,
                          assigned_to: r.assigned_to ? String(r.assigned_to) : "",
                          is_active: r.is_active,
                        } as Record<string, unknown>}
                        submitLabel="Save changes"
                        onSubmit={(v) => updateM.mutateAsync({
                          id: r.id,
                          body: {
                            name: String(v.name),
                            area: v.area ? String(v.area) : undefined,
                            assigned_to: v.assigned_to ? Number(v.assigned_to) : null,
                            is_active: Boolean(v.is_active),
                          },
                        })}
                        trigger={
                          <Button size="sm" variant="outline" aria-label={`Edit ${r.name}`}>
                            {updateM.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Pencil className="mr-1 h-4 w-4" />} Edit
                          </Button>
                        }
                      />
                      <EntityFormDialog
                        title={`Assign boy to ${r.name}`}
                        fields={assignFields}
                        submitLabel="Assign"
                        initialValues={{ assigned_to: r.assigned_to ? String(r.assigned_to) : "" } as Record<string, unknown>}
                        onSubmit={(v) => updateM.mutateAsync({
                          id: r.id,
                          body: {
                            name: r.name ?? undefined,
                            area: r.area ?? undefined,
                            is_active: r.is_active,
                            assigned_to: v.assigned_to ? Number(v.assigned_to) : null,
                          },
                        })}
                        trigger={
                          <Button size="sm" variant="outline">
                            <UserPlus className="mr-1 h-4 w-4" /> Assign boy
                          </Button>
                        }
                      />
                      <Button size="sm" variant="outline" asChild aria-label={`Sequence ${r.name}`}>
                        <Link to="/admin/route-sequence/$routeId" params={{ routeId: String(r.id) }}>
                          <ListOrdered className="mr-1 h-4 w-4" /> Sequence
                        </Link>
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-muted-foreground">
                    <div>
                      Customers: <span className="font-semibold text-foreground">{r.stop_count ?? r.customer_count ?? 0}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs">{r.is_active ? "Active" : "Inactive"}</span>
                      <Switch
                        checked={r.is_active}
                        disabled={updateM.isPending}
                        onCheckedChange={(v) => updateM.mutate({
                          id: r.id,
                          body: {
                            name: r.name ?? undefined,
                            area: r.area ?? undefined,
                            assigned_to: r.assigned_to ?? null,
                            is_active: v,
                          },
                        })}
                        aria-label={`Toggle ${r.name} active`}
                      />
                    </div>
                  </div>
                </div>
              ))}
              {routes.length === 0 && (
                <div className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
                  No routes yet. Create one to start sequencing customers.
                </div>
              )}
              <EntityFormDialog
                title="Create new route"
                description="Define a new delivery route."
                fields={fields}
                initialValues={{ is_active: true } as Record<string, unknown>}
                submitLabel="Create route"
                onSubmit={(v) => createM.mutateAsync({
                  name: String(v.name),
                  area: v.area ? String(v.area) : undefined,
                  assigned_to: v.assigned_to ? Number(v.assigned_to) : undefined,
                  is_active: v.is_active === undefined ? true : Boolean(v.is_active),
                })}
                trigger={
                  <Button variant="outline" className="w-full">
                    <Plus className="mr-1 h-4 w-4" /> Create new route
                  </Button>
                }
              />
            </>
          )}
        </div>

        <aside className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] h-fit">
          <h3 className="font-semibold">Delivery boys</h3>
          <p className="text-xs text-muted-foreground">Available team members.</p>
          <ul className="mt-4 space-y-2">
            {boys.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-xl border border-border bg-secondary/40 p-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {b.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{b.name}</div>
                </div>
              </li>
            ))}
            {boys.length === 0 && (
              <li className="text-xs text-muted-foreground py-4 text-center">No team members yet.</li>
            )}
          </ul>
        </aside>
      </div>
    </AdminDashboardShell>
  );
}
