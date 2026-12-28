import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { PagePending } from "../components/Load";
import { meta } from "../lib/meta";

// AREDL's /logout: signs you out, then goes to ?redirectTo (or the home page) with its "You have been logged out" pop-up
export const Route = createFileRoute("/logout")({
  validateSearch: (s: Record<string, unknown>) => ({ redirectTo: typeof s.redirectTo === "string" ? s.redirectTo : undefined, showToast: typeof s.showToast === "string" ? s.showToast : undefined }),
  head: () => ({ meta: meta({ title: "Logout", description: "Logout from your Timmylist account" }) }),
  component: Logout,
});

function Logout() {
  const A = useAuth();
  const nav = useNavigate();
  const { redirectTo, showToast } = Route.useSearch();
  useEffect(() => {
    if (!A.ready) return;
    (async () => {
      if (A.user) await A.signOut();
      const to = redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//") ? redirectTo : "/";
      nav({ to, search: { showToast: showToast || "logoutSuccess" }, replace: true } as never);
    })();
  }, [A.ready]);
  return <PagePending />;
}
