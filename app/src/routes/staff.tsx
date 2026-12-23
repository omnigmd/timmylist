import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { LoginDialog } from "../components/LoginDialog";

// The staff (admin) panel. Its review, records, levels, packs, badges and backup tools still run from the classic
// site's code (same accounts, same database), shown here inside the new layout without the old header and footer.
export const Route = createFileRoute("/staff")({ head: () => ({ meta: [{ title: "Staff" }] }), component: Staff });

const HIDE = `header,#nav,footer,#foot,#h12ft,.h9bg,.fedge,.fglow,.fgrid{display:none!important}html,body{background:transparent!important}main#app{margin-top:0!important}`;

function Staff() {
  const A = useAuth();
  const [login, setLogin] = useState(false);
  const ref = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(900);
  useEffect(() => {
    const f = ref.current; if (!f) return;
    const style = () => { try { const d = f.contentDocument; if (d && !d.getElementById("v3staff")) { const s = d.createElement("style"); s.id = "v3staff"; s.textContent = HIDE; d.head.appendChild(s); } setH(Math.max(700, window.innerHeight - 140)); } catch { /* other origin */ } };
    f.addEventListener("load", style);
    return () => f.removeEventListener("load", style);
  }, [A.isAdmin]);
  if (!A.ready) return <div className="p-8 text-center text-secondary-light">Loading…</div>;
  if (!A.user || !A.profile) return (
    <div className="bg-background-dark rounded-xl p-8 text-center">
      <h1 className="text-3xl font-bold text-secondary-foreground mb-4">Staff</h1>
      <p className="text-secondary-light mb-6">Log in with a staff account to open the staff panel.</p>
      <button type="button" className="inline-flex h-10 px-4 items-center rounded-md bg-primary text-primary-foreground hover:bg-accent" onClick={() => setLogin(true)}>LOGIN</button>
      {login && <LoginDialog onClose={() => setLogin(false)} />}
    </div>
  );
  if (!A.isAdmin) return <div className="bg-background-dark rounded-xl p-8 text-center"><h1 className="text-3xl font-bold text-secondary-foreground mb-2">Staff</h1><p className="text-secondary-light">This page is only for the list staff.</p></div>;
  return <iframe ref={ref} title="Staff panel" src="/classic#/admin" className="w-full rounded-xl bg-background-dark" style={{ height: h, border: 0 }} />;
}
