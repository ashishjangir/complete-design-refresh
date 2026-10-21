// Admin Walk-In API.
// Mounted at /api/v1/admin/sales/walk-in. Walk-in is intentionally kept in its
// own module so it doesn't get mixed with the broader Sales Orders flow.
import { api } from "./api";
import type { SalesOrderDto, CreateWalkInSaleRequest } from "./api-types";

const PATH = "/api/v1/admin/sales/walk-in";

export const adminWalkInApi = {
  create: (body: CreateWalkInSaleRequest) => api.post<SalesOrderDto>(PATH, body),
};
