import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EntityFormDialog, type FieldDef } from "@/components/EntityFormDialog";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import type { ProductDto, CreateProductRequest, UpdateProductRequest } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/admin/products")({
  head: () => ({ meta: [{ title: "Products · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <ProductsPage />
    </RoleGuard>
  ),
});

const productFields: FieldDef[] = [
  { name: "sku", label: "SKU", type: "text", placeholder: "WTR-20L", required: true },
  { name: "name", label: "Product name", type: "text", placeholder: "Mineral Jar 20L", required: true },
  { name: "unit_label", label: "Unit", type: "text", placeholder: "jar / bottle / litre" },
  { name: "price", label: "Price (₹)", type: "number", placeholder: "90", required: true },
  { name: "is_active", label: "Active", type: "switch" },
];

const createDefaults: Record<string, unknown> = { is_active: true };

/**
 * Pick a per-product emoji from the name/SKU/unit so the catalogue
 * doesn't look like a sea of identical water-jar tiles. Falls back to
 * a generic package icon when nothing matches.
 */
function pickProductEmoji(p: ProductDto): string {
  const hay = `${p.name ?? ""} ${p.sku ?? ""} ${p.unit_label ?? ""}`.toLowerCase();
  const match = (...terms: string[]) => terms.some((t) => hay.includes(t));

  if (match("milk", "doodh", "dairy", "curd", "dahi", "paneer", "ghee", "butter")) return "🥛";
  if (match("water", "jar", "bisleri", "mineral", "aqua", "rashan paani")) return "💧";
  if (match("juice", "nimbu", "lemon")) return "🧃";
  if (match("tea", "chai")) return "🍵";
  if (match("coffee")) return "☕";
  if (match("gas", "lpg", "cylinder")) return "🛢️";
  if (match("news", "paper", "akhbar", "magazine")) return "📰";
  if (match("bread", "loaf", "bun", "pav")) return "🍞";
  if (match("egg", "anda")) return "🥚";
  if (match("rice", "chawal", "grain", "wheat", "atta", "flour")) return "🌾";
  if (match("oil", "tel")) return "🫒";
  if (match("sugar", "cheeni", "salt", "namak")) return "🧂";
  if (match("soap", "detergent", "shampoo")) return "🧼";
  if (match("snack", "biscuit", "cookie", "namkeen")) return "🍪";
  if (match("vegetable", "sabzi", "veg ", "fruit")) return "🥬";
  if (match("ice", "cream")) return "🍦";
  if (match("yogurt", "lassi")) return "🥛";
  return "📦";
}

function ProductsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const productsQ = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => adminApi.listProducts({ page: 1, page_size: 100 }),
  });
  const products = productsQ.data?.items ?? [];

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "products"] });

  const createM = useMutation({
    mutationFn: (body: CreateProductRequest) => adminApi.createProduct(body),
    onSuccess: () => { toast.success("Product created"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const updateM = useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateProductRequest }) => adminApi.updateProduct(id, body),
    onSuccess: () => { toast.success("Product updated"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  // Convenience: flip just the is_active flag without re-typing every other field.
  function toggleActive(p: ProductDto, next: boolean) {
    updateM.mutate({
      id: p.id,
      body: {
        sku: p.sku ?? "",
        name: p.name ?? "",
        unit_label: p.unit_label ?? undefined,
        price: p.price,
        is_active: next,
      },
    });
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title="Products"
      subtitle={`${products.length} SKU${products.length === 1 ? "" : "s"}`}
    >
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <div className="flex items-center justify-between border-b border-border p-4">
          <p className="text-sm text-muted-foreground">Manage SKUs, units and prices.</p>
          <EntityFormDialog
            title="Add product"
            description="Create a new product SKU."
            fields={productFields}
            initialValues={createDefaults}
            submitLabel="Create product"
            onSubmit={(v) => createM.mutateAsync({
              sku: String(v.sku),
              name: String(v.name),
              unit_label: v.unit_label ? String(v.unit_label) : undefined,
              price: Number(v.price),
              is_active: Boolean(v.is_active),
            })}
            trigger={<Button size="sm"><Plus className="mr-1 h-4 w-4" /> Add product</Button>}
          />
        </div>

        {/* Mobile: compact rows. */}
        <ul className="md:hidden divide-y divide-border">
          {productsQ.isLoading ? (
            [0, 1, 2, 3].map((i) => (
              <li key={i} className="p-4"><Skeleton className="h-14 w-full rounded-xl" /></li>
            ))
          ) : products.length === 0 ? (
            <li className="px-4 py-12 text-center text-sm text-muted-foreground">
              No products yet. Create your first SKU to get started.
            </li>
          ) : (
            products.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-4">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xl"
                  aria-hidden="true"
                >
                  {pickProductEmoji(p)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">{p.name}</span>
                    {!p.is_active && <StatusBadge tone="danger">Inactive</StatusBadge>}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="font-mono">{p.sku}</span>
                    {p.unit_label && <span>· {p.unit_label}</span>}
                    <span>· Sold {p.sold}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-base font-bold text-primary">₹{p.price}</div>
                  <div className="mt-1 flex items-center justify-end gap-1.5">
                    <Switch
                      checked={p.is_active}
                      onCheckedChange={(next) => toggleActive(p, next)}
                      aria-label={`Toggle ${p.name} active`}
                    />
                    <EditProductButton p={p} onSubmit={(body) => updateM.mutateAsync({ id: p.id, body })} pending={updateM.isPending} />
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>

        {/* Desktop: table. */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 w-12"></th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3 hidden lg:table-cell">Unit</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3 hidden lg:table-cell">Sold</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {productsQ.isLoading ? (
                [0, 1, 2, 3, 4].map((i) => (
                  <tr key={i}>
                    <td colSpan={8} className="px-4 py-3"><Skeleton className="h-8 w-full" /></td>
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    No products yet. Create your first SKU to get started.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-lg"
                        aria-hidden="true"
                      >
                        {pickProductEmoji(p)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                        {p.sku}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold">{p.name}</td>
                    <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">{p.unit_label ?? "—"}</td>
                    <td className="px-4 py-3 font-semibold text-primary">₹{p.price}</td>
                    <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">{p.sold}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={p.is_active}
                          onCheckedChange={(next) => toggleActive(p, next)}
                          aria-label={`Toggle ${p.name} active`}
                        />
                        {!p.is_active && <StatusBadge tone="danger">Inactive</StatusBadge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <EditProductButton p={p} onSubmit={(body) => updateM.mutateAsync({ id: p.id, body })} pending={updateM.isPending} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminDashboardShell>
  );
}

function EditProductButton({
  p,
  onSubmit,
  pending,
}: {
  p: ProductDto;
  onSubmit: (body: UpdateProductRequest) => Promise<unknown>;
  pending: boolean;
}) {
  return (
    <EntityFormDialog
      title="Edit product"
      description={`Update details for ${p.name}.`}
      fields={productFields}
      initialValues={p as unknown as Record<string, unknown>}
      submitLabel="Save changes"
      onSubmit={(v) =>
        onSubmit({
          sku: String(v.sku),
          name: String(v.name),
          unit_label: v.unit_label ? String(v.unit_label) : undefined,
          price: Number(v.price),
          is_active: Boolean(v.is_active),
        })
      }
      trigger={
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit ${p.name}`} title="Edit product">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
        </Button>
      }
    />
  );
}
