import { ScrollArea } from "./ui/scroll";
import { Separator } from "./ui/separator";
import { Button } from "./ui/button";
import { useEffect, useState } from "react";
import { Link, useRouterState, type LinkProps } from "@tanstack/react-router";
import { ChevronDown, Menu } from "lucide-react";
import { cn } from "../lib/cn";
import { Collapsible, NavigationMenu } from "radix-ui";
import { Dropdown, MenuItem, MenuSep, NAV_CONTENT } from "./Menu";
import { DiscordIcon } from "./icons";
import { useAuth } from "../lib/auth";
import { Logo } from "./Logo";
import { AVATAR_DEFAULT, avatarUrl } from "../lib/avatar";
import { Bell } from "lucide-react";
import { get, type Level } from "../lib/api";
import { setStaffMode, useStaffMode } from "../lib/staffMode";
import { Toggle } from "./SettingsDialog";

// AREDL's navigation: links, and groups of links with separators (CHALLENGES/GAMES, STAFF)
type Leaf = { type: "link"; label: string; to: LinkProps; staff?: boolean };
type Group = { type: "group"; label: string; items: (Leaf | { type: "separator"; key: string })[] };
const NAV: (Leaf | Group)[] = [
  { type: "link", label: "TIMMY LIST", to: { to: "/list" } },
  { type: "link", label: "LEADERBOARD", to: { to: "/leaderboard" } },
  { type: "link", label: "PACKS", to: { to: "/packs" } },
  {
    type: "group", label: "CHALLENGES/GAMES", items: [
      { type: "link", label: "BOUNTY BOARD", to: { to: "/games/bounty-board" } },
      { type: "separator", key: "games-gd" },
      { type: "link", label: "ROULETTE", to: { to: "/games/roulette" } },
      { type: "link", label: "ALPHABET", to: { to: "/games/alphabet" } },
      { type: "separator", key: "games-site" },
      { type: "link", label: "TIMMYDLE", to: { to: "/games/timmydle" } },
      { type: "link", label: "HIGHER OR LOWER", to: { to: "/games/higher-lower" } },
      { type: "link", label: "LEVEL RANK", to: { to: "/games/level-rank" } },
      { type: "link", label: "WHEEL SPINNER", to: { to: "/games/wheel-spinner" } },
    ],
  },
  { type: "link", label: "SUBMIT A RECORD", to: { to: "/submissions" } },
  { type: "link", label: "STAFF", to: { to: "/staff" }, staff: true },
];

function NavLeaf({ leaf, active, onClick }: { leaf: Leaf; active: boolean; onClick: () => void }) {
  return (
    <NavigationMenu.Item>
      <NavigationMenu.Link asChild>
        <Button asChild variant="ghost" className={cn("text-lg font-semibold", active ? "text-primary-foreground bg-primary hover:bg-primary hover:text-primary-foreground" : "text-secondary-light")}>
          <Link {...leaf.to} onClick={onClick} preload="intent" preloadDelay={200}>{leaf.label}</Link>
        </Button>
      </NavigationMenu.Link>
    </NavigationMenu.Item>
  );
}
// AREDL's Radix NavigationMenu item: opens on hover or click, with Radix's motion and keyboard handling
function NavGroup({ group, onClick }: { group: Group; onClick: () => void }) {
  return (
    <NavigationMenu.Item className="relative">
      <NavigationMenu.Trigger className="group inline-flex h-10 w-max items-center justify-center rounded-md px-4 py-2 hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none disabled:pointer-events-none disabled:opacity-50 data-[active]:bg-accent/50 data-[state=open]:bg-accent/50 group bg-transparent text-lg font-semibold hover:scale-105 hover:shadow-xl transition-all text-secondary-light">
        {group.label}{" "}
        <ChevronDown className="relative top-px ml-1 size-5 transition duration-200 group-data-[state=open]:rotate-180" aria-hidden="true" />
      </NavigationMenu.Trigger>
      <NavigationMenu.Content className={NAV_CONTENT}>
        {group.items.map((i) => i.type === "separator" ? <Separator key={i.key} className="my-px" /> : (
          <Button key={i.label} asChild variant="ghost" className="justify-start text-lg font-semibold text-secondary-light">
            <Link {...i.to} onClick={onClick} preload="intent" preloadDelay={200}>{i.label}</Link>
          </Button>
        ))}
      </NavigationMenu.Content>
    </NavigationMenu.Item>
  );
}
function MobileLeaf({ leaf, onClick }: { leaf: Leaf; onClick: () => void }) {
  return <Button asChild variant="ghost" className="w-full justify-end text-lg font-semibold text-secondary-light"><Link {...leaf.to} onClick={onClick}>{leaf.label}</Link></Button>;
}
function MobileGroup({ group, open, onOpenChange, onClick }: { group: Group; open: boolean; onOpenChange: (v: boolean) => void; onClick: () => void }) {
  return (
    <Collapsible.Root open={open} onOpenChange={onOpenChange} className="w-full">
      <Collapsible.Trigger asChild className="flex w-fit items-center cursor-pointer! rounded-sm m-1 text-sm font-medium transition-all">
        <button type="button" className="w-full px-4 py-2 flex items-center justify-end gap-2 text-lg font-semibold text-secondary-light min-w-0">
          <span className="min-w-0 truncate text-right text-secondary-light">{group.label}</span>
          <ChevronDown className={cn("h-4 w-4 transition-transform shrink-0", open && "rotate-180")} />
        </button>
      </Collapsible.Trigger>
      <Collapsible.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
        <div className="p-2">
          <div className="flex flex-col items-end gap-1 py-1 border-r mr-2">
            {group.items.map((i) => i.type === "separator" ? <Separator key={i.key} className="my-px" /> : <MobileLeaf key={i.label} leaf={i} onClick={onClick} />)}
          </div>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

// AREDL's account menu: the avatar opens PROFILE / CLAN / SETTINGS / LOGOUT
function UserMenu({ name }: { name: string }) {
  const A = useAuth(), staffMode = useStaffMode();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [clanTag, setClanTag] = useState<string | null>(null);
  // the clan you're in (same source as the /clan page)
  useEffect(() => { if (A.user) A.call<{ clan?: { tag?: string } | null }>("clanLead", { op: "mine" }).then((j) => setClanTag(j.ok && j.clan?.tag ? j.clan.tag : null), () => {}); }, [name, !!A.user]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dropdown
      label="Account"
      trigger={() => <img role="button" tabIndex={0} aria-label="Account menu" className="focus:outline-none size-12 rounded-full cursor-pointer transition-transform hover:scale-110" src={avatarUrl(name)} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = AVATAR_DEFAULT; }} alt="Avatar" />}
    >
      {A.isStaff && (
        <>
          <div className="flex items-center justify-between px-4 py-2">
            <Toggle id="staff-mode" checked={staffMode} onChange={setStaffMode} />
            <label htmlFor="staff-mode" className="text-secondary-light">{staffMode ? "STAFF MODE" : "USER MODE"}</label>
          </div>
          <MenuSep />
        </>
      )}
      <MenuItem asChild><Link to="/profile/user/$name" params={{ name }}>PROFILE</Link></MenuItem>
      <MenuItem asChild>{clanTag ? <Link to="/profile/clan/$tag" params={{ tag: clanTag }}>CLAN</Link> : <Link to="/clan">CLAN</Link>}</MenuItem>
      <MenuItem asChild><Link to="/settings">SETTINGS</Link></MenuItem>
      <MenuItem asChild><Link to="/logout" search={{ redirectTo: pathname } as never}>LOGOUT</Link></MenuItem>
    </Dropdown>
  );
}

// AREDL's notifications bell: the same messages and colours as AREDL (Success green, Failure red, anything else yellow)
type Note = { id: string; type: "Success" | "Failure" | "Info"; kind: string; lvl: number; ln: string; who?: string; clan?: string; at: number };
const NOTE_COLORS: Record<string, string> = {
  Success: "bg-confirm-transparent text-confirm-light border-confirm",
  Failure: "bg-destructive-transparent text-destructive-light border-destructive",
  Info: "bg-pending-transparent text-pending-light border-pending ",
};
// AREDL writes level names like Rust's {:?}: in double quotes
const q = (s: string) => JSON.stringify(s);
function noteText(n: Note, name: (id: number, ln: string) => string) {
  const lv = q(name(n.lvl, n.ln));
  switch (n.kind) {
    case "accepted": return "Your submission for " + lv + " has been accepted!";
    case "declined": return "Your submission for " + lv + " has been denied.";
    case "uc": return "Your submission for " + lv + " has been put under consideration.";
    case "clan": return (n.who || "Someone") + "'s submission for " + lv + " has been accepted!";
    case "inv": return (n.who || "Someone") + " invited you to join " + (n.clan || "a clan");
    case "invacc": return (n.who || "Someone") + " accepted your invite to join " + (n.clan || "your clan");
    case "mergeok": return "Your merge request with " + q(n.who || "") + " has been accepted!";
    case "renamed": return "The staff changed your name to " + q(n.who || "") + ".";
    case "mergeno": return "Your merge request with " + q(n.who || "") + " has been denied.";
    default: return "";
  }
}
function BellMenu() {
  const A = useAuth();
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [names, setNames] = useState<Map<number, string>>(new Map());
  const load = () => {
    get<Level[]>("/levels").then((ls) => setNames(new Map(ls.map((l) => [Number(l.id), l.name]))), () => {});
    A.call<{ items: Note[] }>("bell").then((j) => setNotes(j.items || []), () => setNotes([]));
  };
  const [clearing, setClearing] = useState(false);
  const clearAll = async () => { setClearing(true); const r = await A.call("bell", { clear: true }); setClearing(false); if (r.ok) setNotes([]); };
  const levelName = (id: number, ln: string) => ln || names.get(id) || "a level";
  const shown = notes || [];
  // AREDL loads your notifications with the page, so the bell's count shows straight away
  useEffect(() => { if (A.user) load(); }, [A.user]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dropdown
      label="Notifications"
      trigger={(open) => (
        <button type="button" aria-label="Notifications" onPointerDown={() => { if (!open) load(); }} onKeyDown={(e) => { if (!open && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) load(); }} className="relative cursor-pointer transition-transform hover:scale-110 focus:outline-none">
          <Bell fill="currentColor" className="w-12 h-12 p-2.5 bg-primary text-primary-foreground rounded-full" />
          {/* AREDL: a red count on the bell (9+ past nine) until you press Clear all */}
          {shown.length > 0 && <div className="absolute top-0 right-0 -mt-1 -mr-1 bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full border-2 border-background-light min-w-5 text-center leading-none">{shown.length > 9 ? "9+" : shown.length}</div>}
        </button>
      )}
    >
      <div className="flex flex-col">
        <ScrollArea>
          <div className="p-1 min-h-[25vh] max-h-[calc(100vh-600px)] w-[25vw] flex flex-col">
            <div className="flex flex-1 flex-col gap-2 text-center w-full h-full">
              {shown.length ? (
                <>
                  {shown.map((n) => (
                    <div key={n.id} className={cn("py-2 px-4 items-center rounded-sm border-opacity-50 border", NOTE_COLORS[n.type] || NOTE_COLORS.Info, "text-secondary-foreground")}>
                      <p className="text-xs text-left text-neutral-400">{new Date(n.at).toLocaleString()}</p>
                      <p className="text-left text-sm ">{noteText(n, levelName)}</p>
                    </div>
                  ))}
                  <Button type="button" disabled={clearing} className="my-1 mx-4" onClick={clearAll}>Clear all</Button>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center">
                  <p className="text-secondary-foreground text-center">{notes == null ? "" : "You do not have any notifications."}</p>
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </div>
    </Dropdown>
  );
}

export function Header() {
  const A = useAuth();
  // while the login is being checked: who was here last time, and no LOGIN button (AREDL never flashes it either)
  const me = A.user ? A.profile : A.ready ? null : A.remembered;
  const out = A.ready && (!A.user || A.needsName);
  const [mobile, setMobile] = useState(false), staffMode = useStaffMode();
  const [groups, setGroups] = useState<Record<string, boolean>>({});
  const close = () => setMobile(false);
  const loc = useRouterState({ select: (s) => s.location.pathname }), href = useRouterState({ select: (s) => s.location.href });
  // The page is served from a prerendered "/" shell, so the active tab is set after hydration (attributes aren't patched by it).
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const path = mounted ? loc : "/";
  // AREDL: a link is lit when the page is in its part of the site
  const isActive = (to: LinkProps) => String(to.to).split("/")[1] === path.split("/")[1];
  const nav = NAV.filter((n) => n.type === "group" || !n.staff || (A.isStaff && staffMode));
  // LOGIN opens the login page, which comes back to the page you were on
  const login = { to: "/login", search: path === "/login" ? true : path === "/" ? {} : { redirectTo: href } } as LinkProps;
  const account: Leaf[] = me ? [
    { type: "link", label: "PROFILE", to: { to: "/profile/user/$name", params: { name: me.username } } },
    { type: "link", label: "CLAN", to: { to: "/clan" } },
    { type: "link", label: "SETTINGS", to: { to: "/settings" } },
    { type: "link", label: "LOGOUT", to: { to: "/logout", search: { redirectTo: loc } } as LinkProps },
  ] : out ? [{ type: "link", label: "LOGIN", to: login }] : [];

  return (
    <header className="flex justify-between items-start xl:items-center p-4 border-b mb-2 xl:mb-4">
      <Link to="/" className="relative inline-block xl:w-37.5">
        <Logo className="block w-auto max-w-37.5 max-h-[51.8px]" />
      </Link>
      <nav className="text-secondary-light font-semibold uppercase">
        <div className="xl:hidden flex items-center justify-end p-4">
          <button type="button" onClick={() => setMobile((m) => !m)} className="cursor-pointer transition-transform hover:scale-110" aria-label="Toggle navigation">
            <Menu size={32} />
          </button>
        </div>
        <div className="hidden xl:flex items-center justify-start">
          <NavigationMenu.Root aria-label="Main" className="relative z-30 flex max-w-max flex-1 items-center justify-start">
            <NavigationMenu.List className="group flex-1 list-none justify-center space-x-1 flex flex-row items-center gap-1">
              {nav.map((n) => n.type === "link" ? <NavLeaf key={n.label} leaf={n} active={isActive(n.to)} onClick={close} /> : <NavGroup key={n.label} group={n} onClick={close} />)}
            </NavigationMenu.List>
          </NavigationMenu.Root>
        </div>
        <div className={cn("xl:hidden w-full overflow-hidden grid transition-[grid-template-rows,opacity] duration-300 ease-out", mobile ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
          <div className="min-h-0">
            <div className="flex flex-col items-end gap-1">
              {nav.map((n) => n.type === "link" ? <MobileLeaf key={n.label} leaf={n} onClick={close} /> : <MobileGroup key={n.label} group={n} open={groups[n.label] ?? false} onOpenChange={(v) => setGroups((g) => ({ ...g, [n.label]: v }))} onClick={close} />)}
              <Separator className="my-4" />
              {me && A.isStaff && (
                <div className="flex items-center justify-between px-4 py-2 w-full">
                  <Toggle checked={staffMode} onChange={setStaffMode} />
                  <span className="text-secondary-light">{staffMode ? "STAFF MODE" : "USER MODE"}</span>
                </div>
              )}
              {account.map((n) => <MobileLeaf key={n.label} leaf={n} onClick={close} />)}
            </div>
          </div>
        </div>
      </nav>
      <div className="hidden xl:flex shrink-0 flex-row items-center gap-2">
        {me ? (
          <>
            <Link to="/settings" hash="accounts" aria-label="Discord account" title="Discord account" className="w-12 h-12 p-2.5 cursor-pointer bg-primary text-primary-foreground rounded-full transition-transform hover:scale-110 flex items-center justify-center"><DiscordIcon size={28} /></Link>
            <BellMenu />
            <div className="flex items-center"><UserMenu name={me.username} /></div>
          </>
        ) : out && (
          <>
            <button type="button" onClick={A.login} aria-label="Log in with Discord" title="Log in with Discord" className="w-12 h-12 p-2.5 cursor-pointer bg-primary text-primary-foreground rounded-full transition-transform hover:scale-110 flex items-center justify-center">
              <DiscordIcon size={28} />
            </button>
            <div className="flex items-center"><Button asChild><Link {...login}>LOGIN</Link></Button></div>
          </>
        )}
      </div>
    </header>
  );
}
