import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { PagePending } from "../components/Load";
import { LoginDialog } from "../components/LoginDialog";

// AREDL's /login. Without a token it sends you to Discord. Discord comes back here with one: the page finishes the
// sign-in, then goes home with the pop-up ("Logged in successfully", "Failed to get token", ...).
// The token comes after the # (AREDL: ?token=), so it never reaches server logs or other sites.
// ?method=other keeps the older Google and username accounts able to log in; AREDL only has Discord.
export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): { method?: "other" } => (s.method === "other" ? { method: "other" } : {}),
  head: () => ({ meta: [{ title: "Login" }, { name: "description", content: "Login to the Timmylist through Discord" }] }),
  component: LoginCallback,
});

function LoginCallback() {
  const A = useAuth();
  const nav = useNavigate();
  const { method } = Route.useSearch();
  const [back] = useState(() => { const m = typeof location === "undefined" ? null : /^#dt=([^&]+)&dn=([^&]*)/.exec(location.hash); return m && { token: m[1], name: m[2] }; });
  const completed = useRef(false);
  const home = (showToast?: string) => nav({ to: "/", search: showToast ? { showToast } : {}, replace: true } as never);

  useEffect(() => {
    if (method || completed.current) return;
    if (!back) { completed.current = true; location.replace("/api/discord-auth"); return; }
    if (!A.ready) return;
    completed.current = true;
    history.replaceState(history.state, "", location.pathname);
    let name = ""; try { name = decodeURIComponent(back.name); } catch { /* keep empty */ }
    A.completeLogin(back.token, name).then(({ showToast }) => home(showToast)).catch(() => home("loginFailedUnknown"));
  }, [A.ready, back, method]); // eslint-disable-line react-hooks/exhaustive-deps

  if (method) return A.ready ? <LoginDialog onClose={() => home()} /> : <PagePending />;
  return <PagePending />;
}
