import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  loadAuth, saveAuth, clearAuth, loginApi, logoutApi, signupAdminApi,
  setUnauthorizedHandler, setTrialExpiredHandler,
} from "@/lib/api";
import type { AdminSignupRequest, UserProfile } from "@/lib/api-types";

export type Role = "SuperAdmin" | "Admin" | "DeliveryBoy" | string;

export type AuthState = {
  isAuthenticated: boolean;
  user: UserProfile | null;
  role: Role | null;
  ready: boolean;
  /** Set when a delivery-boy endpoint returns 403 trial_expired. */
  trialExpired: boolean;
  trialExpiredMessage: string | null;
  clearTrialExpired: () => void;
  login: (mobile: string, password: string) => Promise<UserProfile>;
  signupAdmin: (req: AdminSignupRequest) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshFromStorage: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [trialExpiredMessage, setTrialExpiredMessage] = useState<string | null>(null);

  const refreshFromStorage = useCallback(() => {
    const snap = loadAuth();
    setUser(snap?.user ?? null);
  }, []);

  useEffect(() => {
    refreshFromStorage();
    setReady(true);
    // sign-out across tabs
    const onStorage = (e: StorageEvent) => {
      if (e.key === "pw_auth_token") refreshFromStorage();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [refreshFromStorage]);

  // Hard sign-out on 401 from API client
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuth();
      setUser(null);
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
      }
    });
    setTrialExpiredHandler((info) => setTrialExpiredMessage(info.message));
    return () => {
      setUnauthorizedHandler(null);
      setTrialExpiredHandler(null);
    };
  }, []);

  const clearTrialExpired = useCallback(() => setTrialExpiredMessage(null), []);

  const login = useCallback(async (mobile: string, password: string) => {
    const data = await loginApi(mobile, password);
    saveAuth({ token: data.token, refresh: data.refresh_token, user: data.user });
    setUser(data.user);
    setTrialExpiredMessage(null);
    return data.user;
  }, []);

  const signupAdmin = useCallback(async (req: AdminSignupRequest) => {
    const data = await signupAdminApi(req);
    saveAuth({ token: data.token, refresh: data.refresh_token, user: data.user });
    setUser(data.user);
    setTrialExpiredMessage(null);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutApi();
    setUser(null);
    setTrialExpiredMessage(null);
  }, []);

  const value = useMemo<AuthState>(() => ({
    isAuthenticated: !!user,
    user,
    role: user?.role ?? null,
    ready,
    trialExpired: !!trialExpiredMessage,
    trialExpiredMessage,
    clearTrialExpired,
    login,
    signupAdmin,
    logout,
    refreshFromStorage,
  }), [user, ready, trialExpiredMessage, clearTrialExpired, login, signupAdmin, logout, refreshFromStorage]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

export function defaultRoutePath(role: Role | null | undefined): "/login" | "/admin" | "/superadmin" | "/delivery" {
  switch (role) {
    case "SuperAdmin": return "/superadmin";
    case "Admin": return "/admin";
    case "DeliveryBoy": return "/delivery";
    default: return "/login";
  }
}
