// Auto-derived types from SipTrack Backend API (OpenAPI spec).
// Hand-curated to match snake_case wire format exactly.

export type ApiError = {
  code?: string | null;
  message?: string | null;
  details?: unknown;
};

export type ApiResponse<T> = {
  success: boolean;
  data: T | null;
  error: ApiError | null;
  message: string | null;
};

export type Paged<T> = {
  items: T[] | null;
  total: number;
  page: number;
  page_size: number;
};

// ---------- Auth ----------
export type LoginRequest = { mobile: string; password: string };

export type UserProfile = {
  id: number;
  full_name: string | null;
  email: string | null;
  role: string | null; // "SuperAdmin" | "Admin" | "DeliveryBoy"
  tenant_id: number | null;
  tenant_name: string | null;
};

export type LoginResponse = {
  token: string;
  refresh_token: string;
  expires_in: number;
  refresh_token_expires_in: number;
  expires_at: string;
  refresh_token_expires_at: string;
  user: UserProfile;
};

// Admin self-signup
export type AdminSignupRequest = {
  company_name: string;
  admin_name: string;
  email: string;
  mobile: string;
  password: string;
  city: string;
};

// GET /api/v1/admin/profile
//
// Plan-related fields (`start_date`, `end_date`, `trial_ends_at`,
// `is_trial`, `is_expired`, `days_left`) are now sourced from the
// `subscriptions` table on the backend; the `tenants` table only keeps
// `status` + `plan_code` as a snapshot. The frontend should treat these
// fields as the source of truth and not derive expiry locally (other
// than the visible countdown from `end_date`).
export type AdminProfileDto = {
  user_id?: number;
  full_name: string | null;
  email: string | null;
  mobile: string | null;
  tenant_id?: number | null;
  company_name: string | null;
  city: string | null;
  status: string | null;
  plan_code: string | null;
  plan_label: string | null;
  start_date: string | null;
  end_date: string | null;
  plan_start_date?: string | null;
  plan_end_date?: string | null;
  trial_ends_at: string | null;
  is_trial: boolean;
  is_expired: boolean;
  days_left: number | null;
  bulk_monthly_delivery_enabled?: boolean;
  delivery_boy_feature_enabled?: boolean;
  upi_id?: string | null;
};

export type UpdateAdminProfileRequest = {
  company_name: string;
  city: string;
  mobile: string;
  upi_id?: string | null;
};

export type UpdateAdminProfileResponse = {
  success: boolean;
};

// GET /api/v1/admin/subscription
export type AdminSubscriptionDto = {
  status: string | null;
  plan_code: string | null;
  plan_label: string | null;
  amount_inr: number | null;
  start_date: string | null;
  end_date: string | null;
  trial_ends_at: string | null;
  is_trial: boolean;
  is_expired: boolean;
  days_left: number | null;
};

// ---------- Subscription plans + checkout ----------
// Backend keeps everything snake_case. Do NOT rename fields anywhere
// in the request/response path — they go straight onto the wire.

// One billing option (cycle + price) inside a plan.
export type SubscriptionPlanBillingOptionDto = {
  billing_cycle: string;          // "month" | "quarter" | "year"
  billing_label: string;          // "Monthly" / "Quarterly" / "Yearly"
  amount_inr: number;             // 499, 1299, 4499 …
  currency: string;               // "INR"
};

// GET /api/v1/admin/subscription/plans -> array of these
export type SubscriptionPlanDto = {
  plan_code: string;              // "trial" | "starter" | "growth" | "pro"
  plan_label: string;             // "Starter", "Growth", …
  user_limit: number | null;      // null = unlimited
  user_limit_label: string;       // "3 users", "Unlimited users"
  is_trial: boolean;
  is_purchasable: boolean;        // false for "trial"
  billing_options: SubscriptionPlanBillingOptionDto[] | null;
};

// POST /api/v1/admin/subscription/checkout request
export type CreateCheckoutRequest = {
  plan_code: string;
  billing_cycle: string;          // "month" | "quarter" | "year"
  gateway_name: string;           // "razorpay"
  success_url: string;
  cancel_url: string;
};

// POST /api/v1/admin/subscription/checkout response (and the same
// shape comes back from the polling endpoint).
//
// The fields the user documented are required. We also list a few
// optional gateway-specific fields the backend may include for
// Razorpay (key id + gateway order id) so the JS SDK can be opened.
// They're optional so this stays compatible if the backend renames
// or omits them.
export type CheckoutSessionDto = {
  order_code: string;
  gateway_name: string;
  status: string;                 // "Pending" | "Paid" | "Failed" | …
  plan_code: string;
  plan_label: string;
  billing_cycle: string;
  billing_label: string;
  amount_inr: number;
  currency: string;
  preview_start_date: string;
  preview_end_date: string;
  user_limit: number | null;
  user_limit_label: string;
  success_url: string;
  cancel_url: string;
  // Optional gateway-specific extras (present when backend supplies them).
  gateway_order_id?: string | null;
  gateway_payment_id?: string | null;
  razorpay_key_id?: string | null;
  payment_url?: string | null;
  checkout_url?: string | null;     // UPI Gateway redirect URL
  upi_id_hash?: string | null;      // UPI Gateway — for support/debug only
  payment_reference?: string | null;
  paid_at?: string | null;
  paid_on?: string | null;
  processed_at?: string | null;
};

// ---------- SuperAdmin ----------
export type RevenuePoint = { month: string; revenue: number; subs: number };

export type SuperAdminDashboardDto = {
  total_admins: number;
  active_admins: number;
  trial_admins: number;
  expired_admins: number;
  total_users_across_platform: number;
  mrr_inr: number;
  revenue_series: RevenuePoint[] | null;
};

export type TenantDto = {
  db_id: number;
  company: string | null;
  admin: string | null;
  phone: string | null;
  status: string | null;
  plan: string | null;
  start_date: string;
  expiry: string;
  users: number;
  city: string | null;
  email: string | null;
  bulk_monthly_delivery_enabled?: boolean;
  delivery_boy_feature_enabled?: boolean;
};

export type CreateTenantRequest = {
  company_name: string;
  admin_full_name: string;
  admin_email: string;
  admin_password: string;
  phone?: string;
  city?: string;
  plan_code: string;
  status?: string;
  start_date?: string;
  end_date?: string;
  bulk_monthly_delivery_enabled?: boolean;
  delivery_boy_feature_enabled?: boolean;
};

// POST /api/v1/admin/delivery-stops/bulk-deliver-month
export type BulkDeliverMonthRequest = {
  month_key: string;
  generate_invoices: boolean;
  update_existing_invoices: boolean;
  selected_dates: string[];
};

export type BulkDeliverMonthResponse = {
  month_key: string;
  start_date: string;
  end_date: string;
  stops_marked_delivered: number;
  logs_inserted: number;
  invoices_inserted: number;
  invoices_updated: number;
};

export type UpdateTenantRequest = Partial<CreateTenantRequest>;

export type ExtendTenantRequest = { months?: number; new_end_date?: string };

export type SubscriptionPaymentDto = {
  db_id: number;
  id: string | null;
  company: string | null;
  plan: string | null;
  amount: number;
  mode: string | null;
  reference: string | null;
  paid_on: string;
  period_start: string;
  period_end: string;
  status: string | null;
};

export type CreateSubscriptionPaymentRequest = {
  tenant_id: number;
  plan_code: string;
  amount: number;
  mode: string;
  reference?: string;
  paid_on: string;
  period_start: string;
  period_end: string;
  status?: string;
};

// ---------- Admin ----------
export type CustomerDto = {
  db_id: number;
  id: string | null;
  name: string | null;
  phone: string | null;
  email: string | null;
  area: string | null;
  address: string | null;
  route: string | null;
  route_id: number | null;
  assigned_delivery_boy_id?: number | null;
  assigned_delivery_boy_name?: string | null;
  // opening_balance: editable field set on customer master (opening advance)
  opening_balance?: number | null;
  // closing_balance: calculated by backend (after invoices, payments, orders)
  closing_balance: number;
  is_active: boolean;
  route_index?: number;
};

export type CreateCustomerRequest = {
  name: string;
  phone?: string;
  email?: string;
  area?: string;
  address?: string;
  route_id?: number;
  opening_balance?: number;
  notes?: string;
};

export type UpdateCustomerRequest = Partial<CreateCustomerRequest> & {
  is_active?: boolean;
};

export type ProductDto = {
  id: number;
  sku: string | null;
  name: string | null;
  unit_label: string | null;
  price: number;
  sold: number;
  is_active: boolean;
};

export type CreateProductRequest = {
  sku: string;
  name: string;
  unit_label?: string;
  price: number;
  is_active?: boolean;
};
export type UpdateProductRequest = Partial<CreateProductRequest> & { is_active?: boolean };

export type RouteDto = {
  id: number;
  name: string | null;
  area: string | null;
  assigned_to: number | null;
  assigned_to_name?: string | null;
  is_active: boolean;
  /** Backend may return either `stop_count` or `customer_count` — both refer to
   * the number of customers currently mapped to this route. */
  stop_count?: number;
  customer_count?: number;
};

export type CreateRouteRequest = { name: string; area?: string; assigned_to?: number | null; is_active?: boolean };
export type UpdateRouteRequest = {
  name?: string;
  area?: string;
  assigned_to?: number | null;
  is_active?: boolean;
};

export type DeliveryBoyDto = {
  id: number;
  name: string | null;
  phone: string | null;
  email?: string | null;
  route: string | null;
  route_id: number | null;
  deliveries: number;
  active: boolean;
};

export type CreateDeliveryBoyRequest = {
  name: string;
  phone: string;
  email?: string;
  temp_password?: string;
  route_id?: number;
};

export type UpdateDeliveryBoyRequest = Partial<CreateDeliveryBoyRequest> & { active?: boolean };

export type AssignRouteRequest = { route_id?: number };

export type PaymentDto = {
  payment_id?: number | null;
  collection_source?: string | null;
  source_type?: string | null;
  source_id?: number | null;
  sales_order_id?: number | null;
  can_edit?: boolean;
  db_id: number;
  id: string | null;
  customer_id: string | null;
  customer_name: string | null;
  date: string;
  amount: number;
  direction: string | null;   // "Received" | "Paid"
  mode: string | null;
  reference: string | null;
  note: string | null;
};

export type CreatePaymentRequest = {
  customer_id: string;
  amount: number;
  direction: string;          // "Received" | "Paid" — required by new backend
  mode: string;
  reference?: string;
  note?: string;
  date?: string;
};

export type InvoiceDto = {
  db_id: number;
  id: string | null;
  customer_id: string | null;
  customer_name: string | null;
  month: string | null;
  month_label: string | null;
  delivered: number;
  billed: number;
  paid: number;
  status: string | null;
  due_date: string;
  outstanding: number;
};

export type InvoiceLineDto = { date?: string | null; product: string; qty: number; rate: number; amount: number };

export type InvoiceDetailDto = {
  invoice: InvoiceDto;
  customer: CustomerDto;
  lines: InvoiceLineDto[] | null;
};


export type PaymentSummaryDto = {
  total_collected: number;
  cash: number;
  upi: number;
  bank: number;
  pending: number;
};

export type GenerateInvoicesRequest = {
  month_key: string;
  customer_ids?: string[];
};

export type DeliveryLogDto = {
  id: string | null;
  customer_id: string | null;
  customer: string | null;
  date: string;
  boy: string | null;
  product: string | null;
  qty: number;
  rate: number;
  amount: number;
  status: string | null;
};

// Aggregated row returned by /api/admin/reports/deliveries
// (one row per date + route + delivery boy).
export type DeliveryReportRowDto = {
  date: string;
  route: string | null;
  delivery_boy: string | null;
  stops: number;
  delivered_qty: number;
  amount: number;
};

export type AdminDashboardDto = {
  today_deliveries: number;
  pending_stops: number;
  total_customers: number;
  active_routes: number;
  today_collection: number;
  month_outstanding: number;
  recent_deliveries: DeliveryLogDto[] | null;
};

export type CustomerSummaryDto = {
  billed: number;
  paid: number;
  outstanding: number;
  last_delivery_date: string | null;
  last_payment_date: string | null;
};

export type StatementLineDto = {
  date: string;
  entry_type: string;
  reference: string | null;
  description: string | null;
  debit: number;
  credit: number;
  balance: number;
  balance_type: string;
};

export type CustomerStatementDto = {
  customer_id: string;
  customer_name: string | null;
  from: string;
  to: string;
  opening_balance: number;
  opening_balance_type: string;
  closing_balance: number;
  closing_balance_type: string;
  outstanding: number;
  advance: number;
  lines: StatementLineDto[];
};

// ---------- Delivery (driver app) ----------
export type DeliveryBoyBrief = { id: number; name: string | null };
export type DeliveryKpis = {
  total_stops: number;
  completed: number;
  pending: number;
  skipped: number;
  collected: number;
};
export type RouteProgressDto = {
  id: number;
  name: string | null;
  stop_count: number;
  completed_count: number;
};
export type DeliveryTodayDto = {
  delivery_boy: DeliveryBoyBrief;
  today_kpis: DeliveryKpis;
  routes: RouteProgressDto[] | null;
};

export type StopDto = {
  id: number;
  seq: number;
  customer: string | null;
  customer_id: string | null;
  customer_code?: string | null;
  address: string | null;
  product: string | null;
  product_id?: number | null;
  qty: number;
  rate: number;
  status: string;
  route_id: number;
  route_name: string | null;
  scheduled_date?: string | null;
};

export type DeliverStopRequest = {
  /**
   * Optional one-day product override. When provided, the backend records
   * this stop as delivered with the chosen product, but the customer's
   * subscription and future stops are NOT changed.
   */
  product_id?: number;
  qty?: number;
  collected_amount?: number;
  payment_mode?: string;
};
export type SkipStopRequest = { reason?: string };

// ---------- Customer subscriptions ----------
export type CustomerSubscriptionDto = {
  id: number;
  customer_id?: string | null;
  product_id: number;
  product_name?: string | null;
  product_unit_label?: string | null;
  frequency: string; // "Daily" | "Alternate" | "Weekly" | custom
  qty: number; // decimals supported
  rate: number;
  start_date: string; // YYYY-MM-DD
  end_date?: string | null;
  is_active: boolean;
};

export type CreateCustomerSubscriptionRequest = {
  product_id: number;
  frequency: string;
  qty: number;
  rate: number;
  start_date: string;
  is_active?: boolean;
};

export type UpdateCustomerSubscriptionRequest =
  Partial<CreateCustomerSubscriptionRequest>;

// ---------- Lookups ----------
export type RouteLookup = { id: number; name: string };
export type ProductLookup = { id: number; name: string; price: number };
export type DeliveryBoyLookup = { id: number; name: string };

// ---------- Sales orders (one-time / walk-in) ----------
/** "AdHoc" = planned one-time order; "WalkIn" = instant unregistered sale. */
export type SalesOrderType = "AdHoc" | "WalkIn";

export type SalesOrderLineDto = {
  product_id: number;
  product?: string | null;
  unit_label?: string | null;
  qty: number;
  rate: number;
  amount: number;
};

export type SalesOrderDto = {
  id: number;
  customer_closing_balance?: number | null;
  /** Human-readable order code (e.g. "AHO-0042"). */
  code?: string | null;
  order_type: SalesOrderType | string;
  status: string; // "Pending" | "Delivered" | "Cancelled"
  payment_status?: string | null; // "Unpaid" | "Partial" | "Paid"
  customer_id?: number | null;
  customer_name: string | null;
  mobile?: string | null;
  address?: string | null;
  route_id?: number | null;
  route?: string | null;
  delivery_boy_id?: number | null;
  delivery_boy?: string | null;
  order_date?: string | null;
  delivery_date?: string | null;
  total_amount: number;
  paid_amount: number;
  outstanding?: number | null;
  payment_mode?: string | null;
  reference?: string | null;
  note?: string | null;
};

/** GET /api/v1/{role}/.../orders/{id}/payments */
export type SalesOrderPaymentDto = {
  source_type?: string | null;
  id: number;
  date?: string | null;
  amount: number;
  mode?: string | null;
  payment_stage?: string | null; // "Advance" | "Delivery" | "PostDelivery"
  reference?: string | null;
  note?: string | null;
};

/** POST /api/v1/{role}/.../orders/{id}/payments */
export type AddSalesOrderPaymentRequest = {
  amount: number;
  mode: string;
  reference?: string | null;
  note?: string | null;
  date?: string | null;
};

/** GET /api/v1/{role}/.../orders/{id} — wraps the order with its lines. */
export type SalesOrderDetailDto = {
  order: SalesOrderDto;
  lines: SalesOrderLineDto[] | null;
};

export type CreateSalesOrderLineRequest = {
  product_id: number;
  qty: number;
  rate: number;
};

/** POST /api/v1/admin/sales/orders — ad-hoc order. */
export type CreateAdHocOrderRequest = {
  customer_id?: number | null;
  customer_name: string;
  mobile?: string | null;
  address?: string | null;
  route_id?: number | null;
  delivery_boy_id?: number | null;
  order_date: string; // YYYY-MM-DD
  delivery_date: string; // YYYY-MM-DD
  paid_amount?: number;
  payment_mode?: string;
  reference?: string | null;
  note?: string | null;
  lines: CreateSalesOrderLineRequest[];
};

/** POST /api/v1/admin/sales/walk-in — instant unregistered sale. */
export type CreateWalkInSaleRequest = {
  customer_name?: string | null;
  mobile?: string | null;
  paid_amount?: number;
  payment_mode?: string;
  reference?: string | null;
  note?: string | null;
  lines: CreateSalesOrderLineRequest[];
};

/** POST /api/v1/admin/sales/orders/{id}/deliver */
export type DeliverSalesOrderRequest = {
  collected_amount?: number;
  payment_mode?: string;
  reference?: string | null;
  note?: string | null;
};

export type SalesOrdersQuery = {
  search?: string;
  order_type?: SalesOrderType | string;
  status?: string;
  payment_status?: string;
  from?: string;
  to?: string;
  delivery_boy_id?: number;
  /** Delivery-boy view: only my orders. */
  mine?: boolean;
  page?: number;
  page_size?: number;
};

// ---------- Accounting module ----------

export type AccountHeadDto = {
  id: number;
  code: string;
  name: string;
  under_group: string;
  parent_account_head_id: number | null;
  nature: string;        // "Asset" | "Liability" | "Income" | "Expense"
  report_type: string;   // "BalanceSheet" | "ProfitLoss" | "Trading"
  is_system_head: boolean;
  system_key: string | null;
  is_active: boolean;
};

export type CreateAccountHeadRequest = {
  code: string;
  name: string;
  under_group: string;
  parent_account_head_id?: number | null;
  nature: string;
  report_type: string;
  is_active?: boolean;
};

export type UpdateAccountHeadRequest = Partial<CreateAccountHeadRequest>;

export type VoucherLineDto = {
  account_head_id: number;
  account_head: string;
  debit: number;
  credit: number;
};

export type VoucherDto = {
  id: number;
  voucher_no: string;
  voucher_type: string;
  voucher_date: string;
  reference: string | null;
  narration: string | null;
  source_module: string | null;
  source_type: string | null;
  source_id: number | null;
  lines: VoucherLineDto[] | null;
};

export type CreateVoucherLineRequest = {
  account_head_id: number;
  debit: number;
  credit: number;
};

export type CreateVoucherRequest = {
  voucher_type: string;
  voucher_date: string;
  reference?: string;
  narration?: string;
  lines: CreateVoucherLineRequest[];
};

export type LedgerLineDto = {
  voucher_date: string;
  voucher_no: string;
  voucher_type: string;
  reference: string | null;
  narration: string | null;
  debit: number;
  credit: number;
  balance: number;
};

export type TrialBalanceRowDto = {
  account_head_id: number;
  code: string;
  name: string;
  under_group: string;
  nature: string;
  debit: number;
  credit: number;
  closing_balance: number;
  balance_type: string; // "Dr" | "Cr"
};

export type ProfitLossRowDto = {
  report_type: string;
  nature: string;
  entry_side: string; // "Debit" | "Credit"
  under_group: string;
  name: string;
  amount: number;
};

export type BalanceSheetRowDto = {
  nature: string;
  entry_side: string; // "Debit" | "Credit"
  under_group: string;
  name: string;
  amount: number;
};

// ---------- Contact Us ----------
export type ContactSubmitRequest = {
  name: string;
  email: string;
  topic: string;
  message: string;
};

export type ContactSubmitResponse = {
  id: number;
  status: string;
  submitted_at: string;
};

export type ContactEnquiryDto = {
  id: number;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: string;
  last_discussion: string | null;
  submitted_at: string;
};

export type UpdateEnquiryRequest = {
  status: string;
  last_discussion: string;
};

