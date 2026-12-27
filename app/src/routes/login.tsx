import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { PagePending } from "../components/Load";
import { LoginDialog } from "../components/LoginDialog";

// Without a token this shows the login screen (AREDL goes to Discord here). Discord comes back here with one: the page finishes the
// sign-in, then goes home with the pop-up ("Logged in successfully", "Failed to get token", ...).
// The token comes after the # (AREDL: ?token=), so it never reaches server logs or other sites.
// ?method=other is an older link to the same screen.
export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): { method?: "other" } => (s.method === "other" ? { method: "other" } : {}),
  head: () => ({ meta: [{ title: "Login" }, { name: "description", content: "Login to the Timmylist through Discord" }] }),
  component: LoginCallback,
});

function LoginCallback() {
  const A = useAuth();
  const nav = useNavigate();
  const [back] = useState(() => { const m = typeof location === "undefined" ? null : /^#dt=([^&]+)&dn=([^&]*)/.exec(location.hash); return m && { token: m[1], name: m[2] }; });
  const completed = useRef(false);
  const toHome = useCallback(() => { nav({ to: "/", replace: true } as never); }, [nav]);
  const home = (showToast?: string) => nav({ to: "/", search: showToast ? { showToast } : {}, replace: true } as never);

  useEffect(() => {
    if (!back || completed.current || !A.ready) return;
    completed.current = true;
    history.replaceState(history.state, "", location.pathname);
    let name = ""; try { name = decodeURIComponent(back.name); } catch { /* keep empty */ }
    A.completeLogin(back.token, name).then(({ showToast }) => home(showToast)).catch(() => home("loginFailedUnknown"));
  }, [A.ready, back]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!back) return A.ready ? <LoginDialog page onClose={toHome} /> : <PagePending />;
  return <PagePending />;
}
