// @ts-nocheck
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Plus, Trash2, IndianRupee, Minus } from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
import { deliveryNav } from "@/lib/nav";
import { useAuth } from "@/lib/auth";
import { adminApi } from "@/lib/api-admin";
import { deliveryApi } from "@/lib/api-delivery";
import { adminWalkInApi } from "@/lib/api-admin-walk-in";
import { QtyInput } from "@/components/QtyInput";
import { deliveryBoyWalkInApi } from "@/lib/api-deliveryboy-walk-in";
import type {
  CreateSalesOrderLineRequest,
  CreateWalkInSaleRequest,
} from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/sales/walk-in")({
  head: () => ({ meta: [{ title: "Walk-in sale · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin", "DeliveryBoy"]}>
      <WalkInPage />
    </RoleGuard>
  ),
});

function fmtMoney(n: number) {
  return `₹${Number(n ?? 0).toLocaleString("en-IN")}`;
}

type LineForm = {
  key: string;
  product_id: string;
  qty: string;
  rate: string;
};

function emptyLine(): LineForm {
  return {
    key: Math.random().toString(36).slice(2),
    product_id: "",
    qty: "1",
    rate: "0",
  };
}

function WalkInPage() {
  const navigate = useNavigate();
  const { role, user } = useAuth();
  const isDelivery = role === "DeliveryBoy";

  const productsQ = useQuery({
    queryKey: ["lookups", "products", isDelivery ? "delivery" : "admin"],
    queryFn: () =>
      isDelivery ? deliveryApi.productLookups() : adminApi.productLookups(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const products = productsQ.data ?? [];

  const [customerName, setCustomerName] = useState("");
  const [mobile, setMobile] = useState("");
  const [paymentMode, setPaymentMode] = useState("Credit");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [lines, setLines] = useState<LineForm[]>([emptyLine()]);

  const total = useMemo(
    () =>
      lines.reduce(
        (sum, l) => sum + (Number(l.qty) || 0) * (Number(l.rate) || 0),
        0,
      ),
    [lines],
  );


  const due = Math.max(0, total - (Number(paidAmount) || 0));
  const change = Math.max(0, (Number(paidAmount) || 0) - total);

  function updateLine(key: string, patch: Partial<LineForm>) {
    setLines((arr) =>
      arr.map((l) => (l.key === key ? { ...l, ...patch } : l)),
    );
  }
  function addLine() {
    setLines((arr) => [...arr, emptyLine()]);
  }
  function removeLine(key: string) {
    setLines((arr) =>
      arr.length === 1 ? arr : arr.filter((l) => l.key !== key),
    );
  }

  const sellM = useMutation({
    mutationFn: (body: CreateWalkInSaleRequest) =>
      isDelivery
        ? deliveryBoyWalkInApi.create(body)
        : adminWalkInApi.create(body),
    onSuccess: (o) => {
      toast.success("Walk-in sale recorded");
      if (o?.id) {
        navigate({ to: "/sales/$orderId", params: { orderId: String(o.id) } });
      } else {
        navigate({ to: "/sales" });
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function submit() {
    const cleanLines: CreateSalesOrderLineRequest[] = [];
    for (const l of lines) {
      const pid = Number(l.product_id);
      const q = Number(l.qty);
      const r = Number(l.rate);
      if (!Number.isFinite(pid) || pid <= 0) continue;
      if (!Number.isFinite(q) || q <= 0) {
        toast.error("Each line needs a quantity greater than zero");
        return;
      }
      if (!Number.isFinite(r) || r < 0) {
        toast.error("Each line needs a valid rate");
        return;
      }
      cleanLines.push({ product_id: pid, qty: q, rate: r });
    }
    if (cleanLines.length === 0) {
      toast.error("Add at least one product");
      return;
    }
    const body: CreateWalkInSaleRequest = {
      customer_name: customerName.trim() || null,
      mobile: mobile.trim() || null,
      paid_amount: Number(paidAmount) || 0,
      payment_mode: paymentMode,
      reference: reference.trim() || null,
      note: note.trim() || null,
      lines: cleanLines,
    };
    sellM.mutate(body);
  }


  return (
    <AdminDashboardShell
      roleLabel={isDelivery ? "Field Operations" : (user?.tenant_name ?? "SipTrack")}
      roleSubtitle={isDelivery ? "Delivery Console" : "Admin Console"}
      items={isDelivery ? deliveryNav : undefined}
      title="New Walk-in Sale"
      subtitle="Quick over-the-counter sale. Customer name is optional."
    >
      <div className="flex flex-col bg-muted/20 -mx-4 md:-mx-8 min-h-[calc(100dvh-141px)]">
        
        {/* FIXED HEADER */}
        <header className="shrink-0 bg-card border-b border-border px-4 py-3 md:px-6 shadow-sm z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 w-full">
            
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">Customer Name</Label>
                <Input
                  className="h-8 flex-1"
                  placeholder="Optional (e.g. John Doe)"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">Mobile</Label>
                <Input
                  className="h-8 flex-1"
                  placeholder="Optional"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                />
              </div>
            </div>

          </div>
        </header>

        <div className="flex flex-1 overflow-hidden flex-col xl:flex-row">
          <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-muted/10">
          <div className="w-full bg-card border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted border-b border-border">
                  <TableRow className="hover:bg-muted">
                    <TableHead className="w-[50px] min-w-[50px] text-center px-4 border-x border-border">#</TableHead>
                    <TableHead className="min-w-[250px] px-4 border-r border-border">Product</TableHead>
                    <TableHead className="w-[140px] min-w-[140px] px-4 border-r border-border">Qty</TableHead>
                    <TableHead className="w-[150px] min-w-[150px] px-4 border-r border-border">Rate (₹)</TableHead>
                    <TableHead className="w-[120px] min-w-[120px] text-right px-4 border-r border-border">Amount</TableHead>
                    <TableHead className="w-[60px] min-w-[60px] px-4 border-r border-border"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((l, index) => {
                    const amount = (parseFloat(l.qty) || 0) * (parseFloat(l.rate) || 0);
                    return (
                      <TableRow key={l.key} className="hover:bg-transparent">
                        <TableCell className="text-center font-medium text-muted-foreground px-4 py-2 border-x border-border">
                          {index + 1}
                        </TableCell>
                        <TableCell className="px-4 py-2 border-r border-border">
                          <Select
                            value={l.product_id}
                            onValueChange={(v) => {
                              const p = products.find((x) => String(x.id) === v);
                              updateLine(l.key, {
                                product_id: v,
                                rate: String(p?.price || 0),
                              });
                              
                              if (lines[lines.length - 1].key === l.key) addLine();
                            }}
                          >
                            <SelectTrigger className="w-full h-9 border-input shadow-none focus:ring-primary/20">
                              <SelectValue placeholder="Select product..." />
                            </SelectTrigger>
                            <SelectContent>
                              {products.map((p) => (
                                <SelectItem key={p.id} value={String(p.id)}>
                                  {p.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="px-4 py-2 border-r border-border">
                          <div className="flex items-center w-full max-w-[120px] border border-input rounded-md overflow-hidden h-9 shadow-sm bg-background">
                            <button
                              type="button"
                              className="px-2.5 py-2 bg-muted/50 hover:bg-muted text-muted-foreground transition-colors"
                              onClick={() => {
                                const q = Math.max(0, (parseFloat(l.qty) || 0) - 1);
                                updateLine(l.key, { qty: String(q) });
                              }}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              className="w-full min-w-0 h-full text-center border-x border-input bg-transparent text-sm font-medium focus:outline-none focus:ring-1 focus:ring-primary [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield]"
                              value={l.qty}
                              onChange={(e) => updateLine(l.key, { qty: e.target.value })}
                            />
                            <button
                              type="button"
                              className="px-2.5 py-2 bg-muted/50 hover:bg-muted text-muted-foreground transition-colors"
                              onClick={() => {
                                const q = (parseFloat(l.qty) || 0) + 1;
                                updateLine(l.key, { qty: String(q) });
                              }}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-2 border-r border-border">
                          <Input
                            type="number"
                            className="w-full h-9 shadow-none focus-visible:ring-primary/20 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield]"
                            value={l.rate}
                            onChange={(e) => updateLine(l.key, { rate: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                if (lines[lines.length - 1].key === l.key) addLine();
                              }
                            }}
                          />
                        </TableCell>
                        <TableCell className="text-right font-medium px-4 py-2 border-r border-border">
                          {fmtMoney(amount)}
                        </TableCell>
                        <TableCell className="px-4 py-2 text-center border-r border-border">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeLine(l.key)}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive h-8 w-8"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            
            <div className="p-3 bg-muted/10 border-t border-border">
              <Button onClick={addLine} size="sm" variant="outline" className="border-dashed bg-background shadow-sm hover:bg-muted">
                <Plus className="mr-2 h-4 w-4" /> Add Line
              </Button>
            </div>
          </div>
          </main>

          <aside className="w-full xl:w-[350px] 2xl:w-[400px] shrink-0 bg-card border-t xl:border-t-0 xl:border-l border-border p-4 md:p-6 flex flex-col gap-6 overflow-y-auto shadow-[0_-5px_15px_-10px_rgba(0,0,0,0.05)] xl:shadow-[-5px_0_15px_-10px_rgba(0,0,0,0.05)] z-10">
            <div className="grid grid-cols-2 xl:grid-cols-1 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label className="text-[11px] md:text-xs font-medium text-muted-foreground">Payment Mode</Label>
                <Select value={paymentMode} onValueChange={setPaymentMode}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="UPI">UPI</SelectItem>
                    <SelectItem value="Card">Card</SelectItem>
                    <SelectItem value="Credit">Credit (Unpaid)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-[11px] md:text-xs font-medium text-muted-foreground">Reference</Label>
                <Input
                  className="h-9"
                  placeholder="e.g. UTR / Ref"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-[11px] md:text-xs font-medium text-muted-foreground">Paid Amount (₹)</Label>
                <Input
                  type="number"
                  className="h-9 bg-primary/5 border-primary/20 font-medium"
                  placeholder="0.00"
                  value={paidAmount}
                  onChange={(e) => {
                    setPaidAmount(e.target.value);
                  }}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-[11px] md:text-xs font-medium text-muted-foreground">Note</Label>
                <Input
                  className="h-9"
                  placeholder="Optional remarks"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            <div className="flex-1 hidden xl:block"></div>

            <div className="flex flex-col gap-4 mt-auto">
              <div className="flex flex-col gap-2 bg-muted/30 p-4 rounded-xl border border-border">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground font-medium">Subtotal</span>
                  <span className="font-semibold">{fmtMoney(total)}</span>
                </div>
                <div className="flex justify-between items-center text-lg">
                  <span className="font-bold text-foreground">Due</span>
                  <span className={cn("font-bold", due > 0 ? "text-destructive" : "text-emerald-600")}>
                    {fmtMoney(due)}
                  </span>
                </div>
                {change > 0 && (
                  <div className="flex justify-between items-center text-sm text-emerald-600 font-medium mt-1 pt-2 border-t border-emerald-600/20">
                    <span>Change</span>
                    <span className="font-bold">{fmtMoney(change)}</span>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" className="flex-1 h-11">
                      Cancel
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel Sale?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to cancel this sale? All entered data will be lost.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>No, Keep Editing</AlertDialogCancel>
                      <AlertDialogAction onClick={() => window.history.back()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        Yes, Cancel
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <Button
                  className="flex-[2] h-11"
                  onClick={submit}
                  disabled={sellM.isPending || lines.length === 0}
                >
                  {sellM.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <IndianRupee className="mr-2 h-4 w-4" />
                  )}
                  Complete Sale
                </Button>
              </div>
            </div>
          </aside>
        </div>

      </div>
    </AdminDashboardShell>
  );
}
