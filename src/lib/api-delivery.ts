// Delivery boy API client: today's view, stops, deliver/skip/reorder, history.
import { api } from "./api";
import { toPaged, toArray, getArray } from "./api-helpers";
import type {
  Paged,
  DeliveryTodayDto,
  StopDto,
  DeliverStopRequest,
  SkipStopRequest,
  DeliveryLogDto,
  ProductLookup,
  CustomerDto,
  CustomerStatementDto,
} from "./api-types";

export type DeliveryStopsQuery = {
  date?: string;
  route_id?: number;
  status?: string;
  /** When true, only return stops assigned to the current delivery boy. */
  mine?: boolean;
  /** Free-text search over customer name, customer code, product, address. */
  search?: string;
};

export type DeliveryHistoryQuery = {
  search?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number;
  page_size?: number;
};



export const deliveryApi = {
  today: () => api.get<DeliveryTodayDto>("/api/v1/deliveryboy/today"),

  listStops: async (q: DeliveryStopsQuery = {}): Promise<StopDto[]> => {
    const data = await api.get<unknown>("/api/v1/deliveryboy/stops", q);
    return toArray<StopDto>(data);
  },

  history: async (q: DeliveryHistoryQuery = {}): Promise<Paged<DeliveryLogDto>> => {
    const data = await api.get<unknown>("/api/v1/deliveryboy/history", q);
    return toPaged<DeliveryLogDto>(data);
  },

  listCustomers: async (q: DeliveryHistoryQuery = {}): Promise<Paged<CustomerDto>> => {
    const data = await api.get<unknown>("/api/v1/deliveryboy/customers", q);
    return toPaged<CustomerDto>(data);
  },

  customerStatement: (id: string, from?: string, to?: string) =>
    api.get<CustomerStatementDto>(
      `/api/v1/deliveryboy/customers/${id}/statement`,
      { from, to } as Record<string, string>,
    ),

  deliverStop: (id: number, body: DeliverStopRequest = {}) =>
    api.post<unknown>(`/api/v1/deliveryboy/stops/${id}/deliver`, body),

  skipStop: (id: number, body: SkipStopRequest = {}) =>
    api.post<unknown>(`/api/v1/deliveryboy/stops/${id}/skip`, body),

  reorderStop: (id: number, body: { new_seq: number }) =>
    api.post<unknown>(`/api/v1/deliveryboy/stops/${id}/reorder`, body),

  /** Active products lookup available to the delivery role. */
  productLookups: () => getArray<ProductLookup>("/api/v1/deliveryboy/lookups/products"),
};
