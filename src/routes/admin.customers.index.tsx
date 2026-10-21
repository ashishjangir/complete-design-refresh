// @ts-nocheck
import { PageSizeSelect } from "@/components/PageSizeSelect";
import { CustomerQuickSaleDialog } from "@/components/CustomerQuickSaleDialog";
import { ShoppingCart } from "lucide-react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, ExternalLink, Loader2, BookOpen, Copy, Check, Trash2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EntityFormDialog, type FieldDef } from "@/components/EntityFormDialog";
import { FilterBar, initialFilterState, type FilterState } from "@/components/FilterBar";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { CreateCustomerRequest, UpdateCustomerRequest, CustomerDto, CreateRouteRequest } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/admin/customers/")({
  head: () => ({ meta: [{ title: "Customers · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <CustomersPage />
    </RoleGuard>
  ),
});

function CustomersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<FilterState>(initialFilterState);
  const [routeFilter, setRouteFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function copyId(id: string) {
    navigator.clipboard.writeText(id).then(() => {
      setCopiedId(id);
      toast.success("Customer ID copied");
      setTimeout(() => setCopiedId(null), 2000);
    });
  }
  const [pageSize, setPageSize] = useState(10);
  const [saleCustomer, setSaleCustomer] = useState<CustomerDto | null>(null);

  const customersQ = useQuery({
    queryKey: [
      "admin", "customers",
      { search: filters.search, status: filters.status, route: routeFilter, page, pageSize },
    ],
    queryFn: () => adminApi.listCustomers({
      search: filters.search || undefined,
      status: filters.status === "all" ? undefined : filters.status,
      route_id: routeFilter === "all" ? undefined : Number(routeFilter),
      page, page_size: pageSize,
    }),
  });
  const routesQ = useQuery({
    queryKey: ["admin", "lookups", "routes"],
    queryFn: () => adminApi.routeLookups(),
  });

  const customers = customersQ.data?.items ?? [];
  const total = customersQ.data?.total ?? 0;
  const routes = routesQ.data ?? [];
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, (page - 1) * pageSize + customers.length);

  const createRouteM = useMutation({
    mutationFn: (body: CreateRouteRequest) => adminApi.createRoute(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "lookups", "routes"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const fields: FieldDef[] = useMemo(() => ([
    { name: "name", label: "Customer name", type: "text", placeholder: "Ramesh Apartments", required: true },
    { name: "phone", label: "Phone", type: "tel", placeholder: "+91 98xxx xxxxx" },
    { name: "email", label: "Email", type: "email", placeholder: "name@example.com" },
    { name: "area", label: "Area", type: "text", placeholder: "Bandra West" },
    { name: "address", label: "Address", type: "text", placeholder: "Building, street…" },
    {
      name: "route_id", label: "Route", type: "select", placeholder: "Unassigned",
      options: routes.map((r) => ({ value: String(r.id), label: r.name })),
      createPlaceholder: "Route name…",
      onCreateOption: async (name: string) => {
        const created = await createRouteM.mutateAsync({ name });
        return { value: String(created.id), label: created.name ?? "" };
      },
    },
    { name: "opening_balance", label: "Opening balance (₹)", type: "number", placeholder: "0" },
    { name: "is_active", label: "Active", type: "switch" },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ]), [routes]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "customers"] });

  const createM = useMutation({
    mutationFn: (body: CreateCustomerRequest) => adminApi.createCustomer(body),
    onSuccess: (created) => {
      toast.success("Customer created", {
        description: "Add at least one subscription so deliveries can start.",
      });
      invalidate();
      const id = created?.id ?? (created?.db_id ? String(created.db_id) : null);
      if (id) {
        navigate({ to: "/admin/customers/$customerId", params: { customerId: id } });
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const updateM = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: UpdateCustomerRequest }) => {
      const updated = await adminApi.updateCustomer(id, body);

      // Cascade the customer's active flag to all of their subscriptions
      // so an inactive customer doesn't keep generating delivery stops
      // (and re-activating a customer turns their plan back on without
      // forcing the admin to re-flip every subscription by hand).
      if (typeof body.is_active === "boolean") {
        try {
          const subs = await adminApi.listCustomerSubscriptions(id);
          const target = body.is_active;
          const stale = subs.filter((s) => s.is_active !== target);
          if (stale.length > 0) {
            await Promise.all(
              stale.map((s) =>
                adminApi.updateCustomerSubscription(id, s.id, { is_active: target }),
              ),
            );
            // Refresh the detail page's view of subscriptions if it's open.
            qc.invalidateQueries({ queryKey: ["admin", "customer", id, "subscriptions"] });
          }
        } catch (err) {
          // Don't fail the whole update if the cascade can't complete —
          // surface a soft warning so the admin knows to check.
          toast.warning("Customer updated, but couldn't sync subscriptions", {
            description: (err as Error)?.message ?? undefined,
          });
        }
      }
      return updated;
    },
    onSuccess: () => { toast.success("Customer updated"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteM = useMutation({
    mutationFn: async (id: string) => adminApi.deleteCustomer(id),
    onSuccess: () => {
      toast.success("Customer deleted successfully");
      invalidate();
    },
    onError: (e: any) => {
      const msg = e?.message || "";
      if (msg.includes("customer_delete_failed") || msg.includes("400")) {
        toast.error("Cannot delete customer because transactions or activity exist for this customer.");
      } else {
        toast.error("Failed to delete customer");
      }
    },
  });

  function toCreate(v: Record<string, unknown>): CreateCustomerRequest {
    return {
      name: String(v.name),
      phone: v.phone ? String(v.phone) : undefined,
      email: v.email ? String(v.email) : undefined,
      area: v.area ? String(v.area) : undefined,
      address: v.address ? String(v.address) : undefined,
      route_id: v.route_id ? Number(v.route_id) : undefined,
      opening_balance: v.opening_balance !== "" && v.opening_balance != null ? Number(v.opening_balance) : undefined,
    };
  }

  function toUpdate(v: Record<string, unknown>): UpdateCustomerRequest {
    return {
      name: String(v.name),
      phone: v.phone ? String(v.phone) : undefined,
      email: v.email ? String(v.email) : undefined,
      area: v.area ? String(v.area) : undefined,
      address: v.address ? String(v.address) : undefined,
      route_id: v.route_id ? Number(v.route_id) : undefined,
      opening_balance:
        v.opening_balance !== "" && v.opening_balance != null
          ? Number(v.opening_balance)
          : undefined,
      is_active: Boolean(v.is_active),
    };
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Customers"
      subtitle={`${total} total customers`}
    >
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <FilterBar
          value={filters}
          onChange={(v) => { setFilters(v); setPage(1); }}
          searchPlaceholder="Search by name, phone, area…"
          statusOptions={[
            { value: "active", label: "Active" },
            { value: "inactive", label: "Inactive" },
          ]}
          hideDateRange
          extraSlot={
            <Select
              value={routeFilter}
              onValueChange={(v) => { setRouteFilter(v); setPage(1); }}
            >
              <SelectTrigger className="h-9 w-[160px]">
                <SelectValue placeholder="Route" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All routes</SelectItem>
                <SelectItem value="0">Unassigned</SelectItem>
                {routes.map((r) => (
                  <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
          rightSlot={
            <EntityFormDialog
              title="Add customer"
              description="Create a new customer record."
              fields={fields}
              submitLabel="Create customer"
              onSubmit={(v) => createM.mutateAsync(toCreate(v))}
              trigger={<Button size="sm"><Plus className="mr-1 h-4 w-4" /> Add customer</Button>}
            />
          }
        />

        {/* Mobile: card list (≤md). Desktop table is hidden on phones below. */}
        <ul className="md:hidden divide-y divide-border">
          {customersQ.isLoading ? (
            [0, 1, 2, 3].map((i) => (
              <li key={i} className="p-4"><Skeleton className="h-20 w-full rounded-xl" /></li>
            ))
          ) : customers.length === 0 ? (
            <li className="px-4 py-12 text-center text-sm text-muted-foreground">No customers found.</li>
          ) : (
            customers.map((c: CustomerDto) => (
              <li key={`m-${c.db_id}`} className="touch-press p-4 active:bg-muted/40 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    to="/admin/customers/$customerId"
                    params={{ customerId: c.id ?? String(c.db_id) }}
                    className="min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate text-base font-semibold text-foreground">{c.name}</span>
                      {!c.is_active && <StatusBadge tone="danger">Inactive</StatusBadge>}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1">
                      <span className="font-mono text-[11px] text-muted-foreground">{c.id}</span>
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); copyId(c.id ?? String(c.db_id)); }}
                        aria-label="Copy customer ID"
                        title="Copy customer ID"
                        className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        {copiedId === (c.id ?? String(c.db_id)) ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{c.phone}</span>
                      {c.area && <span>· {c.area}</span>}
                      {c.route && <span>· {c.route}</span>}
                    </div>
                  </Link>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`text-base font-bold ${c.closing_balance < 0 ? "text-success" : c.closing_balance > 0 ? "text-destructive" : "text-foreground"}`}>
                      {c.closing_balance < 0 ? `Cr ₹${Math.abs(c.closing_balance).toLocaleString("en-IN")}` : `₹${c.closing_balance.toLocaleString("en-IN")}`}
                    </span>
                    <Switch
                      checked={c.is_active}
                      onCheckedChange={(next) =>
                        updateM.mutate({
                          id: c.id ?? String(c.db_id),
                          body: {
                            name: c.name ?? undefined,
                            phone: c.phone ?? undefined,
                            email: c.email ?? undefined,
                            area: c.area ?? undefined,
                            address: c.address ?? undefined,
                            route_id: c.route_id ?? undefined,
                            opening_balance: c.opening_balance ?? undefined,
                            is_active: next,
                          },
                        })
                      }
                      aria-label={`Toggle ${c.name} active`}
                    />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setSaleCustomer(c)}><ShoppingCart className="mr-1 h-3.5 w-3.5" />Create sale</Button>
                  <Button asChild variant="outline" size="sm" className="flex-1">
                    <Link to="/admin/customers/$customerId" params={{ customerId: c.id ?? String(c.db_id) }}>
                      <ExternalLink className="mr-1 h-3.5 w-3.5" /> Open
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="flex-1">
                    <Link
                      to="/admin/customers/$customerId"
                      params={{ customerId: c.id ?? String(c.db_id) }}
                      search={{ tab: "ledger" }}
                    >
                      <BookOpen className="mr-1 h-3.5 w-3.5" /> Ledger
                    </Link>
                  </Button>
                  <EntityFormDialog
                    title="Edit customer"
                    description={`Update details for ${c.name}.`}
                    fields={fields}
                    initialValues={{
                      ...c,
                      route_id: c.route_id ? String(c.route_id) : "",
                      opening_balance: c.opening_balance ?? "",
                    } as unknown as Record<string, unknown>}
                    submitLabel="Save changes"
                    onSubmit={(v) => updateM.mutateAsync({ id: c.id ?? String(c.db_id), body: toUpdate(v) })}
                    trigger={
                      <Button variant="outline" size="sm" className="flex-1" aria-label={`Edit ${c.name}`}>
                        <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                      </Button>
                    }
                  />
                </div>
              </li>
            ))
          )}
        </ul>

        {/* Desktop: original table layout, unchanged. */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3 hidden md:table-cell">Phone</th>
                <th className="px-4 py-3 hidden lg:table-cell">Area</th>
                <th className="px-4 py-3 hidden lg:table-cell">Route</th>
                <th className="px-4 py-3">Closing Balance</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customersQ.isLoading ? (
                [0, 1, 2, 3, 4].map((i) => (
                  <tr key={i}>
                    <td colSpan={8} className="px-4 py-3"><Skeleton className="h-8 w-full" /></td>
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    No customers found.
                  </td>
                </tr>
              ) : (
                customers.map((c: CustomerDto) => (
                  <tr key={c.db_id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <span className="font-mono text-xs text-muted-foreground">{c.id}</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); copyId(c.id ?? String(c.db_id)); }}
                          aria-label="Copy customer ID"
                          title="Copy customer ID"
                          className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        >
                          {copiedId === (c.id ?? String(c.db_id)) ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{c.name}</td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{c.phone}</td>
                    <td className="px-4 py-3 hidden lg:table-cell">{c.area ?? "—"}</td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {c.route ? <StatusBadge tone="info">{c.route}</StatusBadge> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      <span className={c.closing_balance < 0 ? "text-success" : c.closing_balance > 0 ? "text-destructive" : "text-foreground"}>
                        {c.closing_balance < 0 ? `Cr ₹${Math.abs(c.closing_balance).toLocaleString("en-IN")}` : `₹${c.closing_balance.toLocaleString("en-IN")}`}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={c.is_active}
                          onCheckedChange={(next) =>
                            updateM.mutate({
                              id: c.id ?? String(c.db_id),
                              body: {
                                name: c.name ?? undefined,
                                phone: c.phone ?? undefined,
                                email: c.email ?? undefined,
                                area: c.area ?? undefined,
                                address: c.address ?? undefined,
                                route_id: c.route_id ?? undefined,
                                opening_balance: c.opening_balance ?? undefined,
                                is_active: next,
                              },
                            })
                          }
                          aria-label={`Toggle ${c.name} active`}
                        />
                        {!c.is_active && <StatusBadge tone="danger">Inactive</StatusBadge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <Button asChild variant="ghost" size="icon" aria-label={`View ${c.name}`} title="View Details">
                          <Link to="/admin/customers/$customerId" params={{ customerId: c.id ?? String(c.db_id) }}>
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Create sale for ${c.name}`} title="Create sale" onClick={() => setSaleCustomer(c)}><ShoppingCart className="h-4 w-4" /></Button>
                        <Button asChild variant="ghost" size="icon" aria-label={`Ledger ${c.name}`} title="View Ledger">
                          <Link
                            to="/admin/customers/$customerId"
                            params={{ customerId: c.id ?? String(c.db_id) }}
                            search={{ tab: "ledger" }}
                          >
                            <BookOpen className="h-4 w-4" />
                          </Link>
                        </Button>
                        <EntityFormDialog
                          title="Edit customer"
                          description={`Update details for ${c.name}.`}
                          fields={fields}
                          initialValues={{
                            ...c,
                            route_id: c.route_id ? String(c.route_id) : "",
                            opening_balance: c.opening_balance ?? "",
                          } as unknown as Record<string, unknown>}
                          submitLabel="Save changes"
                          onSubmit={(v) => updateM.mutateAsync({ id: c.id ?? String(c.db_id), body: toUpdate(v) })}
                          trigger={
                            <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`} title="Edit Customer">
                              {updateM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
                            </Button>
                          }
                        />
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete ${c.name}`}
                              title="Delete Customer"
                              className="text-destructive hover:text-destructive"
                              disabled={deleteM.isPending}
                            >
                              {deleteM.isPending && deleteM.variables === (c.id ?? String(c.db_id)) ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Customer?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete {c.name}? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteM.mutate(c.id ?? String(c.db_id))}>
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </td>
                  </tr>
                ))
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
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</Button>
            <span className="min-w-16 text-center font-medium text-foreground">
              {page} / {totalPages}
            </span>
            <Button variant="outline" size="sm" disabled={page * pageSize >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      </div>
      {saleCustomer && <CustomerQuickSaleDialog key={saleCustomer.db_id} customer={saleCustomer} onClose={() => setSaleCustomer(null)} />}
    </AdminDashboardShell>
  );
}
