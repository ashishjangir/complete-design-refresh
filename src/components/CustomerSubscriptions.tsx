import { useMemo, useState, useCallback } from "react";
import { useBackClose } from "@/hooks/useBackClose";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Loader2, PackagePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { adminApi } from "@/lib/api-admin";
import type {
  CreateCustomerSubscriptionRequest,
  CustomerSubscriptionDto,
  ProductLookup,
} from "@/lib/api-types";

const FREQUENCY_OPTIONS = [
  { value: "Daily", label: "Daily" },
  { value: "Alternate", label: "Alternate days" },
  { value: "Weekly", label: "Weekly" },
];

function todayISO(): string {
  // Local YYYY-MM-DD (avoid UTC drift from toISOString).
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

type FormState = {
  product_id: string;
  frequency: string;
  qty: string;
  rate: string;
  start_date: string;
  is_active: boolean;
};

function emptyForm(): FormState {
  return {
    product_id: "",
    frequency: "Daily",
    qty: "1",
    rate: "",
    start_date: todayISO(),
    is_active: true,
  };
}

function fromDto(s: CustomerSubscriptionDto): FormState {
  return {
    product_id: String(s.product_id ?? ""),
    frequency: s.frequency || "Daily",
    qty: String(s.qty ?? ""),
    rate: String(s.rate ?? ""),
    start_date: s.start_date || todayISO(),
    is_active: Boolean(s.is_active),
  };
}

function SubscriptionForm({
  initial,
  products,
  submitting,
  onCancel,
  onSubmit,
}: {
  initial: FormState;
  products: ProductLookup[];
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (body: CreateCustomerSubscriptionRequest) => void;
}) {
  const [form, setForm] = useState<FormState>(initial);

  const update = useCallback(<K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
  }, []);

  const pickProduct = useCallback((productId: string) => {
    const p = products.find((p) => String(p.id) === productId);
    setForm((f) => ({
      ...f,
      product_id: productId,
      // Prefill rate from product price only if user hasn't set a rate yet,
      // OR if the previous product's price was the current rate.
      rate: p && (f.rate === "" || Number(f.rate) === 0) ? String(p.price) : f.rate,
    }));
  }, [products]);

  const submit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!form.product_id) {
      toast.error("Please select a product");
      return;
    }
    const qty = Number(form.qty);
    const rate = Number(form.rate);
    if (!Number.isFinite(qty) || qty <= 0) {
      toast.error("Quantity must be greater than zero");
      return;
    }
    if (!Number.isFinite(rate) || rate < 0) {
      toast.error("Rate must be a valid number");
      return;
    }
    if (!form.start_date) {
      toast.error("Please pick a start date");
      return;
    }
    onSubmit({
      product_id: Number(form.product_id),
      frequency: form.frequency || "Daily",
      qty,
      rate,
      start_date: form.start_date,
      is_active: form.is_active,
    });
  }, [form, onSubmit]);

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="sub-product">Product</Label>
          <Select value={form.product_id} onValueChange={pickProduct}>
            <SelectTrigger id="sub-product">
              <SelectValue placeholder="Select product…" />
            </SelectTrigger>
            <SelectContent>
              {products.length === 0 ? (
                <div className="px-2 py-3 text-xs text-muted-foreground">
                  No active products.
                </div>
              ) : (
                products.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.name} {p.price ? `· ₹${p.price}` : ""}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sub-frequency">Frequency</Label>
          <Select
            value={form.frequency}
            onValueChange={(v) => update("frequency", v)}
          >
            <SelectTrigger id="sub-frequency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FREQUENCY_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sub-qty">Quantity</Label>
          <Input
            id="sub-qty"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={form.qty}
            onChange={(e) => update("qty", e.target.value)}
            placeholder="1.5"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sub-rate">Rate (₹)</Label>
          <Input
            id="sub-rate"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={form.rate}
            onChange={(e) => update("rate", e.target.value)}
            placeholder="0.00"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sub-start">Start date</Label>
          <DateInput
            id="sub-start"
            value={form.start_date}
            onChange={(v) => update("start_date", v)}
          />
        </div>

        <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-border p-3">
          <Label htmlFor="sub-active">Active</Label>
          <Switch
            id="sub-active"
            checked={form.is_active}
            onCheckedChange={(v) => update("is_active", v)}
          />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
          Save subscription
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CustomerSubscriptions({
  customerId,
  hasRoute,
}: {
  customerId: string;
  hasRoute: boolean;
}) {
  const qc = useQueryClient();
  const subsQ = useQuery({
    queryKey: ["admin", "customers", customerId, "subscriptions"],
    queryFn: () => adminApi.listCustomerSubscriptions(customerId),
  });
  const productsQ = useQuery({
    queryKey: ["admin", "lookups", "products"],
    queryFn: () => adminApi.productLookups(),
  });

  const products = productsQ.data ?? [];
  const subs = subsQ.data ?? [];
  const productById = useMemo(() => {
    const m = new Map<number, ProductLookup>();
    products.forEach((p) => m.set(p.id, p));
    return m;
  }, [products]);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  useBackClose(createOpen, () => setCreateOpen(false));
  useBackClose(editingId !== null, () => setEditingId(null));

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "customers", customerId, "subscriptions"] });
    // Refresh delivery views too — adding/removing a subscription can create
    // or cancel today's stops on the backend.
    qc.invalidateQueries({ queryKey: ["delivery"] });
  };

  const createM = useMutation({
    mutationFn: (body: CreateCustomerSubscriptionRequest) =>
      adminApi.createCustomerSubscription(customerId, body),
    onSuccess: () => {
      toast.success("Subscription added", {
        description: "Today's stop will be created automatically if applicable.",
      });
      setCreateOpen(false);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateM = useMutation({
    mutationFn: ({ id, body }: { id: number; body: CreateCustomerSubscriptionRequest }) =>
      adminApi.updateCustomerSubscription(customerId, id, body),
    onSuccess: () => {
      toast.success("Subscription updated");
      setEditingId(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteM = useMutation({
    mutationFn: (id: number) => adminApi.deleteCustomerSubscription(customerId, id),
    onSuccess: () => {
      toast.success("Subscription removed");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const editing = editingId != null ? subs.find((s) => s.id === editingId) : undefined;

  return (
    <div className="space-y-4 p-4">
      {!hasRoute && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <div className="font-semibold">Assign a route first</div>
          <p className="mt-1 text-muted-foreground">
            Delivery stops are only generated for customers with a route assigned
            <em>and</em> at least one active subscription.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Active subscriptions</h3>
          <p className="text-xs text-muted-foreground">
            Add one or more product subscriptions to start daily deliveries.
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1 h-4 w-4" /> Add subscription
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Add subscription</DialogTitle>
              <DialogDescription>
                Decimal quantities are supported (e.g. 0.5 L of milk).
              </DialogDescription>
            </DialogHeader>
            <SubscriptionForm
              initial={emptyForm()}
              products={products}
              submitting={createM.isPending}
              onCancel={() => setCreateOpen(false)}
              onSubmit={(body) => createM.mutate(body)}
            />
          </DialogContent>
        </Dialog>
      </div>

      {subsQ.isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : subs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center">
          <PackagePlus className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">No active subscriptions</p>
          <p className="mt-1 text-xs text-muted-foreground">
            This customer won&apos;t receive any deliveries until you add at least one
            active subscription.
          </p>
          <Button className="mt-4" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1 h-4 w-4" /> Add first subscription
          </Button>
        </div>
      ) : (
        <>
          {/* Mobile: card list. Each subscription becomes a stacked card
              with the product + status on top, frequency / qty / rate
              on a subtitle line, the start date below, and Edit / Delete
              icon buttons on the right — much more readable than a
              7-column horizontally scrolling table on a phone. */}
          <ul className="md:hidden divide-y divide-border rounded-xl border border-border">
            {subs.map((s) => {
              const product = productById.get(s.product_id);
              const productName = s.product_name || product?.name || `#${s.product_id}`;
              return (
                <li key={`m-${s.id}`} className="p-4 active:bg-muted/40 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold">{productName}</span>
                        {s.is_active ? (
                          <StatusBadge tone="success">Active</StatusBadge>
                        ) : (
                          <StatusBadge tone="danger">Paused</StatusBadge>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                        <span>{s.frequency}</span>
                        <span>· Qty {s.qty}</span>
                        <span>· ₹{s.rate}</span>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        Since {new Date(s.start_date).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit subscription"
                        onClick={() => setEditingId(s.id)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label="Delete subscription">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove subscription?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Future scheduled stops for {productName} will stop being
                              generated. This cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteM.mutate(s.id)}>
                              Remove
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop: original table layout, unchanged. */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Frequency</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-4 py-3">Start date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {subs.map((s) => {
                  const product = productById.get(s.product_id);
                  const productName = s.product_name || product?.name || `#${s.product_id}`;
                  return (
                    <tr key={s.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-semibold">{productName}</td>
                      <td className="px-4 py-3 text-muted-foreground">{s.frequency}</td>
                      <td className="px-4 py-3 text-right">{s.qty}</td>
                      <td className="px-4 py-3 text-right">₹{s.rate}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(s.start_date).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-4 py-3">
                        {s.is_active ? (
                          <StatusBadge tone="success">Active</StatusBadge>
                        ) : (
                          <StatusBadge tone="danger">Paused</StatusBadge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Edit subscription"
                            title="Edit subscription"
                            onClick={() => setEditingId(s.id)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label="Delete subscription" title="Delete subscription">
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Remove subscription?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Future scheduled stops for {productName} will stop being
                                  generated. This cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => deleteM.mutate(s.id)}>
                                  Remove
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Dialog open={editingId != null} onOpenChange={(v) => !v && setEditingId(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit subscription</DialogTitle>
            <DialogDescription>Update product, qty, rate or pause delivery.</DialogDescription>
          </DialogHeader>
          {editing && (
            <SubscriptionForm
              initial={fromDto(editing)}
              products={products}
              submitting={updateM.isPending}
              onCancel={() => setEditingId(null)}
              onSubmit={(body) => updateM.mutate({ id: editing.id, body })}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
