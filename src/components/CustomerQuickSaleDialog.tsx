import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShoppingCart, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api-admin";
import { ApiClientError } from "@/lib/api";
import { adminSalesOrdersApi } from "@/lib/api-admin-sales-orders";
import type { CustomerDto } from "@/lib/api-types";
import { todayIndiaISO } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function CustomerQuickSaleDialog({ customer, onClose }: { customer: CustomerDto; onClose: () => void }) {
  const qc = useQueryClient();
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("1");
  const [rate, setRate] = useState("");
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const lastSaleQ = useQuery({
    queryKey: ["admin", "customers", customer.id, "last-sale"],
    queryFn: async () => {
      try {
        return await adminApi.customerLastSale(customer.id!);
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 404) return null;
        throw error;
      }
    },
    enabled: !!customer.id,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const lastSale = lastSaleQ.data;
  const lastSaleDate = lastSale?.order.order_date ? new Date(lastSale.order.order_date) : null;
  const productsQ = useQuery({
    queryKey: ["lookups", "products", "admin"],
    queryFn: () => adminApi.productLookups(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const product = productsQ.data?.find((p) => String(p.id) === productId);
  const quantity = Number(qty);
  const unitRate = Number(rate);
  const valid = !!product && qty.trim() !== "" && rate.trim() !== "" &&
    Number.isFinite(quantity) && quantity > 0 && Number.isFinite(unitRate) && unitRate >= 0 &&
    Number.isFinite(quantity * unitRate);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || !valid || !product) return;
    if (!customer.name?.trim() || !customer.db_id) {
      toast.error("Customer details are incomplete. Please update the customer first.");
      return;
    }
    busy.current = true;
    setSaving(true);
    try {
      const today = todayIndiaISO();
      await adminSalesOrdersApi.create({
        customer_id: customer.db_id,
        customer_name: customer.name.trim(),
        mobile: customer.phone,
        address: customer.address,
        route_id: customer.route_id,
        delivery_boy_id: customer.assigned_delivery_boy_id ?? null,
        order_date: today,
        delivery_date: today,
        paid_amount: 0,
        payment_mode: "Credit",
        lines: [{ product_id: product.id, qty: quantity, rate: unitRate }],
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create sale");
      busy.current = false;
      setSaving(false);
      return;
    }
    toast.success("Sales order created successfully.");
    void qc.invalidateQueries({ queryKey: ["admin", "sales", "orders"] });
    void qc.invalidateQueries({ queryKey: ["admin", "customers"] });
    void qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy.current) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Create sale</DialogTitle>
            <DialogDescription className="break-words">{customer.name} {customer.id ? `(${customer.id})` : ""}</DialogDescription>
          </DialogHeader>
          <section className="mt-4 border-y border-border py-3" aria-label="Last sale" aria-live="polite">
            <h3 className="text-sm font-semibold">Last sale</h3>
            {!customer.id ? (
              <p className="mt-2 text-xs text-muted-foreground">Last sale unavailable: customer ID is missing.</p>
            ) : lastSaleQ.isLoading ? (
              <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Loading last sale...</p>
            ) : lastSaleQ.isError ? (
              <div role="alert" className="mt-2 text-xs text-destructive">
                {lastSaleQ.error.message}
                <Button type="button" variant="ghost" size="sm" disabled={lastSaleQ.isFetching} onClick={() => lastSaleQ.refetch()}>Retry</Button>
              </div>
            ) : !lastSale?.order ? (
              <p className="mt-2 text-xs text-muted-foreground">No previous sale found.</p>
            ) : (
              <>
                <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                  <span className="break-all font-medium text-foreground">{lastSale.order.code || `#${lastSale.order.id}`}</span>
                  <span>{lastSaleDate && !Number.isNaN(lastSaleDate.getTime()) ? lastSaleDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-"}</span>
                </div>
                <div className="mt-2 max-h-40 overflow-auto">
                  <table className="w-full table-fixed text-xs">
                    <thead className="text-muted-foreground"><tr>
                      <th className="w-1/2 py-1 text-left font-medium">Product</th>
                      <th className="w-1/6 py-1 text-right font-medium">Qty</th>
                      <th className="w-1/3 py-1 text-right font-medium">Rate (Rs.)</th>
                    </tr></thead>
                    <tbody>{(lastSale.lines ?? []).map((line, index) => (
                      <tr key={`${line.product_id}-${index}`} className="border-t border-border/60">
                        <td className="break-words py-2 pr-2">{line.product || `Product #${line.product_id}`}</td>
                        <td className="break-all py-2 text-right align-top">{line.qty}</td>
                        <td className="break-all py-2 pl-2 text-right align-top">{Number(line.rate).toLocaleString("en-IN")}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                  {!lastSale.lines?.length && <p className="py-2 text-muted-foreground">No product details available.</p>}
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">{[lastSale.order.status, lastSale.order.payment_status].filter(Boolean).join(" / ")}</span>
                  <strong className="break-all">Total: Rs. {Number(lastSale.order.total_amount).toLocaleString("en-IN")}</strong>
                </div>
              </>
            )}
          </section>
          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="quick-sale-product">Product</Label>
              <Select value={productId} disabled={saving || productsQ.isLoading || productsQ.isError} onValueChange={(value) => {
                setProductId(value);
                setRate(String(productsQ.data?.find((p) => String(p.id) === value)?.price ?? 0));
              }}>
                <SelectTrigger id="quick-sale-product"><SelectValue placeholder={productsQ.isLoading ? "Loading products..." : "Select product"} /></SelectTrigger>
                <SelectContent>{productsQ.data?.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
              {productsQ.isError && <div role="alert" className="text-sm text-destructive">{productsQ.error.message} <Button type="button" variant="ghost" size="sm" onClick={() => productsQ.refetch()}>Retry</Button></div>}
              {productsQ.isSuccess && !productsQ.data.length && <p className="text-sm text-muted-foreground">No products available.</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="quick-sale-qty">Qty</Label>
                <div className="flex h-9 w-full max-w-[120px] items-center overflow-hidden rounded-md border border-input bg-background shadow-sm">
                  <button type="button" aria-label="Decrease quantity" title="Decrease quantity" disabled={saving}
                    className="shrink-0 bg-muted/50 px-2.5 py-2 text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
                    onClick={() => setQty(String(Math.max(0, (parseFloat(qty) || 0) - 1)))}>
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input id="quick-sale-qty" type="number" required min="0.01" step="any" value={qty} onChange={(e) => setQty(e.target.value)} disabled={saving}
                    className="h-full w-full min-w-0 border-x border-input bg-transparent text-center text-sm font-medium focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield]" />
                  <button type="button" aria-label="Increase quantity" title="Increase quantity" disabled={saving}
                    className="shrink-0 bg-muted/50 px-2.5 py-2 text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
                    onClick={() => setQty(String((parseFloat(qty) || 0) + 1))}>
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="quick-sale-rate">Rate (Rs.)</Label>
                <Input id="quick-sale-rate" type="number" required min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} disabled={saving}
                  className="h-9 w-full shadow-none focus-visible:ring-primary/20 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield]" />
              </div>
            </div>
            <div className="flex justify-between gap-3 border-t border-border pt-4 text-sm"><span>Total (unpaid)</span><strong className="break-all">Rs. {(valid ? quantity * unitRate : 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong></div>
          </div>
          <DialogFooter className="mt-5">
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving || !valid}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShoppingCart className="mr-2 h-4 w-4" />}Create sale</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
