// Admin (tenant) API client: dashboard, customers, products, routes, delivery boys,
// payments, invoices, reports.
import { api, API_BASE_URL, loadAuth } from "./api";
import { toPaged, getArray } from "./api-helpers";
import type {
  Paged,
  AdminDashboardDto,
  AdminProfileDto,
  UpdateAdminProfileRequest,
  UpdateAdminProfileResponse,
  AdminSubscriptionDto,
  SubscriptionPlanDto,
  CreateCheckoutRequest,
  CheckoutSessionDto,
  CustomerDto,
  CreateCustomerRequest,
  UpdateCustomerRequest,
  CustomerSubscriptionDto,
  CreateCustomerSubscriptionRequest,
  UpdateCustomerSubscriptionRequest,
  CustomerSummaryDto,
  CustomerStatementDto,
  DeliveryReportRowDto,
  ProductDto,
  CreateProductRequest,
  UpdateProductRequest,
  RouteDto,
  CreateRouteRequest,
  UpdateRouteRequest,
  DeliveryBoyDto,
  CreateDeliveryBoyRequest,
  UpdateDeliveryBoyRequest,
  AssignRouteRequest,
  PaymentDto,
  PaymentSummaryDto,
  CreatePaymentRequest,
  InvoiceDto,
  InvoiceDetailDto,
  GenerateInvoicesRequest,
  DeliveryLogDto,
  RouteLookup,
  ProductLookup,
  DeliveryBoyLookup,
  AccountHeadDto,
  CreateAccountHeadRequest,
  UpdateAccountHeadRequest,
  VoucherDto,
  CreateVoucherRequest,
  LedgerLineDto,
  TrialBalanceRowDto,
  ProfitLossRowDto,
  BalanceSheetRowDto,
  BulkDeliverMonthRequest,
  BulkDeliverMonthResponse,
} from "./api-types";

export type ListQuery = {
  search?: string;
  status?: string;
  page?: number;
  page_size?: number;
  from?: string;
  to?: string;
  route_id?: number;
  delivery_boy_id?: number;
  customer_id?: string;
  month?: string;
  month_key?: string;
  mode?: string;
  group_by?: string;
  // Accounting filters
  nature?: string;
  report_type?: string;
  under_group?: string;
  voucher_type?: string;
};

// The backend uses "ObjectApiResponse" for many list endpoints, so the actual
// shape is sometimes a plain array and sometimes a paged envelope. Normalise
// here so the UI can always read { items, total, page, page_size }.
async function getList<T>(path: string, q?: ListQuery): Promise<Paged<T>> {
  return toPaged<T>(await api.get<unknown>(path, q));
}

export const adminApi = {
  // Dashboard
  dashboard: () => api.get<AdminDashboardDto>("/api/v1/admin/dashboard"),

  // Month-end bulk delivery
  bulkDeliverMonth: (body: BulkDeliverMonthRequest) =>
    api.post<BulkDeliverMonthResponse>("/api/v1/admin/delivery-stops/bulk-deliver-month", body),

  // Profile + subscription (self-serve)
  profile: () => api.get<AdminProfileDto>("/api/v1/admin/profile"),
  updateProfile: (body: UpdateAdminProfileRequest) =>
    api.put<UpdateAdminProfileResponse>("/api/v1/admin/profile", body),
  subscription: () => api.get<AdminSubscriptionDto>("/api/v1/admin/subscription"),

  // Subscription plan catalog. Backend returns an array (or wrapped array)
  // of plans with billing_options. Snake_case is preserved end-to-end.
  subscriptionPlans: () =>
    getArray<SubscriptionPlanDto>("/api/v1/admin/subscription/plans"),

  // Create a payment-gateway checkout session for a plan + cycle. The
  // server returns the order_code, gateway info, and an amount we then
  // hand off to the gateway (Razorpay).
  createSubscriptionCheckout: (body: CreateCheckoutRequest) =>
    api.post<CheckoutSessionDto>("/api/v1/admin/subscription/checkout", body),

  // Poll the status of a previously created checkout. Used after the
  // gateway redirects the user back so we can wait for the webhook to
  // mark the order Paid.
  getSubscriptionCheckout: (orderCode: string) =>
    api.get<CheckoutSessionDto>(
      `/api/v1/admin/subscription/checkout/${encodeURIComponent(orderCode)}`,
    ),

  // Manual fallback only — the regular flow goes through checkout +
  // gateway webhook. Exposed in case the user needs to retry from a
  // failed-state UI.
  renewSubscription: () =>
    api.post<AdminSubscriptionDto>("/api/v1/admin/subscription/renew"),

  // Customers
  listCustomers: (q: ListQuery = {}) =>
    getList<CustomerDto>("/api/v1/admin/customers", q),
  getCustomer: (id: string) => api.get<CustomerDto>(`/api/v1/admin/customers/${id}`),
  customerLastSale: (id: string) =>
    api.get<import("./api-types").SalesOrderDetailDto | null>(`/api/v1/admin/customers/${encodeURIComponent(id)}/last-sale`),
  createCustomer: (body: CreateCustomerRequest) =>
    api.post<CustomerDto>("/api/v1/admin/customers", body),
  updateCustomer: (id: string, body: UpdateCustomerRequest) =>
    api.put<CustomerDto>(`/api/v1/admin/customers/${id}`, body),
  deleteCustomer: (id: string) => api.del<unknown>(`/api/v1/admin/customers/${id}`),
  customerSummary: (id: string) =>
    api.get<CustomerSummaryDto>(`/api/v1/admin/customers/${id}/summary`),
  customerDeliveries: (id: string, q: ListQuery = {}) =>
    getList<DeliveryLogDto>(`/api/v1/admin/customers/${id}/deliveries`, q),
  customerPayments: (id: string, q: ListQuery = {}) =>
    getList<PaymentDto>(`/api/v1/admin/customers/${id}/payments`, q),
  customerInvoices: (id: string, q: ListQuery = {}) =>
    getList<InvoiceDto>(`/api/v1/admin/customers/${id}/invoices`, q),
  customerStatement: (id: string, from?: string, to?: string) =>
    api.get<CustomerStatementDto>(`/api/v1/admin/customers/${id}/statement`, { from, to } as Record<string, string>),

  // Customer subscriptions
  listCustomerSubscriptions: (id: string) =>
    getArray<CustomerSubscriptionDto>(`/api/v1/admin/customers/${id}/subscriptions`),
  createCustomerSubscription: (
    id: string,
    body: CreateCustomerSubscriptionRequest,
  ) =>
    api.post<CustomerSubscriptionDto>(
      `/api/v1/admin/customers/${id}/subscriptions`,
      body,
    ),
  updateCustomerSubscription: (
    id: string,
    subscriptionId: number,
    body: UpdateCustomerSubscriptionRequest,
  ) =>
    api.put<CustomerSubscriptionDto>(
      `/api/v1/admin/customers/${id}/subscriptions/${subscriptionId}`,
      body,
    ),
  deleteCustomerSubscription: (id: string, subscriptionId: number) =>
    api.del<unknown>(
      `/api/v1/admin/customers/${id}/subscriptions/${subscriptionId}`,
    ),

  // Products
  listProducts: (q: ListQuery = {}) =>
    getList<ProductDto>("/api/v1/admin/products", q),
  createProduct: (body: CreateProductRequest) =>
    api.post<ProductDto>("/api/v1/admin/products", body),
  updateProduct: (id: number, body: UpdateProductRequest) =>
    api.put<ProductDto>(`/api/v1/admin/products/${id}`, body),
  deleteProduct: (id: number) => api.del<unknown>(`/api/v1/admin/products/${id}`),

  // Routes
  listRoutes: (q: ListQuery = {}) =>
    getList<RouteDto>("/api/v1/admin/routes", q),
  createRoute: (body: CreateRouteRequest) => api.post<RouteDto>("/api/v1/admin/routes", body),
  updateRoute: (id: number, body: UpdateRouteRequest) =>
    api.put<RouteDto>(`/api/v1/admin/routes/${id}`, body),
  reorderRouteCustomers: (id: number, customer_ids: number[]) => 
    api.put<unknown>(`/api/v1/admin/routes/${id}/reorder`, { customer_ids }),
  deleteRoute: (id: number) => api.del<unknown>(`/api/v1/admin/routes/${id}`),
  routeCustomers: (id: number) =>
    getArray<CustomerDto>(`/api/v1/admin/routes/${id}/customers`),

  // Delivery boys
  listDeliveryBoys: (q: ListQuery = {}) =>
    getList<DeliveryBoyDto>("/api/v1/admin/delivery-boys", q),
  createDeliveryBoy: (body: CreateDeliveryBoyRequest) =>
    api.post<DeliveryBoyDto>("/api/v1/admin/delivery-boys", body),
  updateDeliveryBoy: (id: number, body: UpdateDeliveryBoyRequest) =>
    api.put<DeliveryBoyDto>(`/api/v1/admin/delivery-boys/${id}`, body),
  assignRoute: (id: number, body: AssignRouteRequest) =>
    api.post<DeliveryBoyDto>(`/api/v1/admin/delivery-boys/${id}/assign-route`, body),
  deactivateDeliveryBoy: (id: number) =>
    api.post<unknown>(`/api/v1/admin/delivery-boys/${id}/deactivate`),

  // Payments
  listPayments: (q: ListQuery = {}) =>
    getList<PaymentDto>("/api/v1/admin/payments", q),
  createPayment: (body: CreatePaymentRequest) =>
    api.post<PaymentDto>("/api/v1/admin/payments", body),
  updatePayment: (id: number, body: CreatePaymentRequest) =>
    api.put<PaymentDto>(`/api/v1/admin/payments/${id}`, body),
  deletePayment: (id: number) => api.del<unknown>(`/api/v1/admin/payments/${id}`),
  paymentSummary: (q: ListQuery = {}) =>
    api.get<PaymentSummaryDto>("/api/v1/admin/payments/summary", q),
  customerLedger: (q: ListQuery = {}) =>
    api.get<unknown>("/api/v1/admin/payments/customer-ledger", q),

  // Invoices
  listInvoices: (q: ListQuery = {}) =>
    getList<InvoiceDto>("/api/v1/admin/invoices", q),
  /** Returns full detail: { invoice, customer, lines }. */
  getInvoice: (id: string) => api.get<InvoiceDetailDto>(`/api/v1/admin/invoices/${id}`),
  generateInvoices: (body: GenerateInvoicesRequest) =>
    api.post<{ inserted: number }>("/api/v1/admin/invoices/generate", body),
  regenerateInvoice: (id: string) =>
    api.post<unknown>(`/api/v1/admin/invoices/${id}/regenerate`),

  /**
   * Manually (re)generate delivery stops for the given date from active
   * customer subscriptions. Safe to call repeatedly — backend de-duplicates.
   */
  regenerateDeliveryStops: (date: string) =>
    api.post<unknown>("/api/v1/admin/delivery-stops/generate", { date }),
  markInvoicePaid: (id: string) =>
    api.post<unknown>(`/api/v1/admin/invoices/${id}/mark-paid`),
  invoicePdfUrl: (id: string) => `${API_BASE_URL}/api/v1/admin/invoices/${id}/pdf`,

  /**
   * Authenticated download of an invoice PDF.
   *
   * The backend endpoint sometimes returns an empty / blank PDF, so we always
   * build the PDF client-side from the invoice detail JSON. This guarantees
   * the customer, line items, totals and amount-due actually appear.
   */
  async downloadInvoicePdf(id: string): Promise<void> {
    const [detail, profile] = await Promise.all([
      api.get<InvoiceDetailDto>(`/api/v1/admin/invoices/${id}`),
      api.get<AdminProfileDto>("/api/v1/admin/profile").catch(() => null),
    ]);
    const { buildInvoicePdf } = await import("./invoice-pdf");
    (await buildInvoicePdf(detail, {
      name: profile?.company_name ?? "SipTrack",
      city: profile?.city ?? undefined,
      upiId: profile?.upi_id ?? null,
    })).save(`invoice-${id}.pdf`);
  },

  // Reports
  salesReport: (q: ListQuery = {}) =>
    api.get<unknown>("/api/v1/admin/reports/sales", q),
  deliveriesReport: (q: ListQuery = {}) =>
    getList<DeliveryReportRowDto>("/api/v1/admin/reports/deliveries", q),
  customerOverdueReport: () =>
    api.get<unknown>("/api/v1/admin/reports/customer-overdue"),
  productPerformanceReport: (q: ListQuery = {}) =>
    api.get<unknown>("/api/v1/admin/reports/product-performance", q),
  deliveryBoyPerformanceReport: (q: ListQuery = {}) =>
    api.get<unknown>("/api/v1/admin/reports/delivery-boy-performance", q),

  /**
   * Trigger a CSV/XLSX download of a report. Streams via fetch with the auth
   * header (browsers can't add Authorization on a window.open).
   */
  async downloadReportExport(
    type: "deliveries" | "sales" | "customer-overdue" | "product-performance" | "delivery-boy-performance",
    format: "csv" | "xlsx" | "pdf" = "csv",
    extra: Record<string, string | number | undefined> = {},
  ): Promise<void> {
    const params = new URLSearchParams({ type, format });
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
    }
    const auth = loadAuth();
    const res = await fetch(`${API_BASE_URL}/api/v1/admin/reports/export?${params.toString()}`, {
      headers: auth?.token ? { Authorization: `Bearer ${auth.token}` } : {},
    });
    if (!res.ok) throw new Error(`Export failed (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${type}-${new Date().toISOString().slice(0, 10)}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  // Lookups
  routeLookups: () => getArray<RouteLookup>("/api/v1/admin/lookups/routes"),
  productLookups: () => getArray<ProductLookup>("/api/v1/admin/lookups/products"),
  deliveryBoyLookups: () => getArray<DeliveryBoyLookup>("/api/v1/admin/lookups/delivery-boys"),

  // Accounting — Account Heads (Chart of Accounts)
  listAccountHeads: (q: ListQuery = {}) =>
    getArray<AccountHeadDto>("/api/v1/admin/accounting/heads", q),
  createAccountHead: (body: CreateAccountHeadRequest) =>
    api.post<AccountHeadDto>("/api/v1/admin/accounting/heads", body),
  updateAccountHead: (id: number, body: UpdateAccountHeadRequest) =>
    api.put<AccountHeadDto>(`/api/v1/admin/accounting/heads/${id}`, body),

  // Accounting — Vouchers
  listVouchers: (q: ListQuery = {}) =>
    getArray<VoucherDto>("/api/v1/admin/accounting/vouchers", q),
  createVoucher: (body: CreateVoucherRequest) =>
    api.post<VoucherDto>("/api/v1/admin/accounting/vouchers", body),

  // Accounting — Ledger
  getLedger: (accountHeadId: number, from?: string, to?: string) =>
    getArray<LedgerLineDto>(
      `/api/v1/admin/accounting/ledger/${accountHeadId}`,
      { from, to } as Record<string, string>,
    ),

  // Accounting — Reports
  getTrialBalance: (from?: string, to?: string) =>
    getArray<TrialBalanceRowDto>(
      "/api/v1/admin/accounting/trial-balance",
      { from, to } as Record<string, string>,
    ),
  getProfitLoss: (from?: string, to?: string) =>
    getArray<ProfitLossRowDto>(
      "/api/v1/admin/accounting/profit-loss",
      { from, to } as Record<string, string>,
    ),
  getBalanceSheet: (asOn?: string) =>
    getArray<BalanceSheetRowDto>(
      "/api/v1/admin/accounting/balance-sheet",
      { as_on: asOn } as Record<string, string>,
    ),

};
