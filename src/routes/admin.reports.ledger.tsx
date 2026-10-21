import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, RefreshCw, Send, FileDown, Search } from "lucide-react";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import {
  Select, SelectContent, SelectItem, SelectTrigger,
} from "@/components/ui/select";
import { ReportsTabBar } from "@/components/ReportsTabBar";
import { adminApi } from "@/lib/api-admin";
import { deliveryApi } from "@/lib/api-delivery";
import { useAuth } from "@/lib/auth";
import { RoleGuard } from "@/components/RoleGuard";
import { deliveryNav } from "@/lib/nav";
import { printLedgerPdf } from "@/lib/utils";
import { format, startOfMonth } from "date-fns";
import { getStatementWhatsappUrl } from "@/lib/whatsapp-templates";
import type { StatementLineDto } from "@/lib/api-types";
import { z } from "zod";

export const Route = createFileRoute("/admin/reports/ledger")({
  head: () => ({ meta: [{ title: "Customer Ledger · SipTrack" }] }),
  validateSearch: z.object({ customer: z.string().optional() }),
  component: () => (
    <RoleGuard allow={["Admin", "SuperAdmin", "DeliveryBoy"]}>
      <CustomerLedger />
    </RoleGuard>
  ),
});

function balanceClass(type: string) {
  if (type === "Dr") return "text-destructive";
  if (type === "Cr") return "text-success";
  return "text-foreground";
}
function entryTypeLabel(type: string) {
  switch (type) {
    case "Opening": return "Opening";
    case "Invoice": return "Invoice";
    case "Receipt": return "Receipt";
    case "PaymentPaid": return "Paid Out";
    case "SalesOrder": return "Sales Order";
    case "SalesOrderReceipt": return "Sales Receipt";
    default: return type;
  }
}
function entryTypeTone(type: string): "info" | "success" | "warning" | "danger" | "muted" {
  switch (type) {
    case "Receipt":
    case "SalesOrderReceipt": return "success";
    case "Invoice":
    case "SalesOrder": return "warning";
    case "PaymentPaid": return "danger";
    case "Opening": return "info";
    default: return "muted";
  }
}

function CustomerLedger() {
  const { user, role } = useAuth();
  const isDelivery = role === "DeliveryBoy";
  const { customer: customerParam } = Route.useSearch();

  const [selectedCustomer, setSelectedCustomer] = useState<string>(customerParam ?? "");
  const [customerSearch, setCustomerSearch] = useState("");
  const [fromDate, setFromDate] = useState<string>(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [toDate, setToDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));

  const customersQ = useQuery({
    queryKey: [isDelivery ? "deliveryboy" : "admin", "customers", "all-brief"],
    queryFn: () =>
      isDelivery
        ? deliveryApi.listCustomers({ page: 1, page_size: 500 })
        : adminApi.listCustomers({ page: 1, page_size: 500 }),
  });

  const statementQ = useQuery({
    queryKey: [isDelivery ? "deliveryboy" : "admin", "reports", "ledger", selectedCustomer, fromDate, toDate],
    queryFn: () =>
      isDelivery
        ? deliveryApi.customerStatement(selectedCustomer, fromDate, toDate)
        : adminApi.customerStatement(selectedCustomer, fromDate, toDate),
    enabled: false,
  });

  const applyLedger = () => {
    if (!selectedCustomer || !fromDate || !toDate) return;
    statementQ.refetch();
  };

  const customers = customersQ.data?.items ?? [];
  const statement = statementQ.data;
  const ledgerLines: StatementLineDto[] = statement?.lines ?? [];
  const selectedCustomerObj = customers.find((c) => (c.id ?? String(c.db_id)) === selectedCustomer);
  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      [
        c.name,
        c.phone,
        c.area,
        c.address,
        c.route,
        c.id,
        String(c.db_id),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [customers, customerSearch]);

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle={isDelivery ? "Delivery Console" : "Admin Console"}
      title="Customer Ledger"
      subtitle={isDelivery ? "View customer account statements for your assigned route." : "View account statement for any customer."}
      items={isDelivery ? deliveryNav : undefined}
    >
      {!isDelivery && <ReportsTabBar />}
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="flex-1 min-w-64 max-w-sm">
            {customersQ.isLoading ? (
              <Skeleton className="h-9 w-48 rounded-md" />
            ) : (
              <Select
                value={selectedCustomer}
                onValueChange={(v) => {
                  setSelectedCustomer(v);
                  setCustomerSearch("");
                }}
              >
                <SelectTrigger className="h-9">
                  <span className={selectedCustomer ? "truncate text-foreground" : "truncate text-muted-foreground"}>
                    {selectedCustomer ? (selectedCustomerObj?.name ?? "Selected customer") : "Select a customer..."}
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
                  {filteredCustomers.map((c) => {
                    const cid = c.id ?? String(c.db_id);
                    return (
                      <SelectItem
                        key={cid}
                        value={cid}
                        textValue={[c.name, c.area, c.phone].filter(Boolean).join(" ")}
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate">{c.name ?? cid}</span>
                          <span className="truncate text-xs text-muted-foreground">
                            {[c.area, c.phone, c.route].filter(Boolean).join(" · ") || "No area"}
                          </span>
                        </span>
                      </SelectItem>
                    );
                  })}
                  {filteredCustomers.length === 0 && (
                    <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                      No customers found
                    </div>
                  )}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DateInput value={fromDate} onChange={setFromDate} className="h-9 w-[150px]" />

            <DateInput value={toDate} onChange={setToDate} className="h-9" />
          </div>
          <Button size="sm" onClick={applyLedger} disabled={!selectedCustomer || !fromDate || !toDate || statementQ.isFetching}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${statementQ.isFetching ? "animate-spin" : ""}`} />
            Apply
          </Button>
          {statement && (
            <Button
              size="sm" variant="outline"
              className="ml-auto text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700"
              onClick={() => {
                const url = getStatementWhatsappUrl({
                  phone: selectedCustomerObj?.phone,
                  name: selectedCustomerObj?.name,
                  statement,
                  companyName: user?.tenant_name || "SipTrack"
                });
                window.open(url, "_blank");
              }}
            >
              <Send className="mr-1.5 h-3.5 w-3.5" /> WhatsApp
            </Button>
          )}
          {statement && (
            <Button
              size="sm" variant="outline"
              className="text-blue-600 border-blue-200 hover:bg-blue-50 hover:text-blue-700"
              onClick={() => printLedgerPdf(statement, {
                name: selectedCustomerObj?.name,
                phone: selectedCustomerObj?.phone,
                id: selectedCustomerObj?.id,
                area: selectedCustomerObj?.area,
                address: selectedCustomerObj?.address,
              }, user?.tenant_name || "SipTrack")}
            >
              <FileDown className="mr-1.5 h-3.5 w-3.5" /> PDF
            </Button>
          )}
        </div>

        {!statement && !statementQ.isLoading && (
          <div className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground">
            <BookOpen className="h-10 w-10 opacity-30" />
            <p className="text-sm">
              Select a customer and date range, then click{" "}
              <span className="font-semibold text-foreground">Apply</span> to load the ledger.
            </p>
          </div>
        )}

        {statementQ.isLoading && (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full rounded-lg" />)}
          </div>
        )}

        {statementQ.isError && (
          <div className="px-4 py-12 text-center text-sm text-destructive">
            Failed to load ledger. {(statementQ.error as Error)?.message}
          </div>
        )}

        {statement && !statementQ.isLoading && (
          <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
            {[
              { label: "Opening Balance", val: statement.opening_balance, type: statement.opening_balance_type },
              { label: "Closing Balance", val: statement.closing_balance, type: statement.closing_balance_type },
              { label: "Outstanding", val: statement.outstanding, type: statement.outstanding > 0 ? "Dr" : "Nil" },
              { label: "Advance / Credit", val: statement.advance, type: statement.advance > 0 ? "Cr" : "Nil" },
            ].map(({ label, val, type }) => (
              <div key={label} className="rounded-xl border border-border bg-muted/30 p-3">
                <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
                <div className={`mt-1 text-lg font-bold ${balanceClass(type)}`}>₹{val.toLocaleString("en-IN")}</div>
                <div className={`text-xs font-medium ${balanceClass(type)}`}>{type === "Nil" ? "Cleared" : type}</div>
              </div>
            ))}
          </div>
        )}

        {/* Mobile cards */}
        {statement && !statementQ.isLoading && (
          <ul className="md:hidden divide-y divide-border">
            {ledgerLines.length === 0 ? (
              <li className="px-4 py-12 text-center text-sm text-muted-foreground">No entries in this period.</li>
            ) : (
              ledgerLines.map((line, idx) => (
                <li key={idx} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge tone={entryTypeTone(line.entry_type)}>{entryTypeLabel(line.entry_type)}</StatusBadge>
                        {line.reference && <span className="font-mono text-[11px] text-muted-foreground">{line.reference}</span>}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {new Date(line.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                      </div>
                      {line.description && <div className="mt-0.5 text-xs text-muted-foreground truncate">{line.description}</div>}
                      <div className="mt-1.5 flex gap-4 text-xs">
                        {line.debit > 0 && <span className="text-destructive font-medium">Dr ₹{line.debit.toLocaleString("en-IN")}</span>}
                        {line.credit > 0 && <span className="text-success font-medium">Cr ₹{line.credit.toLocaleString("en-IN")}</span>}
                      </div>
                    </div>
                    <div className={`text-right shrink-0 font-semibold text-sm ${balanceClass(line.balance_type)}`}>
                      ₹{line.balance.toLocaleString("en-IN")}
                      <div className={`text-[10px] font-medium ${balanceClass(line.balance_type)}`}>
                        {line.balance_type === "Nil" ? "Cleared" : line.balance_type}
                      </div>
                    </div>
                  </div>
                </li>
              ))
            )}
          </ul>
        )}

        {/* Desktop table */}
        {statement && !statementQ.isLoading && (
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Debit</th>
                  <th className="px-4 py-3 text-right">Credit</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ledgerLines.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">No entries in this period.</td></tr>
                ) : (
                  ledgerLines.map((line, idx) => (
                    <tr key={idx} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {new Date(line.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={entryTypeTone(line.entry_type)}>{entryTypeLabel(line.entry_type)}</StatusBadge>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{line.reference ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground max-w-[200px] truncate">{line.description ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-medium">
                        {line.debit > 0 ? <span className="text-destructive">₹{line.debit.toLocaleString("en-IN")}</span> : <span className="text-muted-foreground/50">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {line.credit > 0 ? <span className="text-success">₹{line.credit.toLocaleString("en-IN")}</span> : <span className="text-muted-foreground/50">—</span>}
                      </td>
                      <td className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${balanceClass(line.balance_type)}`}>
                        ₹{line.balance.toLocaleString("en-IN")}
                        <span className={`ml-1 text-xs font-medium ${balanceClass(line.balance_type)}`}>
                          {line.balance_type === "Nil" ? "" : line.balance_type}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminDashboardShell>
  );
}
