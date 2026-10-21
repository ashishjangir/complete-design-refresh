// Admin Sales Orders API.
// Mounted at /api/v1/admin/sales/orders. Used only by Admin / SuperAdmin UIs.
import { api } from "./api";
import { toPaged } from "./api-helpers";
import type {
  Paged,
  SalesOrderDto,
  SalesOrderDetailDto,
  SalesOrdersQuery,
  CreateAdHocOrderRequest,
  DeliverSalesOrderRequest,
  SalesOrderPaymentDto,
  AddSalesOrderPaymentRequest,
} from "./api-types";

const BASE = "/api/v1/admin/sales/orders";



export const adminSalesOrdersApi = {
  list: async (q: SalesOrdersQuery = {}): Promise<Paged<SalesOrderDto>> =>
    toPaged<SalesOrderDto>(await api.get<unknown>(BASE, q)),

  get: (id: number) => api.get<SalesOrderDetailDto>(`${BASE}/${id}`),

  create: (body: CreateAdHocOrderRequest) =>
    api.post<SalesOrderDto>(BASE, body),

  deliver: (id: number, body: DeliverSalesOrderRequest = {}) =>
    api.post<SalesOrderDto>(`${BASE}/${id}/deliver`, body),

  cancel: (id: number, reason?: string) =>
    api.post<SalesOrderDto>(`${BASE}/${id}/cancel`, { reason: reason ?? null }),

  delete: (id: number) => api.del<unknown>(`${BASE}/${id}`),

  listPayments: (id: number) =>
    api.get<SalesOrderPaymentDto[]>(`${BASE}/${id}/payments`),

  addPayment: (id: number, body: AddSalesOrderPaymentRequest) =>
    api.post<SalesOrderPaymentDto>(`${BASE}/${id}/payments`, body),
};
