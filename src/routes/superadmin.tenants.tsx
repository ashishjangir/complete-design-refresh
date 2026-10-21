// @ts-nocheck
import { PageSizeSelect } from "@/components/PageSizeSelect";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, MoreHorizontal, CalendarPlus, Pause, Play, Trash2, Eye, CalendarIcon, Loader2, ToggleLeft } from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, localDateStr } from "@/lib/utils";
import { FilterBar, initialFilterState, type FilterState } from "@/components/FilterBar";
import { superAdminNav } from "@/lib/nav";
import { superadminApi, type FeatureFlagsRequest } from "@/lib/api-superadmin";
import type { TenantDto } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/superadmin/tenants")({
  head: () => ({ meta: [{ title: "Admins · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["SuperAdmin"]}>
      <TenantsPage />
    </RoleGuard>
  ),
});

function toISO(d: Date) { return localDateStr(d); }

function TenantsPage() {
  const qc = useQueryClient();
  const [filters, setFilters] = useState<FilterState>(initialFilterState);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const tenantsQ = useQuery({
    queryKey: ["superadmin", "tenants", { search: filters.search, status: filters.status, page, pageSize }],
    queryFn: () => superadminApi.listTenants({
      search: filters.search || undefined,
      status: filters.status === "all" ? undefined : filters.status,
      page, page_size: pageSize,
    }),
  });

  const tenants = tenantsQ.data?.items ?? [];
  const total = tenantsQ.data?.total ?? 0;

  const [extendOpen, setExtendOpen] = useState(false);
  const [activeTenant, setActiveTenant] = useState<TenantDto | null>(null);
  const [extendDate, setExtendDate] = useState<Date | undefined>();
  const [viewOpen, setViewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TenantDto | null>(null);

  function invalidate() {
    qc.invalidateQueries({ queryKey: ["superadmin", "tenants"] });
    qc.invalidateQueries({ queryKey: ["superadmin", "dashboard"] });
  }

  const extendM = useMutation({
    mutationFn: ({ id, date }: { id: number; date: Date }) =>
      superadminApi.extendTenant(id, { new_end_date: toISO(date) }),
    onSuccess: (_d, vars) => {
      toast.success("Subscription extended", { description: `New expiry: ${format(vars.date, "PP")}` });
      invalidate();
      setExtendOpen(false);
      setActiveTenant(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const suspendM = useMutation({
    mutationFn: (id: number) => superadminApi.suspendTenant(id),
    onSuccess: () => { toast.success("Tenant suspended"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const activateM = useMutation({
    mutationFn: (id: number) => superadminApi.activateTenant(id),
    onSuccess: () => { toast.success("Tenant activated"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteM = useMutation({
    mutationFn: (id: number) => superadminApi.deleteTenant(id),
    onSuccess: (_d, id) => {
      const name = tenants.find((t) => t.db_id === id)?.company ?? "Tenant";
      toast.success(`${name} removed`);
      invalidate();
      setDeleteTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleFlagsM = useMutation({
    mutationFn: ({ id, flags }: { id: number; flags: FeatureFlagsRequest }) =>
      superadminApi.updateFeatureFlags(id, flags),
    onMutate: ({ flags }) => {
      setActiveTenant((prev) => prev ? { ...prev, ...flags } : prev);
    },
    onSuccess: (res, { flags }) => {
      setActiveTenant((prev) => prev ? { ...prev, ...res } : prev);
      invalidate();
      if ("delivery_boy_feature_enabled" in flags) {
        toast.success(`Delivery Boy Feature ${res.delivery_boy_feature_enabled ? "enabled" : "disabled"}`);
      } else if ("bulk_monthly_delivery_enabled" in flags) {
        toast.success(`Monthly Bulk Delivery ${res.bulk_monthly_delivery_enabled ? "enabled" : "disabled"}`);
      } else {
        toast.success("Feature flags updated");
      }
    },
    onError: (e: Error, { flags }) => {
      toast.error(e.message);
      const reverted = Object.fromEntries(
        Object.entries(flags).map(([k, v]) => [k, !v])
      ) as FeatureFlagsRequest;
      setActiveTenant((prev) => prev ? { ...prev, ...reverted } : prev);
    },
  });

  function openExtend(t: TenantDto) {
    setActiveTenant(t);
    const base = new Date(t.expiry);
    if (!isNaN(base.getTime())) {
      base.setFullYear(base.getFullYear() + 1);
      setExtendDate(base);
    } else setExtendDate(new Date());
    setExtendOpen(true);
  }

  function toggleStatus(t: TenantDto) {
    if (t.status === "Active") suspendM.mutate(t.db_id);
    else activateM.mutate(t.db_id);
  }

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / pageSize)), [total, pageSize]);
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, (page - 1) * pageSize + tenants.length);

  return (
    <DashboardShell
      roleLabel="Platform"
      roleSubtitle="Super Admin Console"
      items={superAdminNav}
      title="Admin management"
      subtitle="Activate, suspend or extend any company admin's subscription."
    >
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <FilterBar
          value={filters}
          onChange={(f) => { setFilters(f); setPage(1); }}
          searchPlaceholder="Search admins…"
          statusOptions={[
            { value: "Active", label: "Active" },
            { value: "Trial", label: "Trial" },
            { value: "Expired", label: "Expired" },
          ]}
          rightSlot={
            <Button asChild size="sm">
              <Link to="/superadmin/create"><Plus className="mr-1 h-4 w-4" /> New Admin</Link>
            </Button>
          }
        />

        <div className="md:hidden divide-y divide-border">
          {tenantsQ.isLoading && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-4"><Skeleton className="h-20 w-full" /></div>
          ))}
          {tenants.map((t) => (
            <div key={t.db_id} className="touch-press p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-semibold leading-tight">{t.company}</div>
                  <div className="truncate text-xs text-muted-foreground mt-0.5">{t.admin}</div>
                </div>
                <StatusBadge tone={t.status === "Active" ? "success" : t.status === "Trial" ? "info" : "danger"}>
                  {t.status ?? "—"}
                </StatusBadge>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                <div>
                  <div className="text-muted-foreground">Phone</div>
                  <div className="font-medium truncate">{t.phone || "—"}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Plan</div>
                  <div className="font-medium truncate">{t.plan}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Expiry</div>
                  <div className="font-medium">{t.expiry?.slice(0,10) ?? "—"}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Users</div>
                  <div className="font-medium">{t.users.toLocaleString()}</div>
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <Button variant="outline" size="sm" className="h-10 flex-1" onClick={() => openExtend(t)}>
                  <CalendarPlus className="mr-1.5 h-4 w-4" /> Extend
                </Button>
                <Button variant="outline" size="sm" className="h-10 flex-1" onClick={() => { setActiveTenant(t); setViewOpen(true); }}>
                  <Eye className="mr-1.5 h-4 w-4" /> View
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" className="h-10 w-10" aria-label="More actions">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuLabel>Manage</DropdownMenuLabel>
                    <DropdownMenuItem onClick={() => toggleStatus(t)}>
                      {t.status === "Active" ? (<><Pause className="h-4 w-4" /> Suspend</>) : (<><Play className="h-4 w-4" /> Activate</>)}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setDeleteTarget(t)} className="text-destructive focus:text-destructive">
                      <Trash2 className="h-4 w-4" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))}
          {!tenantsQ.isLoading && tenants.length === 0 && (
            <div className="px-4 py-12 text-center text-sm text-muted-foreground">No admins match your filters.</div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3 hidden md:table-cell">Phone</th>
                <th className="px-4 py-3 hidden md:table-cell">Plan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 hidden lg:table-cell">Start</th>
                <th className="px-4 py-3 hidden lg:table-cell">Expiry</th>
                <th className="px-4 py-3 hidden xl:table-cell">Users</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tenantsQ.isLoading && Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}><td colSpan={9} className="px-4 py-3"><Skeleton className="h-6 w-full" /></td></tr>
              ))}
              {tenants.map((t) => (
                <tr key={t.db_id} className="transition-colors hover:bg-muted/30">
                  <td className="px-4 py-3 font-semibold">{t.company}</td>
                  <td className="px-4 py-3 text-muted-foreground">{t.admin}</td>
                  <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{t.phone}</td>
                  <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{t.plan}</td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={t.status === "Active" ? "success" : t.status === "Trial" ? "info" : "danger"}>
                      {t.status ?? "—"}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">{t.start_date?.slice(0,10)}</td>
                  <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">{t.expiry?.slice(0,10)}</td>
                  <td className="px-4 py-3 hidden xl:table-cell">{t.users.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <Button variant="outline" size="sm" onClick={() => openExtend(t)}>Extend</Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label="More actions" title="More actions">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuLabel>Manage</DropdownMenuLabel>
                          <DropdownMenuItem onClick={() => { setActiveTenant(t); setViewOpen(true); }}>
                            <Eye className="h-4 w-4" /> View details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openExtend(t)}>
                            <CalendarPlus className="h-4 w-4" /> Extend subscription
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggleStatus(t)}>
                            {t.status === "Active" ? (<><Pause className="h-4 w-4" /> Suspend</>) : (<><Play className="h-4 w-4" /> Activate</>)}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setDeleteTarget(t)} className="text-destructive focus:text-destructive">
                            <Trash2 className="h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              ))}
              {!tenantsQ.isLoading && tenants.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-sm text-muted-foreground">No admins match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 text-xs text-muted-foreground">
          <span>
            Showing {rangeStart}-{rangeEnd} of {total} · Page {page} of {totalPages}
          </span>
          <PageSizeSelect value={pageSize} onChange={(size) => { setPageSize(size); setPage(1); }} />
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page<=1} onClick={() => setPage((p) => p-1)}>Prev</Button>
            <span className="min-w-16 text-center font-medium text-foreground">
              {page} / {totalPages}
            </span>
            <Button variant="outline" size="sm" disabled={page>=totalPages} onClick={() => setPage((p) => p+1)}>Next</Button>
          </div>
        </div>
      </div>

      <Dialog open={extendOpen} onOpenChange={setExtendOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Extend subscription</DialogTitle>
            <DialogDescription>
              {activeTenant ? `${activeTenant.company} · current expiry ${activeTenant.expiry?.slice(0,10)}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label>New expiry date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" type="button"
                  className={cn("w-full justify-start text-left font-normal", !extendDate && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {extendDate ? format(extendDate, "PPP") : <span>Pick a date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={extendDate} onSelect={setExtendDate}
                  disabled={(d) => activeTenant ? d <= new Date(activeTenant.expiry) : false}
                  initialFocus className={cn("p-3 pointer-events-auto")} />
              </PopoverContent>
            </Popover>
            <div className="flex flex-wrap gap-2 pt-1">
              {[1, 3, 6, 12].map((m) => (
                <Button key={m} variant="outline" size="sm" type="button"
                  onClick={() => {
                    if (!activeTenant) return;
                    const d = new Date(activeTenant.expiry);
                    d.setMonth(d.getMonth() + m);
                    setExtendDate(d);
                  }}
                >+{m}m</Button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExtendOpen(false)}>Cancel</Button>
            <Button
              onClick={() => activeTenant && extendDate && extendM.mutate({ id: activeTenant.db_id, date: extendDate })}
              disabled={!extendDate || extendM.isPending}
            >
              {extendM.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Confirm extension
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{activeTenant?.company}</DialogTitle>
            <DialogDescription>Admin account overview</DialogDescription>
          </DialogHeader>
          {activeTenant && (
            <>
              <dl className="grid grid-cols-3 gap-y-3 text-sm">
                <dt className="text-muted-foreground">Admin</dt><dd className="col-span-2 font-medium">{activeTenant.admin}</dd>
                <dt className="text-muted-foreground">Phone</dt><dd className="col-span-2 font-medium">{activeTenant.phone}</dd>
                <dt className="text-muted-foreground">Email</dt><dd className="col-span-2 font-medium">{activeTenant.email ?? "—"}</dd>
                <dt className="text-muted-foreground">City</dt><dd className="col-span-2 font-medium">{activeTenant.city ?? "—"}</dd>
                <dt className="text-muted-foreground">Plan</dt><dd className="col-span-2 font-medium">{activeTenant.plan}</dd>
                <dt className="text-muted-foreground">Status</dt>
                <dd className="col-span-2">
                  <StatusBadge tone={activeTenant.status === "Active" ? "success" : activeTenant.status === "Trial" ? "info" : "danger"}>
                    {activeTenant.status ?? "—"}
                  </StatusBadge>
                </dd>
                <dt className="text-muted-foreground">Start</dt><dd className="col-span-2 font-medium">{activeTenant.start_date?.slice(0,10)}</dd>
                <dt className="text-muted-foreground">End</dt><dd className="col-span-2 font-medium">{activeTenant.expiry?.slice(0,10)}</dd>
                <dt className="text-muted-foreground">Users</dt><dd className="col-span-2 font-medium">{activeTenant.users.toLocaleString()}</dd>
              </dl>
              <div className="mt-4 space-y-2">
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-medium">
                        <ToggleLeft className="h-4 w-4 text-primary" />
                        Delivery Boy Feature
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Enable or disable delivery boy app access and operations for this tenant.
                      </p>
                    </div>
                    <Switch
                      checked={activeTenant.delivery_boy_feature_enabled ?? true}
                      onCheckedChange={(v) =>
                        toggleFlagsM.mutate({ id: activeTenant.db_id, flags: { delivery_boy_feature_enabled: v } })
                      }
                      disabled={toggleFlagsM.isPending}
                      aria-label="Toggle delivery boy feature"
                    />
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-medium">
                        <ToggleLeft className="h-4 w-4 text-primary" />
                        Monthly Bulk Delivery Mode
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Replaces daily stop generation with month-end bulk delivery.
                      </p>
                    </div>
                    <Switch
                      checked={activeTenant.bulk_monthly_delivery_enabled ?? false}
                      onCheckedChange={(v) =>
                        toggleFlagsM.mutate({ id: activeTenant.db_id, flags: { bulk_monthly_delivery_enabled: v } })
                      }
                      disabled={toggleFlagsM.isPending}
                      aria-label="Toggle monthly bulk delivery mode"
                    />
                  </div>
                </div>
              </div>
            </>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setViewOpen(false)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this admin?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `This will permanently remove ${deleteTarget.company} (${deleteTarget.admin}) and revoke access for ${deleteTarget.users.toLocaleString()} users. This action cannot be undone.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && deleteM.mutate(deleteTarget.db_id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteM.isPending}
            >
              {deleteM.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Delete admin
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  );
}
