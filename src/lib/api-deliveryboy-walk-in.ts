// DeliveryBoy Walk-In API.
// Mounted at /api/v1/deliveryboy/walk-in. Lets a delivery boy record an
// instant cash sale in the field without touching admin endpoints.
import { api } from "./api";
import type { SalesOrderDto, CreateWalkInSaleRequest } from "./api-types";

const PATH = "/api/v1/deliveryboy/walk-in";

export const deliveryBoyWalkInApi = {
  create: (body: CreateWalkInSaleRequest) => api.post<SalesOrderDto>(PATH, body),
};
