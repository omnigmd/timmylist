import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { PagePending } from "../components/Load";
import { LoginPage } from "../components/Login";
import { meta } from "../lib/meta";

// Without a token this shows the login screen (AREDL goes to Discord here). Discord comes back here with one: the page finishes the
// sign-in, then goes home with the pop-up ("Logged in successfully", "Failed to get token", ...).
// The token comes after the # (AREDL: ?token=), so it never reaches server logs or other sites.
// ?redirectTo= is the page to go back to after logging in here, like on /logout.
export const Route = createFileRoute("/login")({
  // anything else than a page of this site is overwritten with undefined, as the router keeps what validateSearch leaves out
  validateSearch: (s: Record<string, unknown>): { redirectTo?: string } => ({ redirectTo: typeof s.redirectTo === "string" && /^\/(?![/\\]|login)/.test(s.redirectTo) ? s.redirectTo : undefined }),
  head: () => ({ meta: meta({ title: "Login", description: "Login to the Timmylist through Discord" }) }),
  component: LoginCallback,
});

function LoginCallback() {
  const A = useAuth();
  const nav = useNavigate();
  const [back] = useState(() => { const m = typeof location === "undefined" ? null : /^#dt=([^&]+)&dn=([^&]*)/.exec(location.hash); return m && { token: m[1], name: m[2] }; });
  const completed = useRef(false);
  const { redirectTo = "/" } = Route.useSearch();
  const goBack = useCallback(() => { nav({ href: redirectTo, replace: true } as never); }, [nav, redirectTo]);
  const home = (showToast?: string) => nav({ to: "/", search: showToast ? { showToast } : {}, replace: true } as never);

  useEffect(() => {
    if (!back || completed.current || !A.ready) return;
    completed.current = true;
    history.replaceState(history.state, "", location.pathname);
    let name = ""; try { name = decodeURIComponent(back.name); } catch { /* keep empty */ }
    A.completeLogin(back.token, name).then(({ showToast }) => home(showToast)).catch(() => home("loginFailedUnknown"));
  }, [A.ready, back]); // eslint-disable-line react-hooks/exhaustive-deps

  return back || !A.ready ? <PagePending /> : <LoginPage onDone={goBack} />;
}
