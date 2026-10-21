import { api } from "./api";
export type OutstandingStatus = "owing" | "advance" | "all" | "settled";
export type OutstandingCustomer = {
  customer_id: number;
  customer_code: string;
  customer_name: string;
  phone: string | null;
  area: string | null;
  route_id: number | null;
  route: string | null;
  closing_balance: number;
  outstanding: number;
  advance: number;
  status: "Owing" | "Advance" | "Settled";
};
export type OutstandingReportDto = {
  summary: {
    total_outstanding: number;
    total_advance: number;
    total_customers: number;
    owing_customers: number;
    advance_customers: number;
    settled_customers: number;
  };
  items: OutstandingCustomer[];
  total: number;
  page: number;
  page_size: number;
};
export function getOutstandingReport(
  query: {
    status: OutstandingStatus;
    search?: string;
    route_id?: number;
    page: number;
    page_size: number;
  },
  signal?: AbortSignal,
) {
  return api.get<OutstandingReportDto>("/api/v1/admin/reports/outstanding", query, signal);
}
