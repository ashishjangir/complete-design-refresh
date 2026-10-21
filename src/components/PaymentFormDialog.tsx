import { useEffect, useState } from "react";
import { useBackClose } from "@/hooks/useBackClose";
import { Loader2, Info, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/lib/api-admin";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import type { CreatePaymentRequest, CustomerDto, PaymentDto } from "@/lib/api-types";

type CustomerOption = { value: string; label: string; name?: string; description?: string; deliveryBoy?: string | null; searchText?: string };

export function paymentCustomerOption(customer: CustomerDto): CustomerOption {
  return {
    value: customer.id ?? String(customer.db_id),
    label: `${customer.name ?? "Unnamed customer"} (${customer.id ?? customer.db_id})`,
    name: customer.name ?? "Unnamed customer",
    description: [customer.area, customer.phone, customer.route].filter(Boolean).join(" · ") || "No area",
    deliveryBoy: customer.assigned_delivery_boy_name,
    searchText: [customer.id, customer.name, customer.area, customer.phone, customer.route].filter(Boolean).join(" "),
  };
}

type Props = {
  trigger: React.ReactNode;
  title?: string;
  description?: string;
  submitLabel?: string;
  customers: CustomerOption[];
  customersLoading?: boolean;
  customersError?: boolean;
  initialValues?: Partial<PaymentDto & { customer_id: string }>;
  onSubmit: (body: CreatePaymentRequest) => Promise<unknown>;
};

const DIRECTION_OPTIONS = [
  { value: "Received", label: "Received from customer" },
  { value: "Paid", label: "Paid to customer" },
];

const MODE_OPTIONS = [
  { value: "Cash", label: "Cash" },
  { value: "UPI", label: "UPI" },
  { value: "Bank Transfer", label: "Bank Transfer" },
  { value: "Card", label: "Card" },
];

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function PaymentFormDialog({
  trigger,
  title = "Record payment",
  description = "Enter payment details. Direction determines how invoices are affected.",
  submitLabel = "Save payment",
  customers,
  customersLoading = false,
  customersError = false,
  initialValues,
  onSubmit,
}: Props) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useBackClose(open, () => setOpen(false));

  const [customerId, setCustomerId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption | null>(null);
  const debouncedSearch = useDebouncedValue(customerSearch.trim(), 600);
  const filteredCustomers = customers.filter((customer) =>
    `${customer.label} ${customer.searchText ?? ""}`.toLowerCase().includes(customerSearch.trim().toLowerCase()),
  );
  const searchServer = !customersLoading && !customersError && filteredCustomers.length === 0 &&
    debouncedSearch.length >= 2 && customerSearch.trim() === debouncedSearch;
  const searchQ = useQuery({
    queryKey: ["admin", "customers", "payment-search", debouncedSearch],
    queryFn: async () => {
      const result = await adminApi.listCustomers({ search: debouncedSearch, page: 1, page_size: 50 });
      return (result.items ?? []).map(paymentCustomerOption);
    },
    enabled: open && customerDropdownOpen && searchServer,
    staleTime: 60_000,
    retry: false,
  });
  const visibleCustomers = searchServer ? searchQ.data ?? [] : filteredCustomers;
  const selectedOption = selectedCustomer?.value === customerId ? selectedCustomer :
    customers.find((c) => c.value === customerId);
  const selectedLabel = selectedOption?.name ?? selectedOption?.label ?? initialValues?.customer_name;
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState("Received");
  const [mode, setMode] = useState("Cash");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    if (!open) return;
    setCustomerSearch("");
    setSelectedCustomer(null);
    setCustomerId(initialValues?.customer_id ?? "");
    setAmount(initialValues?.amount != null ? String(initialValues.amount) : "");
    setDirection(initialValues?.direction ?? "Received");
    setMode(initialValues?.mode ?? "Cash");
    setReference(initialValues?.reference ?? "");
    setNote(initialValues?.note ?? "");
    setDate(
      initialValues?.date
        ? initialValues.date.slice(0, 10)
        : todayISO(),
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSubmitting(true);
      await onSubmit({
        customer_id: customerId,
        amount: Number(amount),
        direction,
        mode,
        reference: reference || undefined,
        note: note || undefined,
        date: date ? new Date(date).toISOString() : undefined,
      });
      setOpen(false);
    } catch {
      // parent toasts; keep dialog open for retry
    } finally {
      setSubmitting(false);
    }
  }

  const isReceived = direction === "Received";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {/* Customer */}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pf-customer">Customer</Label>
              <Select value={customerId} onValueChange={(value) => {
                setCustomerId(value);
                setSelectedCustomer(visibleCustomers.find((c) => c.value === value) ?? null);
              }} onOpenChange={(nextOpen) => {
                setCustomerDropdownOpen(nextOpen);
                if (nextOpen) setCustomerSearch("");
              }}>
                <SelectTrigger id="pf-customer" className="h-8">
                  <span className={`truncate ${customerId ? "text-foreground" : "text-muted-foreground"}`}>
                    {customerId ? selectedLabel ?? "Selected customer" : "Select customer..."}
                  </span>
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  <div className="sticky top-0 z-10 border-b border-border bg-popover p-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                      <Input value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)}
                        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.preventDefault(); }}
                        aria-label="Search customers" placeholder="Search customer, area, phone..." className="h-8 pl-8" />
                    </div>
                  </div>
                  {(customersLoading || (searchServer && searchQ.isFetching)) && (
                    <div className="px-3 py-3 text-sm text-muted-foreground">{searchServer && searchQ.isFetching ? "Searching customers..." : "Loading customers..."}</div>
                  )}
                  {(customersError || (searchServer && searchQ.isError)) && (
                    <div role="alert" className="px-3 py-3 text-sm text-destructive">
                      {searchQ.error instanceof Error && searchServer ? searchQ.error.message : "Unable to load customers. Please try again."}
                    </div>
                  )}
                  {visibleCustomers.map((c) => (
                    <SelectItem key={c.value} value={c.value} textValue={c.searchText ?? c.label}>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">{c.name ?? c.label}</span>
                        {c.description && <span className="truncate text-xs text-muted-foreground">{c.description}</span>}
                        {c.deliveryBoy && <span className="truncate text-xs text-muted-foreground">Boy: {c.deliveryBoy}</span>}
                      </span>
                    </SelectItem>
                  ))}
                  {!customersLoading && !customersError && !(searchServer && (searchQ.isFetching || searchQ.isError)) && visibleCustomers.length === 0 && (
                    <div className="px-3 py-6 text-center text-sm text-muted-foreground">No customers found</div>
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Amount */}
            <div className="space-y-1.5">
              <Label htmlFor="pf-amount">Amount (₹)</Label>
              <Input
                id="pf-amount"
                type="number"
                placeholder="1500"
                required
                min={0.01}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            {/* Date */}
            <div className="space-y-1.5">
              <Label htmlFor="pf-date">Date</Label>
              <DateInput
                id="pf-date"
                value={date}
                onChange={setDate}
              />
            </div>

            {/* Direction */}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pf-direction">Direction</Label>
              <Select value={direction} onValueChange={setDirection}>
                <SelectTrigger id="pf-direction">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DIRECTION_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Contextual hint */}
              <div className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                isReceived
                  ? "border-success/30 bg-success/5 text-success"
                  : "border-warning/30 bg-warning/5 text-warning"
              }`}>
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {isReceived
                    ? "This payment will automatically adjust customer unpaid invoices, oldest first."
                    : "This is money paid or refunded to the customer. It will not settle invoices."}
                </span>
              </div>
            </div>

            {/* Mode */}
            <div className="space-y-1.5">
              <Label htmlFor="pf-mode">Payment mode</Label>
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger id="pf-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Reference */}
            <div className="space-y-1.5">
              <Label htmlFor="pf-reference">Reference / Txn ID</Label>
              <Input
                id="pf-reference"
                type="text"
                placeholder="UPI/REF/…"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>

            {/* Note */}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pf-note">Note</Label>
              <Input
                id="pf-note"
                type="text"
                placeholder="Optional"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
