// @ts-nocheck
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { deliveryNav } from "@/lib/nav";
import { useAuth } from "@/lib/auth";
import { adminApi } from "@/lib/api-admin";
import { adminSalesOrdersApi } from "@/lib/api-admin-sales-orders";
import { deliveryBoyOrdersApi } from "@/lib/api-deliveryboy-orders";
import {
  buildSalesOrderPdf,
  buildSalesOrderWhatsapp,
} from "@/lib/sales-order-pdf";
import type {
  AddSalesOrderPaymentRequest,
  DeliverSalesOrderRequest,
} from "@/lib/api-types";
import { RoleGuard } from "@/components/RoleGuard";
import { TrialExpiredBanner } from "@/components/TrialExpiredBanner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/sales/$orderId")({
  head: () => ({ meta: [{ title: "Sales order · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin", "DeliveryBoy"]}>
      <SalesOrderDetailPage />
    </RoleGuard>
  ),
});

function fmtMoney(n: number | null | undefined) {
  return `₹${Number(n ?? 0).toLocaleString("en-IN")}`;
}

function fmtDate(s: string | null | undefined) {
  if (!s) return "—";
  return new Date(s).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusTone(s: string): "warning" | "success" | "danger" | "muted" {
  const v = (s || "").toLowerCase();
  if (v === "delivered" || v === "completed") return "success";
  if (v === "cancelled" || v === "canceled") return "danger";
  if (v === "pending") return "warning";
  return "muted";
}

function paymentStatusTone(
  s: string | null | undefined,
): "warning" | "success" | "danger" | "muted" {
  switch ((s || "").toLowerCase()) {
    case "paid":
      return "success";
    case "partial":
      return "warning";
    case "unpaid":
      return "danger";
    default:
      return "muted";
  }
}

function stageLabel(stage: string | null | undefined) {
  switch (stage) {
    case "Advance":
      return "Advance";
    case "Delivery":
      return "At delivery";
    case "PostDelivery":
      return "Post-delivery";
    default:
      return stage ?? "—";
  }
}

function todayISO() {
  return new Date().toISOString().slice(0, 16);
}

function SalesOrderDetailPage() {
  const { orderId } = Route.useParams();
  const idNum = Number(orderId);
  const { role, user } = useAuth();
  const isDelivery = role === "DeliveryBoy";
  const canHardDelete = role === "Admin";
  const navigate = useNavigate();
  const qc = useQueryClient();

  const orderQKey = [isDelivery ? "deliveryboy" : "admin", "sales", "order", idNum];
  const paymentsQKey = [isDelivery ? "deliveryboy" : "admin", "sales", "order", idNum, "payments"];

  const q = useQuery({
    queryKey: orderQKey,
    queryFn: () =>
      isDelivery
        ? deliveryBoyOrdersApi.get(idNum)
        : adminSalesOrdersApi.get(idNum),
    enabled: Number.isFinite(idNum) && idNum > 0,
  });

  const paymentsQ = useQuery({
    queryKey: paymentsQKey,
    queryFn: () =>
      isDelivery
        ? deliveryBoyOrdersApi.listPayments(idNum)
        : adminSalesOrdersApi.listPayments(idNum),
    enabled: Number.isFinite(idNum) && idNum > 0,
  });

  const profileQ = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => adminApi.profile(),
    enabled: !isDelivery,
    staleTime: 5 * 60_000,
  });

  const order = q.data?.order;
  const lines = q.data?.lines ?? [];
  const payments = Array.isArray(paymentsQ.data) ? paymentsQ.data : [];

  const outstanding =
    order != null
      ? order.outstanding != null
        ? Number(order.outstanding)
        : Math.max(0, Number(order.total_amount ?? 0) - Number(order.paid_amount ?? 0))
      : 0;

  const isCancelled =
    order?.status &&
    ["cancelled", "canceled"].includes(order.status.toLowerCase());
  const isPaid = (order?.payment_status ?? "").toLowerCase() === "paid";

  const isOpen =
    order?.status &&
    !["delivered", "completed", "cancelled", "canceled"].includes(
      order.status.toLowerCase(),
    );

  const canAddPayment =
    order && !isDelivery && !isCancelled && !isPaid && outstanding > 0;

  // --- Deliver dialog ---
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [collected, setCollected] = useState<string>("");
  const [payMode, setPayMode] = useState("Cash");
  const [reference, setReference] = useState("");
  const [deliverNote, setDeliverNote] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  function openDeliverDialog() {
    setCollected(String(outstanding));
    setPayMode(order?.payment_mode || "Cash");
    setReference("");
    setDeliverNote("");
    setDeliverOpen(true);
  }

  const deliverM = useMutation({
    mutationFn: (body: DeliverSalesOrderRequest) =>
      isDelivery
        ? deliveryBoyOrdersApi.deliver(idNum, body)
        : adminSalesOrdersApi.deliver(idNum, body),
    onSuccess: () => {
      toast.success("Order marked delivered");
      setDeliverOpen(false);
      qc.invalidateQueries({ queryKey: ["admin", "sales"] });
      qc.invalidateQueries({ queryKey: ["deliveryboy", "sales"] });
      q.refetch();
      paymentsQ.refetch();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function confirmDeliver() {
    if (isDelivery) {
      deliverM.mutate({
        note: deliverNote.trim() || null,
      });
      return;
    }
    deliverM.mutate({
      collected_amount: Number(collected) || 0,
      payment_mode: payMode,
      reference: reference.trim() || null,
      note: deliverNote.trim() || null,
    });
  }

  const deleteM = useMutation({
    mutationFn: () => adminSalesOrdersApi.delete(idNum),
    onSuccess: async () => {
      toast.success("Sales order deleted successfully.");
      setDeleteOpen(false);
      await qc.invalidateQueries({ queryKey: ["admin", "sales"] });
      await qc.invalidateQueries({ queryKey: ["admin", "sales", "orders"] });
      navigate({ to: "/sales" });
    },
    onError: (e: Error & { status?: number }) => {
      if (e.status === 404) {
        toast.error("Sales order not found.");
        return;
      }
      toast.error(e.message);
    },
  });

  function confirmDelete() {
    if (deleteM.isPending) return;
    deleteM.mutate();
  }

  // --- Add Payment dialog ---
  const [addPayOpen, setAddPayOpen] = useState(false);
  const [addAmt, setAddAmt] = useState("");
  const [addMode, setAddMode] = useState("Cash");
  const [addRef, setAddRef] = useState("");
  const [addNote, setAddNote] = useState("");
  const [addDate, setAddDate] = useState(todayISO);

  function openAddPayDialog() {
    if (isDelivery) return;
    setAddAmt(outstanding > 0 ? String(outstanding) : "");
    setAddMode("Cash");
    setAddRef("");
    setAddNote("");
    setAddDate(todayISO());
    setAddPayOpen(true);
  }

  const addPayM = useMutation({
    mutationFn: (body: AddSalesOrderPaymentRequest) =>
      adminSalesOrdersApi.addPayment(idNum, body),
    onSuccess: () => {
      toast.success("Payment recorded");
      for (const key of [["admin", "payments"], ["admin", "dashboard"], ["admin", "invoices"], ["admin", "reports"], ["admin", "customers"]]) {
        qc.invalidateQueries({ queryKey: key });
      }
      setAddPayOpen(false);
      // Refresh order (to get updated paid_amount / payment_status) + payment history
      q.refetch();
      paymentsQ.refetch();
      // Invalidate list so the row updates if visible
      qc.invalidateQueries({ queryKey: ["admin", "sales", "orders"] });
      qc.invalidateQueries({ queryKey: ["deliveryboy", "sales", "orders"] });
      // If registered customer, invalidate customer detail / ledger
      if (order?.customer_id) {
        qc.invalidateQueries({ queryKey: ["admin", "customer", order.customer_id] });
        qc.invalidateQueries({ queryKey: ["admin", "customers"] });
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function submitPayment() {
    if (isDelivery) {
      toast.error("Only admin can record payments for this order");
      return;
    }
    const amt = Number(addAmt);
    if (!amt || amt <= 0) {
      toast.error("Amount must be greater than zero");
      return;
    }
    if (outstanding > 0 && amt > outstanding) {
      toast.error(`Amount cannot exceed outstanding (${fmtMoney(outstanding)})`);
      return;
    }
    addPayM.mutate({
      amount: amt,
      mode: addMode,
      reference: addRef.trim() || null,
      note: addNote.trim() || null,
      date: addDate || null,
    });
  }

  // --- Receipt actions ---
  async function downloadReceipt() {
    if (!q.data) return;
    const code = q.data.order.code || `order-${q.data.order.id}`;
    (await buildSalesOrderPdf(q.data, {
      companyName: user?.tenant_name ?? "SipTrack",
      upiId: profileQ.data?.upi_id ?? null,
    })).save(`${code}.pdf`);
  }
  async function printReceipt() {
    if (!q.data) return;
    const url = (await buildSalesOrderPdf(q.data, {
      companyName: user?.tenant_name ?? "SipTrack",
      upiId: profileQ.data?.upi_id ?? null,
    })).output("bloburl");
    const w = window.open(url as unknown as string, "_blank");
    if (!w) toast.error("Allow pop-ups to print the receipt");
  }
  function shareWhatsapp() {
    if (!q.data) return;
    const { url } = buildSalesOrderWhatsapp(q.data, {
      companyName: user?.tenant_name ?? "SipTrack",
      upiId: profileQ.data?.upi_id ?? null,
    });
    window.open(url, "_blank");
  }
  return (
    <AdminDashboardShell
      roleLabel={isDelivery ? "Field Operations" : (user?.tenant_name ?? "SipTrack")}
      roleSubtitle={isDelivery ? "Delivery Console" : "Admin Console"}
      items={isDelivery ? deliveryNav : undefined}
      title={order ? order.code || `Order #${order.id}` : "Sales order"}
      subtitle={
        order
          ? `${order.order_type === "WalkIn" ? "Walk-in" : "Ad-hoc"} order`
          : "Loading…"
      }
    >
      <TrialExpiredBanner />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/sales">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to sales
          </Link>
        </Button>
        {order && (
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={statusTone(order.status)}>
              {order.status || "—"}
            </StatusBadge>
            {order.payment_status && (
              <StatusBadge tone={paymentStatusTone(order.payment_status)}>
                {order.payment_status}
              </StatusBadge>
            )}
            <Button size="sm" variant="ghost" onClick={printReceipt}>
              <Printer className="mr-1 h-4 w-4" /> Print
            </Button>
            <Button size="sm" variant="ghost" onClick={downloadReceipt}>
              <Download className="mr-1 h-4 w-4" /> PDF
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={shareWhatsapp}
              title={
                order.mobile
                  ? `Share with ${order.mobile}`
                  : "Share — pick a contact in WhatsApp"
              }
            >
              <MessageCircle className="mr-1 h-4 w-4" /> WhatsApp
            </Button>
            {canAddPayment && (
              <Button size="sm" variant="outline" onClick={openAddPayDialog}>
                <Plus className="mr-1 h-4 w-4" /> Add payment
              </Button>
            )}
            {isOpen && (
              <>
                <Button size="sm" onClick={openDeliverDialog}>
                  <CheckCircle2 className="mr-1 h-4 w-4" /> Mark delivered
                </Button>
              </>
            )}
            {canHardDelete && (
              <Button
                size="sm"
                variant="outline"
                className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
                disabled={deleteM.isPending}
              >
                {deleteM.isPending ? (
                  <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="mr-1 h-4 w-4" />
                )}
                Delete
              </Button>
            )}
          </div>
        )}
      </div>

      {q.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : !order ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Order not found.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Payment summary cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
              <div className="text-xs text-muted-foreground">Total</div>
              <div className="mt-1 text-xl font-bold">
                {fmtMoney(order.total_amount)}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
              <div className="text-xs text-muted-foreground">Paid</div>
              <div className="mt-1 text-xl font-bold text-success">
                {fmtMoney(order.paid_amount)}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
              <div className="text-xs text-muted-foreground">Outstanding</div>
              <div
                className={`mt-1 text-xl font-bold ${outstanding > 0 ? "text-warning" : "text-success"}`}
              >
                {fmtMoney(outstanding)}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
              <div className="text-xs text-muted-foreground">Payment status</div>
              <div className="mt-2">
                <StatusBadge tone={paymentStatusTone(order.payment_status)}>
                  {order.payment_status || "—"}
                </StatusBadge>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              {/* Line items */}
              <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
                <h3 className="text-base font-semibold">Lines</h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="py-2">Product</th>
                        <th className="text-right">Qty</th>
                        <th className="text-right">Rate</th>
                        <th className="text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {lines.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-4 text-center text-muted-foreground"
                          >
                            No line items returned.
                          </td>
                        </tr>
                      ) : (
                        lines.map((l, i) => (
                          <tr key={i}>
                            <td className="py-2">
                              {l.product ?? `Product #${l.product_id}`}
                            </td>
                            <td className="text-right">{l.qty}</td>
                            <td className="text-right">{fmtMoney(l.rate)}</td>
                            <td className="text-right font-semibold">
                              {fmtMoney(
                                l.amount ??
                                  Number(l.qty ?? 0) * Number(l.rate ?? 0),
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Payment history */}
              <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                    <h3 className="text-base font-semibold">Payment history</h3>
                  </div>
                  {canAddPayment && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={openAddPayDialog}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" /> Add payment
                    </Button>
                  )}
                </div>

                {paymentsQ.isLoading ? (
                  <div className="mt-3 space-y-2">
                    <Skeleton className="h-10 w-full rounded-lg" />
                    <Skeleton className="h-10 w-full rounded-lg" />
                  </div>
                ) : payments.length === 0 ? (
                  <div className="mt-3 rounded-xl bg-muted/40 py-6 text-center text-sm text-muted-foreground">
                    No payment entries yet.
                    {canAddPayment && (
                      <div className="mt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={openAddPayDialog}
                        >
                          Record first payment
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-3">Date</th>
                          <th className="py-2 pr-3 text-right">Amount</th>
                          <th className="py-2 pr-3">Mode</th>
                          <th className="py-2 pr-3">Stage</th>
                          <th className="py-2 pr-3">Reference</th>
                          <th className="py-2">Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {payments.map((p) => (
                          <tr key={`${p.source_type ?? "SalesOrderPayment"}:${p.id}`}>
                            <td className="py-2 pr-3 text-xs text-muted-foreground whitespace-nowrap">
                              {fmtDate(p.date)}
                            </td>
                            <td className="py-2 pr-3 text-right font-semibold">
                              {fmtMoney(p.amount)}
                            </td>
                            <td className="py-2 pr-3 text-xs">
                              {p.mode ?? "—"}
                            </td>
                            <td className="py-2 pr-3">
                              <span className="inline-flex rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                {p.source_type === "Payment" && p.payment_stage === "CustomerPayment" ? "Customer Payment Allocation" : stageLabel(p.payment_stage)}
                              </span>
                            </td>
                            <td className="py-2 pr-3 text-xs text-muted-foreground">
                              {p.reference ?? "—"}
                            </td>
                            <td className="py-2 text-xs text-muted-foreground">
                              {p.note ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {(order.note || order.reference) && (
                <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
                  <h3 className="text-base font-semibold">Notes</h3>
                  <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                    {order.reference && (
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Reference
                        </dt>
                        <dd>{order.reference}</dd>
                      </div>
                    )}
                    {order.note && (
                      <div>
                        <dt className="text-xs text-muted-foreground">Note</dt>
                        <dd>{order.note}</dd>
                      </div>
                    )}
                  </dl>
                </section>
              )}
            </div>

            <aside className="space-y-6">
              <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
                <h3 className="text-base font-semibold">Customer</h3>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="font-semibold">
                    {order.customer_name ?? "—"}
                  </div>
                  {order.mobile && (
                    <a
                      href={`tel:${order.mobile}`}
                      className="flex items-center gap-1 text-primary hover:underline"
                    >
                      <Phone className="h-3.5 w-3.5" /> {order.mobile}
                    </a>
                  )}
                  {order.address && (
                    <div className="text-muted-foreground">{order.address}</div>
                  )}
                  {order.customer_id && (
                    <div className="pt-1">
                      <Link
                        to="/admin/customers/$customerId"
                        params={{ customerId: String(order.customer_id) }}
                        className="text-xs text-primary hover:underline"
                      >
                        View customer →
                      </Link>
                    </div>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
                <h3 className="text-base font-semibold">Schedule</h3>
                <dl className="mt-3 space-y-2 text-sm">
                  {order.order_date && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Ordered</dt>
                      <dd>
                        {new Date(order.order_date).toLocaleDateString("en-IN")}
                      </dd>
                    </div>
                  )}
                  {order.delivery_date && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Delivery</dt>
                      <dd>
                        {new Date(order.delivery_date).toLocaleDateString(
                          "en-IN",
                        )}
                      </dd>
                    </div>
                  )}
                  {order.route && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Route</dt>
                      <dd>{order.route}</dd>
                    </div>
                  )}
                  {order.delivery_boy && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Delivery boy</dt>
                      <dd>{order.delivery_boy}</dd>
                    </div>
                  )}
                </dl>
              </section>

              {order.payment_mode && (
                <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
                  <h3 className="text-base font-semibold">Payment mode</h3>
                  <div className="mt-2 text-sm">{order.payment_mode}</div>
                </section>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* Mark delivered dialog */}
      <Dialog open={deliverOpen} onOpenChange={setDeliverOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark order delivered</DialogTitle>
            <DialogDescription>
              {isDelivery
                ? "Mark this order as delivered. Payment will be recorded by admin."
                : "Confirm collected amount and payment mode for this order."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            {!isDelivery && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="del-amt">Collected (₹)</Label>
                  <Input
                    id="del-amt"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={collected}
                    onChange={(e) => setCollected(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Outstanding due: {fmtMoney(outstanding)}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="del-mode">Payment mode</Label>
                  <Select value={payMode} onValueChange={setPayMode}>
                    <SelectTrigger id="del-mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="UPI">UPI</SelectItem>
                      <SelectItem value="Card">Card</SelectItem>
                      <SelectItem value="Credit">On credit</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="del-ref">Reference (optional)</Label>
                  <Input
                    id="del-ref"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="UPI txn id, receipt #"
                  />
                </div>
              </>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="del-note">Note (optional)</Label>
              <Input
                id="del-note"
                value={deliverNote}
                onChange={(e) => setDeliverNote(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
            <Button onClick={confirmDeliver} disabled={deliverM.isPending}>
              {deliverM.isPending && (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              )}
              Confirm delivery
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!open && !deleteM.isPending) setDeleteOpen(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">Delete sales order permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete this sales order? Related payments, order lines, and accounting postings will also be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {order && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm">
              <div className="font-semibold text-foreground">
                {order.code || `#${order.id}`}
              </div>
              <div className="text-muted-foreground">
                {order.customer_name ?? "—"} · {fmtMoney(order.total_amount)}
              </div>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteM.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                confirmDelete();
              }}
              disabled={deleteM.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteM.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add payment dialog */}
      <Dialog open={addPayOpen} onOpenChange={setAddPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>
              Add a payment entry for this order.{" "}
              {outstanding > 0 && (
                <span>
                  Outstanding: <strong>{fmtMoney(outstanding)}</strong>
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pay-amt">Amount (₹)</Label>
              <Input
                id="pay-amt"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max={outstanding > 0 ? outstanding : undefined}
                value={addAmt}
                onChange={(e) => setAddAmt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pay-mode">Payment mode</Label>
              <Select value={addMode} onValueChange={setAddMode}>
                <SelectTrigger id="pay-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cash">Cash</SelectItem>
                  <SelectItem value="UPI">UPI</SelectItem>
                  <SelectItem value="Card">Card</SelectItem>
                  <SelectItem value="Credit">On credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pay-ref">Reference (optional)</Label>
              <Input
                id="pay-ref"
                value={addRef}
                onChange={(e) => setAddRef(e.target.value)}
                placeholder="UPI txn id, receipt #"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pay-note">Note (optional)</Label>
              <Input
                id="pay-note"
                value={addNote}
                onChange={(e) => setAddNote(e.target.value)}
                placeholder="Partial collection, cash on hand…"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pay-date">Date &amp; time</Label>
              <Input
                id="pay-date"
                type="datetime-local"
                value={addDate}
                onChange={(e) => setAddDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={submitPayment} disabled={addPayM.isPending}>
              {addPayM.isPending && (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              )}
              Save payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminDashboardShell>
  );
}
