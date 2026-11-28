import { useCallback, useState } from "react";

import { startOAuthLogin } from "@/constants/oauth";
import * as Api from "@/lib/_core/api";
import * as Auth from "@/lib/_core/auth";
import { trpc } from "@/lib/trpc";

export type Role = "user" | "reception" | "admin" | "owner";
export const isStaffRole = (role?: string | null) => role === "reception" || role === "admin" || role === "owner";
export const isAdminRole = (role?: string | null) => role === "admin" || role === "owner";

/** Signed-in user from the API (the server is the source of truth for the role). */
export function useAccount() {
  const me = trpc.auth.me.useQuery(undefined, { staleTime: 30_000, retry: false });
  const utils = trpc.useUtils();
  const [signInError, setSignInError] = useState<string | null>(null);
  const user = me.data ?? null;

  const signIn = useCallback(async () => {
    setSignInError(null);
    try {
      await startOAuthLogin();
    } catch {
      setSignInError("loginUnavailable");
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await Api.logout();
    } finally {
      await Auth.removeSessionToken();
      await Auth.clearUserInfo();
      await utils.invalidate();
    }
  }, [utils]);

  return {
    user,
    role: (user?.role ?? null) as Role | null,
    loading: me.isLoading,
    isStaff: isStaffRole(user?.role),
    isAdmin: isAdminRole(user?.role),
    signIn,
    signOut,
    signInError,
  };
}

/** The customer dashboard (session, dues, invoices, orders). Polls so staff actions show up without a reload. */
export function useDashboard(enabled: boolean, intervalMs = 15_000) {
  return trpc.workspace.me.useQuery(undefined, { enabled, refetchInterval: enabled ? intervalMs : false, retry: 1 });
}

export function useCatalog() {
  return trpc.workspace.catalog.useQuery(undefined, { staleTime: 60_000, refetchInterval: 60_000 });
}
