import { PagePending } from "../components/Load";
import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { useRequireAuth } from "../lib/authToast";
import { meta } from "../lib/meta";

// The staff (admin) panel. Its review, records, levels, packs, badges and backup tools still run from the classic
// site's code (same accounts, same database), shown here inside the new layout without the old header and footer.
export const Route = createFileRoute("/staff")({ head: () => ({ meta: [...meta({ title: "Staff" }), { name: "robots", content: "noindex" }] }), component: Staff });

const HIDE = `header,#nav,footer,#foot,#h12ft,.h9bg,.fedge,.fglow,.fgrid{display:none!important}html,body{background:transparent!important}main#app{margin-top:0!important}`;

function Staff() {
  const A = useAuth();
  // AREDL: staff pages need an account with staff rights, otherwise you are sent home with its message
  const allowed = useRequireAuth(true);
  const ref = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(900);
  useEffect(() => {
    const f = ref.current; if (!f) return;
    const style = () => { try { const d = f.contentDocument; if (d && !d.getElementById("v3staff")) { const s = d.createElement("style"); s.id = "v3staff"; s.textContent = HIDE; d.head.appendChild(s); } setH(Math.max(700, window.innerHeight - 140)); } catch { /* other origin */ } };
    f.addEventListener("load", style);
    return () => f.removeEventListener("load", style);
  }, [A.isAdmin]);
  if (!allowed) return <PagePending />;
  return <iframe ref={ref} title="Staff panel" src="/classic#/admin" className="w-full rounded-xl bg-background-dark" style={{ height: h, border: 0 }} />;
}
