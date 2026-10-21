// @ts-nocheck
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Plus, Trash2, IndianRupee, Minus, Search } from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { adminApi } from "@/lib/api-admin";
import { adminSalesOrdersApi } from "@/lib/api-admin-sales-orders";
import { todayIndiaISO, cn } from "@/lib/utils";
import type { CreateAdHocOrderRequest, CreateSalesOrderLineRequest, CustomerDto } from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

export const Route = createFileRoute("/sales/new")({
  head: () => ({ meta: [{ title: "New ad-hoc order · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin"]}>
      <NewAdHocOrderPage />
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

function matchesCustomerSearch(customer: CustomerDto, search: string) {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return [
    customer.name,
    customer.phone,
    customer.area,
    customer.address,
    customer.route,
    customer.id,
    String(customer.db_id),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(q);
}

function NewAdHocOrderPage() {
  const navigate = useNavigate();
  const today = todayIndiaISO();

  const [customerId, setCustomerId] = useState<string>("");
  const [customerSearch, setCustomerSearch] = useState("");
  const debouncedCustomerSearch = useDebouncedValue(customerSearch.trim(), 600);
  const [customerName, setCustomerName] = useState("");
  const [mobile, setMobile] = useState("");
  const [address, setAddress] = useState("");
  const [routeId, setRouteId] = useState<string>("");
  const [deliveryBoyId, setDeliveryBoyId] = useState<string>("");
  const [orderDate, setOrderDate] = useState(today);
  const [deliveryDate, setDeliveryDate] = useState(today);
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("Credit");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<LineForm[]>([emptyLine()]);

  const productsQ = useQuery({
    queryKey: ["lookups", "products", "admin"],
    queryFn: () => adminApi.productLookups(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const routesQ = useQuery({
    queryKey: ["lookups", "routes"],
    queryFn: () => adminApi.routeLookups(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const boysQ = useQuery({
    queryKey: ["lookups", "delivery-boys"],
    queryFn: () => adminApi.deliveryBoyLookups(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const customersQ = useQuery({
    queryKey: ["admin", "customers", "lookup", routeId || "all"],
    queryFn: () =>
      adminApi.listCustomers({
        route_id: routeId ? Number(routeId) : undefined,
        page: 1,
        page_size: 500,
      }),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const customers = customersQ.data?.items ?? [];
  const products = productsQ.data ?? [];
  const routesList = routesQ.data ?? [];
  const boys = boysQ.data ?? [];

  function handleRouteSelect(value: string) {
    const nextRouteId = value === "none" ? "" : value;
    setRouteId(nextRouteId);
    setCustomerId("");
    setCustomerSearch("");
    setCustomerName("");
    setMobile("");
    setAddress("");
    setDeliveryBoyId("");
  }

  function handleCustomerSelect(value: string) {
    setCustomerSearch("");
    if (value === "none") {
      setCustomerId("");
      setCustomerName("");
      setMobile("");
      setAddress("");
      return;
    }
    setCustomerId(value);
  }

  useEffect(() => {
    if (!routeId || customerId) return;
    const assignedBoy = customers.find((c) => c.assigned_delivery_boy_id)?.assigned_delivery_boy_id;
    if (assignedBoy) setDeliveryBoyId(String(assignedBoy));
  }, [routeId, customerId, customers]);

  const total = useMemo(
    () => lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0),
    [lines]
  );

  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return customers;
    return customers.filter((c) => matchesCustomerSearch(c, customerSearch));
  }, [customers, customerSearch]);

  const shouldSearchServer =
    debouncedCustomerSearch.length >= 2 &&
    customerSearch.trim() === debouncedCustomerSearch &&
    filteredCustomers.length === 0;

  const customerSearchQ = useQuery({
    queryKey: ["admin", "customers", "lookup-search", routeId || "all", debouncedCustomerSearch],
    queryFn: () =>
      adminApi.listCustomers({
        route_id: routeId ? Number(routeId) : undefined,
        search: debouncedCustomerSearch,
        page: 1,
        page_size: 50,
      }),
    enabled: shouldSearchServer,
    staleTime: 60_000,
    retry: false,
  });

  const visibleCustomers = shouldSearchServer
    ? (customerSearchQ.data?.items ?? [])
    : filteredCustomers;

  const selectedCustomer = useMemo(
    () =>
      [...customers, ...(customerSearchQ.data?.items ?? [])].find(
        (c) => String(c.db_id) === customerId || c.id === customerId,
      ),
    [customers, customerSearchQ.data?.items, customerId],
  );

  useEffect(() => {
    if (!customerId || !selectedCustomer) return;
    setCustomerName(selectedCustomer.name ?? "");
    setMobile(selectedCustomer.phone ?? "");
    setAddress(selectedCustomer.address ?? "");
    if (selectedCustomer.route_id) setRouteId(String(selectedCustomer.route_id));
    if (selectedCustomer.assigned_delivery_boy_id) {
      setDeliveryBoyId(String(selectedCustomer.assigned_delivery_boy_id));
    }
  }, [customerId, selectedCustomer]);
  

  const due = Math.max(0, total - (Number(paidAmount) || 0));
  const change = Math.max(0, (Number(paidAmount) || 0) - total);

  function updateLine(key: string, patch: Partial<LineForm>) {
    setLines((arr) => arr.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }
  function addLine() {
    setLines((arr) => [...arr, emptyLine()]);
  }
  function removeLine(key: string) {
    setLines((arr) => (arr.length === 1 ? arr : arr.filter((l) => l.key !== key)));
  }

  const createM = useMutation({
    mutationFn: (body: CreateAdHocOrderRequest) => adminSalesOrdersApi.create(body),
    onSuccess: (o) => {
      toast.success("Ad-hoc order created");
      if (o?.id) {
        navigate({ to: "/sales/$orderId", params: { orderId: String(o.id) } });
      } else {
        navigate({ to: "/sales" });
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function submit() {
    if (!customerName.trim()) {
      toast.error("Customer name is required");
      return;
    }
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
      toast.error("Add at least one product line");
      return;
    }
    const body: CreateAdHocOrderRequest = {
      customer_id: customerId ? Number(customerId) : null,
      customer_name: customerName.trim(),
      mobile: mobile.trim() || null,
      address: address.trim() || null,
      route_id: routeId ? Number(routeId) : null,
      delivery_boy_id: deliveryBoyId ? Number(deliveryBoyId) : null,
      order_date: orderDate,
      delivery_date: deliveryDate,
      paid_amount: Number(paidAmount) || 0,
      payment_mode: paymentMode,
      reference: reference.trim() || null,
      note: note.trim() || null,
      lines: cleanLines,
    };
    createM.mutate(body);
  }


  return (
    <AdminDashboardShell
      roleLabel="Admin Console"
      roleSubtitle="SipTrack"
      title="New Ad-Hoc Order"
      subtitle="One-time bulk order (e.g. wedding, event). Doesn't change subscriptions."
    >
      <div className="flex flex-col bg-muted/20 -mx-4 md:-mx-8 min-h-[calc(100dvh-141px)]">
        <header className="shrink-0 bg-card border-b border-border px-4 py-3 md:px-6 shadow-sm z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-3 w-full">
            
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">Route</Label>
                <Select value={routeId || "none"} onValueChange={handleRouteSelect}>
                  <SelectTrigger className="h-8 flex-1">
                    <SelectValue placeholder="No Route" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Route</SelectItem>
                    {routesList?.map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">
                  Customer Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  className="h-8 flex-1"
                  placeholder="e.g. Sharma Wedding"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  disabled={!!customerId}
                />
              </div>
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">Mobile</Label>
                <Input
                  className="h-8 flex-1"
                  placeholder="Optional"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  disabled={!!customerId}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">Reg. Customer</Label>
                <Select
                  value={customerId || "none"}
                  onValueChange={handleCustomerSelect}
                >
                  <SelectTrigger className="h-8 flex-1">
                    <span className={cn("truncate", customerId ? "text-foreground" : "text-muted-foreground")}>
                      {customerId
                        ? (selectedCustomer?.name ?? "Selected customer")
                        : routeId
                          ? "Select route customer"
                          : "Manual entry"}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <div className="sticky top-0 z-10 border-b border-border bg-popover p-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          value={customerSearch}
                          onChange={(e) => setCustomerSearch(e.target.value)}
                          onKeyDown={(e) => e.stopPropagation()}
                          placeholder="Search customer, area, phone..."
                          className="h-8 pl-8"
                        />
                      </div>
                    </div>
                    <SelectItem value="none">Manual entry</SelectItem>
                    {(customersQ.isLoading || customerSearchQ.isFetching) && (
                      <div className="px-3 py-3 text-sm text-muted-foreground">
                        {customerSearchQ.isFetching ? "Searching customers..." : "Loading customers..."}
                      </div>
                    )}
                    {visibleCustomers.map((c) => (
                      <SelectItem
                        key={c.db_id}
                        value={String(c.db_id)}
                        textValue={[c.name, c.area, c.phone].filter(Boolean).join(" ")}
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate">{c.name ?? "Unnamed customer"}</span>
                          <span className="truncate text-xs text-muted-foreground">
                            {[c.area, c.phone, c.route].filter(Boolean).join(" · ") || "No area"}
                          </span>
                          {c.assigned_delivery_boy_name && (
                            <span className="truncate text-xs text-muted-foreground">
                              Boy: {c.assigned_delivery_boy_name}
                            </span>
                          )}
                        </span>
                      </SelectItem>
                    ))}
                    {!customersQ.isLoading && !customerSearchQ.isFetching && visibleCustomers.length === 0 && (
                      <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                        {routeId ? "No customers found for this route" : "No customers found"}
                      </div>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">Address</Label>
                <Input
                  className="h-8 flex-1"
                  placeholder="Optional"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  disabled={!!customerId}
                />
              </div>
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">Delivery Boy</Label>
                <Select value={deliveryBoyId || "none"} onValueChange={(v) => setDeliveryBoyId(v === "none" ? "" : v)}>
                  <SelectTrigger className="h-8 flex-1">
                    <SelectValue placeholder="No Delivery Boy" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Delivery Boy</SelectItem>
                    {boys?.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">Order Date</Label>
                <DateInput
                  value={orderDate}
                  onChange={setOrderDate}
                  className="h-8 flex-1"
                />
              </div>
              <div className="flex items-center gap-3">
                <Label className="w-[100px] md:w-[120px] text-right text-[11px] md:text-xs font-medium text-muted-foreground shrink-0">Delivery Date</Label>
                <DateInput
                  value={deliveryDate}
                  onChange={setDeliveryDate}
                  className="h-8 flex-1"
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
                      <AlertDialogTitle>Cancel Order?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to cancel this order? All entered data will be lost.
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
                  disabled={createM.isPending || lines.length === 0}
                >
                  {createM.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <IndianRupee className="mr-2 h-4 w-4" />
                  )}
                  Place Order
                </Button>
              </div>
            </div>
          </aside>
        </div>

      </div>
    </AdminDashboardShell>
  );
}
