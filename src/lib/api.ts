// Tiny typed fetch client for SipTrack backend with JWT auth + automatic refresh.
import type { AdminSignupRequest, ApiResponse, LoginResponse } from "./api-types";

export const API_BASE_URL = "https://api.siptrack.in";

const TOKEN_KEY = "pw_auth_token";
const REFRESH_KEY = "pw_auth_refresh";
const USER_KEY = "pw_auth_user";

export type AuthSnapshot = {
  token: string;
  refresh: string;
  user: LoginResponse["user"];
};

// ----- Storage -----
function safeLocalStorage(): Storage | null {
  try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; }
}

export function loadAuth(): AuthSnapshot | null {
  const ls = safeLocalStorage();
  if (!ls) return null;
  const token = ls.getItem(TOKEN_KEY);
  const refresh = ls.getItem(REFRESH_KEY);
  const userRaw = ls.getItem(USER_KEY);
  if (!token || !refresh || !userRaw) return null;
  try { return { token, refresh, user: JSON.parse(userRaw) }; } catch { return null; }
}

export function saveAuth(snap: AuthSnapshot) {
  const ls = safeLocalStorage();
  if (!ls) return;
  ls.setItem(TOKEN_KEY, snap.token);
  ls.setItem(REFRESH_KEY, snap.refresh);
  ls.setItem(USER_KEY, JSON.stringify(snap.user));
}

export function clearAuth() {
  const ls = safeLocalStorage();
  if (!ls) return;
  ls.removeItem(TOKEN_KEY);
  ls.removeItem(REFRESH_KEY);
  ls.removeItem(USER_KEY);
}

// ----- Errors -----
export class ApiClientError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// ----- Refresh handling -----
let refreshing: Promise<string | null> | null = null;
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

// Global handler for delivery-boy "trial_expired" 403 responses.
// Lets the UI show a blocked-state banner without forcing logout.
export type TrialExpiredInfo = { message: string; path: string };
let onTrialExpired: ((info: TrialExpiredInfo) => void) | null = null;
export function setTrialExpiredHandler(fn: ((info: TrialExpiredInfo) => void) | null) {
  onTrialExpired = fn;
}

/** Normalize the `error` envelope field — the backend returns either an
 *  ApiError object or a bare string code (e.g. "trial_expired"). */
function readErrorCode(env: Partial<ApiResponse<unknown>> | null | undefined): string | undefined {
  const e = env?.error as unknown;
  if (typeof e === "string") return e;
  if (e && typeof e === "object" && "code" in e) {
    const code = (e as { code?: string | null }).code;
    return code ?? undefined;
  }
  return undefined;
}
function readErrorMessage(env: Partial<ApiResponse<unknown>> | null | undefined): string | undefined {
  const e = env?.error as unknown;
  if (e && typeof e === "object" && "message" in e) {
    const msg = (e as { message?: string | null }).message;
    if (msg) return msg;
  }
  return env?.message ?? undefined;
}

async function refreshToken(): Promise<string | null> {
  if (refreshing) return refreshing;
  const auth = loadAuth();
  if (!auth) return null;
  refreshing = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${auth.refresh}`,
        },
        body: JSON.stringify({ refresh_token: auth.refresh }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as ApiResponse<LoginResponse>;
      if (!json.success || !json.data) return null;
      saveAuth({ token: json.data.token, refresh: json.data.refresh_token, user: json.data.user });
      return json.data.token;
    } catch {
      return null;
    } finally {
      // release after microtask to coalesce
      setTimeout(() => { refreshing = null; }, 0);
    }
  })();
  return refreshing;
}

// ----- Core fetch -----
type ReqInit = {
  signal?: AbortSignal;
  method?: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  // raw return: don't unwrap ApiResponse
  raw?: boolean;
};

function buildUrl(path: string, query?: ReqInit["query"]): string {
  const url = new URL(path.startsWith("http") ? path : API_BASE_URL + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === "") continue;
      url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

async function rawFetch(path: string, init: ReqInit, attempt = 0): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init.headers ?? {}),
  };
  if (init.body !== undefined && !(init.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (!init.skipAuth) {
    const auth = loadAuth();
    if (auth?.token) headers.Authorization = `Bearer ${auth.token}`;
  }
  const res = await fetch(buildUrl(path, init.query), {
    signal: init.signal,
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined
      ? undefined
      : init.body instanceof FormData
        ? init.body
        : JSON.stringify(init.body),
  });
  if (res.status === 401 && !init.skipAuth && attempt === 0) {
    const newToken = await refreshToken();
    if (newToken) return rawFetch(path, init, 1);
    if (onUnauthorized) onUnauthorized();
  }
  return res;
}

function maybeFireTrialExpired(
  path: string,
  status: number,
  env: Partial<ApiResponse<unknown>> | null,
) {
  if (status !== 403) return;
  const code = readErrorCode(env);
  if (code !== "trial_expired") return;
  // Only fire for delivery-boy endpoints (admin should still work normally).
  if (!path.includes("/deliveryboy/")) return;
  if (onTrialExpired) {
    onTrialExpired({
      message:
        readErrorMessage(env) ??
        "Your trial has expired. Delivery operations are temporarily unavailable.",
      path,
    });
  }
}

export async function apiFetch<T>(path: string, init: ReqInit = {}): Promise<T> {
  const res = await rawFetch(path, init);
  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try { json = JSON.parse(text); } catch { /* leave null */ }
  }

  if (!res.ok) {
    const env = json as Partial<ApiResponse<unknown>> | null;
    maybeFireTrialExpired(path, res.status, env);
    const msg = readErrorMessage(env) ?? `Request failed (${res.status})`;
    const errObj = env?.error as { details?: unknown } | string | null | undefined;
    const details = errObj && typeof errObj === "object" ? errObj.details : undefined;
    throw new ApiClientError(msg, res.status, readErrorCode(env), details);
  }

  if (init.raw) return json as T;

  const env = json as ApiResponse<T> | null;
  if (env && typeof env === "object" && "success" in env) {
    if (!env.success) {
      maybeFireTrialExpired(path, res.status, env as Partial<ApiResponse<unknown>>);
      const errObj = (env as Partial<ApiResponse<unknown>>).error as
        | { details?: unknown }
        | string
        | null
        | undefined;
      const details = errObj && typeof errObj === "object" ? errObj.details : undefined;
      throw new ApiClientError(
        readErrorMessage(env) ?? "Request failed",
        res.status,
        readErrorCode(env),
        details,
      );
    }
    return (env.data as T);
  }
  return json as T;
}

// Convenience verbs
export const api = {
  get<T>(path: string, query?: ReqInit["query"], signal?: AbortSignal) { return apiFetch<T>(path, { method: "GET", query, signal }); },
  post<T>(path: string, body?: unknown, query?: ReqInit["query"]) { return apiFetch<T>(path, { method: "POST", body, query }); },
  put<T>(path: string, body?: unknown) { return apiFetch<T>(path, { method: "PUT", body }); },
  del<T>(path: string) { return apiFetch<T>(path, { method: "DELETE" }); },
};

// Login (skips auth header, returns inner data)
export async function loginApi(mobile: string, password: string): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/api/v1/auth/login", {
    method: "POST",
    body: { mobile, password },
    skipAuth: true,
  });
}

// Admin self-signup. Response shape mirrors login (token + refresh + user).
export async function signupAdminApi(body: AdminSignupRequest): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/api/v1/auth/admin-signup", {
    method: "POST",
    body,
    skipAuth: true,
  });
}

export async function logoutApi(): Promise<void> {
  try { await apiFetch<unknown>("/api/v1/auth/logout", { method: "POST" }); } catch { /* noop */ }
  clearAuth();
}

export async function forgotPasswordApi(mobile: string): Promise<void> {
  await apiFetch<unknown>("/api/v1/auth/forgot-password", {
    method: "POST",
    body: { mobile },
    skipAuth: true,
  });
}

// Public contact-us submission (no auth required)
export async function contactUsApi(body: {
  name: string;
  email: string;
  topic: string;
  message: string;
}): Promise<{ id: number; status: string; submitted_at: string }> {
  return apiFetch("/api/v1/contact-us", {
    method: "POST",
    body,
    skipAuth: true,
  });
}
