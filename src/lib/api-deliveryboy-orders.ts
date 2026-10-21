// DeliveryBoy Sales Orders API.
// Mounted at /api/v1/deliveryboy/orders. Used only by the DeliveryBoy UI.
// Capabilities are intentionally narrow: list assigned orders, view detail,
// mark delivered. Create / update / cancel live on the admin module.
import { api } from "./api";
import { toPaged } from "./api-helpers";
import type {
  Paged,
  SalesOrderDto,
  SalesOrderDetailDto,
  SalesOrdersQuery,
  DeliverSalesOrderRequest,
  SalesOrderPaymentDto,
  AddSalesOrderPaymentRequest,
} from "./api-types";

const BASE = "/api/v1/deliveryboy/orders";



export const deliveryBoyOrdersApi = {
  list: async (q: SalesOrdersQuery = {}): Promise<Paged<SalesOrderDto>> =>
    toPaged<SalesOrderDto>(await api.get<unknown>(BASE, q)),

  get: (id: number) => api.get<SalesOrderDetailDto>(`${BASE}/${id}`),

  deliver: (id: number, body: DeliverSalesOrderRequest = {}) =>
    api.post<SalesOrderDto>(`${BASE}/${id}/deliver`, body),

  listPayments: (id: number) =>
    api.get<SalesOrderPaymentDto[]>(`${BASE}/${id}/payments`),

  addPayment: (id: number, body: AddSalesOrderPaymentRequest) =>
    api.post<SalesOrderPaymentDto>(`${BASE}/${id}/payments`, body),
};
