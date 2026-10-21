// SuperAdmin API: dashboard, tenants, subscription payments, reports.
import { api } from "./api";
import type {
  Paged,
  SuperAdminDashboardDto,
  TenantDto,
  CreateTenantRequest,
  UpdateTenantRequest,
  ExtendTenantRequest,
  SubscriptionPaymentDto,
  CreateSubscriptionPaymentRequest,
  RevenuePoint,
  ContactEnquiryDto,
  UpdateEnquiryRequest,
} from "./api-types";

export type FeatureFlagsRequest = {
  bulk_monthly_delivery_enabled?: boolean;
  delivery_boy_feature_enabled?: boolean;
};

export type TenantListQuery = {
  search?: string;
  status?: string;
  page?: number;
  page_size?: number;
};

export const superadminApi = {
  dashboard: () => api.get<SuperAdminDashboardDto>("/api/v1/superadmin/dashboard"),

  // Tenants
  listTenants: (q: TenantListQuery = {}) =>
    api.get<Paged<TenantDto>>("/api/v1/superadmin/tenants", q),
  getTenant: (id: number) => api.get<TenantDto>(`/api/v1/superadmin/tenants/${id}`),
  createTenant: (body: CreateTenantRequest) =>
    api.post<TenantDto>("/api/v1/superadmin/tenants", body),
  updateTenant: (id: number, body: UpdateTenantRequest) =>
    api.put<TenantDto>(`/api/v1/superadmin/tenants/${id}`, body),
  deleteTenant: (id: number) => api.del<unknown>(`/api/v1/superadmin/tenants/${id}`),
  activateTenant: (id: number) =>
    api.post<TenantDto>(`/api/v1/superadmin/tenants/${id}/activate`),
  suspendTenant: (id: number) =>
    api.post<TenantDto>(`/api/v1/superadmin/tenants/${id}/suspend`),
  extendTenant: (id: number, body: ExtendTenantRequest) =>
    api.post<TenantDto>(`/api/v1/superadmin/tenants/${id}/extend`, body),
  updateFeatureFlags: (id: number, body: FeatureFlagsRequest) =>
    api.post<TenantDto>(
      `/api/v1/superadmin/tenants/${id}/feature-flags`,
      body,
    ),

  // Subscription payments
  listSubscriptionPayments: (q: TenantListQuery = {}) =>
    api.get<Paged<SubscriptionPaymentDto>>("/api/v1/superadmin/subscription-payments", q),
  createSubscriptionPayment: (body: CreateSubscriptionPaymentRequest) =>
    api.post<SubscriptionPaymentDto>("/api/v1/superadmin/subscription-payments", body),

  // Contact enquiries
  listEnquiries: (q: { search?: string; status?: string; page?: number; page_size?: number } = {}) =>
    api.get<Paged<ContactEnquiryDto>>("/api/v1/superadmin/contact-enquiries", q),
  getEnquiry: (id: number) =>
    api.get<ContactEnquiryDto>(`/api/v1/superadmin/contact-enquiries/${id}`),
  updateEnquiry: (id: number, body: UpdateEnquiryRequest) =>
    api.put<ContactEnquiryDto>(`/api/v1/superadmin/contact-enquiries/${id}`, body),

  // Reports
  revenueReport: () => api.get<RevenuePoint[]>("/api/v1/superadmin/reports/revenue"),
  tenantsGrowthReport: () =>
    api.get<RevenuePoint[]>("/api/v1/superadmin/reports/tenants-growth"),
  planDistributionReport: () =>
    api.get<Array<{ plan: string; count: number; revenue?: number }>>(
      "/api/v1/superadmin/reports/plan-distribution",
    ),
};