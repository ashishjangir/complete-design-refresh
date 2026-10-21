import { api } from "./api";
import type { Paged } from "./api-types";

export function toPaged<T>(data: unknown, fallbackPageSize = 20): Paged<T> {
  if (Array.isArray(data)) {
    return { items: data as T[], total: data.length, page: 1, page_size: data.length || fallbackPageSize };
  }
  const obj = (data ?? {}) as Partial<Paged<T>> & Record<string, unknown>;
  const items = (obj.items as T[] | null | undefined) ?? null;
  return {
    items: items ?? [],
    total: typeof obj.total === "number" ? obj.total : items?.length ?? 0,
    page: typeof obj.page === "number" ? obj.page : 1,
    page_size: typeof obj.page_size === "number" ? obj.page_size : (items?.length ?? fallbackPageSize),
  };
}

export function toArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const obj = (data ?? {}) as { items?: T[] | null };
  return Array.isArray(obj.items) ? obj.items : [];
}

export async function getArray<T>(path: string, q?: unknown): Promise<T[]> {
  return toArray<T>(await api.get<unknown>(path, q as any));
}
