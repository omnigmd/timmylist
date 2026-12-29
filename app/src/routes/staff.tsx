import { useEffect, useRef, useState } from "react";
import { Link, Navigate, Outlet, createFileRoute, useNavigate, useRouterState, type LinkProps } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { cn } from "../lib/cn";
import { useRequireAuth } from "../lib/authToast";
import { meta } from "../lib/meta";
import { get, levelPrefix, type Level } from "../lib/api";
import { useQuery } from "@tanstack/react-query";
import { useScope, useStaff, useUsers, type ClanRef } from "../lib/staff";
import { PagePending } from "../components/Load";
import { NAV, type PanelPage, type StaffHome } from "../components/staff/nav";
import { AVATAR_DEFAULT, avatarUrl } from "../lib/avatar";
import { SearchBar } from "../components/aredl";
import { ScrollArea } from "../components/ui/scroll";
import { Separator } from "../components/ui/separator";
import { Button } from "../components/ui/button";

// The admin panel: one page with everything the staff can do. The bar on the left has AREDL's staff pages (in the order of its STAFF
// menu) and the Timmylist's own ones; each page itself is AREDL's (built from the code of its staff pages).
export const Route = createFileRoute("/staff")({ head: () => ({ meta: [...meta({ title: "Staff" }), { name: "robots", content: "noindex" }] }), component: Staff });

function Staff() {
  const allowed = useRequireAuth(true), { hasScope } = useScope(), path = useRouterState({ select: (s) => s.location.pathname });
  if (!allowed) return <PagePending />;
  const page = NAV.find((n) => n !== "line" && path.startsWith(n.to)) as PanelPage | undefined;
  return (
    <div className="flex flex-col lg:flex-row gap-3">
      <SideBar />
      <div className="flex-1 min-w-0 lg:max-[1399px]:[&_td]:px-1.5 lg:max-[1399px]:[&_th]:px-1.5">{page && !page.need.some(hasScope) ? <Navigate to="/staff" replace /> : <Outlet />}</div>
    </div>
  );
}

function SideBar() {
  const { hasScope } = useScope(), path = useRouterState({ select: (s) => s.location.pathname }), home = useStaff<StaffHome>("adGetHome");
  const [open, setOpen] = useState(false);
  const nav = NAV.filter((n) => n === "line" || n.need.some(hasScope)).filter((n, i, all) => n !== "line" || (i > 0 && i < all.length - 1 && all[i + 1] !== "line"));
  const here = nav.find((n) => n !== "line" && path.startsWith(n.to)) as PanelPage | undefined;
  const links = (
    <nav className="flex flex-col gap-1 text-secondary-light font-semibold uppercase" aria-label="Admin panel">
      {nav.map((n, i) => n === "line" ? <Separator key={i} className="my-1" /> : (
        <Button key={n.to} asChild variant="ghost" className={cn("w-full justify-between text-base font-semibold hover:scale-100", n === here ? "text-primary-foreground bg-primary hover:bg-primary hover:text-primary-foreground" : "text-secondary-light")}>
          <Link to={n.to as "/"} onClick={() => setOpen(false)} preload="intent" preloadDelay={200}>
            {n.label}{n.count && !!home.data?.counts[n.count] && <span className={cn("text-sm", n === here ? "text-primary-foreground" : "text-secondary-foreground")}>{home.data.counts[n.count]}</span>}
          </Link>
        </Button>
      ))}
    </nav>
  );
  return (
    <aside className="lg:w-56 shrink-0 bg-background-dark rounded-2xl py-4 flex flex-col lg:h-[calc(100vh-118px)]">
      <div className="px-3">
        <h1 className="hidden lg:block text-secondary-foreground text-2xl font-bold mb-3">Admin panel</h1>
        <PanelSearch />
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="lg:hidden mt-3 flex w-full items-center justify-between rounded-md bg-primary text-primary-foreground font-semibold uppercase px-4 h-10 cursor-pointer">
          {here?.label || "Admin panel"}<ChevronDown className={cn("size-5 transition-transform duration-200", open && "rotate-180")} />
        </button>
      </div>
      <div className={cn("mt-3 min-h-0 flex-1 lg:flex lg:flex-col", !open && "hidden")}><ScrollArea className="flex-1">{links}</ScrollArea></div>
    </aside>
  );
}

type Hit = { key: string; label: string; sub: string; img?: string; to: LinkProps };
/** finds pages of the panel, levels, users and clans; the results drop down under the bar */
function PanelSearch() {
  const [q, setQ] = useState(""), [open, setOpen] = useState(false), [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null), nav = useNavigate();
  const { hasScope } = useScope(), t = q.trim().toLowerCase();
  const levels = useQuery({ queryKey: ["staff", "levels"], queryFn: () => get<Level[]>("/levels"), staleTime: 60_000, enabled: open && !!t }).data || [];
  const users = useUsers(open && !!t && (hasScope("user_modify") || hasScope("user_ban"))).data?.users || [], clans = useStaff<{ clans: ClanRef[] }>("adGetClans", {}, open && !!t && hasScope("clan_modify")).data?.clans || [];
  const may = (to: string) => NAV.some((n) => n !== "line" && n.to === to && n.need.some(hasScope));
  const hits: Hit[] = !t ? [] : [
    ...NAV.flatMap((n) => (n !== "line" && n.need.some(hasScope) && n.label.toLowerCase().includes(t) ? [{ key: n.to, label: n.label, sub: "Page", to: { to: n.to } as LinkProps }] : [])),
    ...(may("/staff/levels") ? levels.filter((l) => !l.upcoming && (l.name.toLowerCase().includes(t) || "#" + l.position === t || String(l.id) === t)).slice(0, 6).map((l) => ({ key: "l" + l.id, label: levelPrefix(l) + l.name, sub: "Level", img: l.thumbnail || undefined, to: { to: "/staff/levels", search: { ...(l.platformer ? { list: "platformer" } : {}), edit: l.id } } as unknown as LinkProps })) : []),
    ...users.filter((u) => u.name.toLowerCase().includes(t) || (u.username || "").toLowerCase().includes(t)).slice(0, 6).map((u) => ({ key: "u" + u.name, label: u.name, sub: "User", img: avatarUrl(u.name), to: { to: "/profile/user/$name", params: { name: u.name } } as unknown as LinkProps })),
    ...clans.filter((c) => (c.tag + " " + c.name).toLowerCase().includes(t)).slice(0, 4).map((c) => ({ key: "c" + c.id, label: "[" + c.tag + "] " + c.name, sub: "Clan", to: { to: "/profile/clan/$tag", params: { tag: c.tag } } as unknown as LinkProps })),
  ];
  const go = (h: Hit) => { setOpen(false); setQ(""); nav(h.to as never); };
  useEffect(() => { setAt(0); }, [t]);
  useEffect(() => {
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); box.current?.querySelector("input")?.focus(); } };
    document.addEventListener("mousedown", out); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", key); };
  }, []);
  const show = open && !!t;
  return (
    <div ref={box} className="relative" onFocus={() => setOpen(true)} onKeyDown={(e) => {
      if (e.key === "Escape") { setOpen(false); (document.activeElement as HTMLElement)?.blur(); return; }
      if (!show || !hits.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((at + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length); }
      if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); go(hits[at] || hits[0]); }
    }}>
      <SearchBar value={q} onChange={(v) => { setQ(v); setOpen(true); }} className="gap-2" inputClassName="p-1 text-base" />
      {show && (
        <div className="absolute left-0 top-full z-40 mt-1 min-w-full max-w-[92vw] lg:w-md max-h-[60vh] overflow-y-auto border p-1 shadow-xl rounded-xl font-medium bg-background-light animate-in fade-in-0 zoom-in-95 slide-in-from-top-2">
          {hits.length ? hits.map((h, i) => (
            <button key={h.key} type="button" onMouseEnter={() => setAt(i)} onClick={() => go(h)} className={cn("flex w-full items-center gap-3 rounded-sm px-2 py-1.5 text-left cursor-pointer transition-colors", i === at ? "bg-primary text-primary-foreground" : "text-secondary-light")}>
              {h.img && <img src={h.img} alt="" onError={(e) => { if (h.sub === "User") e.currentTarget.src = AVATAR_DEFAULT; }} className={cn("h-8 object-cover rounded-sm shrink-0", h.sub === "User" ? "w-8 rounded-full" : "w-14")} />}
              <p className="min-w-0 flex-1 truncate text-lg">{h.label}</p><p className="text-xs shrink-0 opacity-70">{h.sub}</p>
            </button>
          )) : <p className="px-2 py-1.5 text-secondary-light">No results</p>}
        </div>
      )}
    </div>
  );
}
