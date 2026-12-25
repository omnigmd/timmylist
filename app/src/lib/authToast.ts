// AREDL's sign-in pop-ups: pages send you to "/?showToast=<key>" and the home page shows the message, then drops the
// key from the address. Keys, wording and success/error types are AREDL's own.
import { useEffect } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "./auth";
import { toast } from "../components/Toaster";

export const AUTH_TOASTS: Record<string, { message: string; type: "success" | "error" }> = {
  loginSuccess: { message: "Logged in successfully", type: "success" },
  logoutSuccess: { message: "You have been logged out", type: "success" },
  logoutSessionExpired: { message: "Your session has expired, please log in again", type: "error" },
  authRequired: { message: "You must be logged in to access this page", type: "error" },
  accountDeleted: { message: "Your account has been deleted successfully", type: "success" },
  loginFailedToken: { message: "Failed to get token", type: "error" },
  loginFailedUser: { message: "Failed to fetch user data", type: "error" },
  loginFailedUnknown: { message: "An unknown error occurred during login", type: "error" },
  authRefreshFailedToken: { message: "Failed to refresh token", type: "error" },
  authRefreshFailedUser: { message: "Failed to fetch user data", type: "error" },
  tokenInvalidated: { message: "Your token has been invalidated, please log in again", type: "error" },
  insufficientPermissions: { message: "You do not have sufficient permissions to perform this action", type: "error" },
};

/** Shows the pop-up for ?showToast=<key> (any page), then takes it out of the address. */
export function useShowToastParam() {
  const nav = useNavigate();
  const search = useRouterState({ select: (s) => s.location.search as Record<string, unknown> });
  const key = typeof search.showToast === "string" ? search.showToast : "";
  useEffect(() => {
    if (!key) return;
    const t = AUTH_TOASTS[key];
    if (t) toast(t.message, t.type === "error");
    nav({ to: ".", search: (old: Record<string, unknown>) => { const o = { ...old }; delete o.showToast; return o; }, replace: true } as never);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** AREDL's protected pages (settings, clan, staff): without an account you go home with "You must be logged in…";
 *  staff pages also need staff rights ("You do not have sufficient permissions…"). Returns true once allowed. */
export function useRequireAuth(staff = false): boolean {
  const A = useAuth();
  const nav = useNavigate();
  const out = A.ready && (!A.user || !A.profile);
  const denied = A.ready && !out && staff && !A.isAdmin;
  useEffect(() => {
    if (out) nav({ to: "/", search: { showToast: "authRequired" } } as never);
    else if (denied) nav({ to: "/", search: { showToast: "insufficientPermissions" } } as never);
  }, [out, denied]); // eslint-disable-line react-hooks/exhaustive-deps
  return A.ready && !out && !denied;
}

/** AREDL's logout: sign out, go home, "You have been logged out". */
export function useLogout() {
  const A = useAuth();
  const nav = useNavigate();
  return async () => { await A.signOut(); nav({ to: "/", search: { showToast: "logoutSuccess" } } as never); };
}
