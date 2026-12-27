import { ScrollView } from "./ui/scroll";
import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Menu } from "lucide-react";
import clsx from "clsx";
import { Collapsible, NavigationMenu } from "radix-ui";
import { btn, mobileLink, navActive, navLink } from "../lib/ui";
import { Dropdown, MENU_SEPARATOR, MenuItem, NAV_CONTENT, NAV_ITEM } from "./Menu";
import { DiscordIcon } from "./icons";
import { useAuth } from "../lib/auth";
import { LoginDialog } from "./LoginDialog";
import { Logo } from "./Logo";
import { AVATAR_DEFAULT, avatarUrl } from "../lib/avatar";
import { Bell } from "lucide-react";
import { get, type Level } from "../lib/api";

// The games, in AREDL's order (separators group them the same way). Not rebuilt yet: they open in the classic site.
const GAMES: ([string, string] | null)[] = [
  ["Bounty Board", "/games/bounty-board"], null,
  ["Roulette", "/games/roulette"], ["Alphabet", "/games/alphabet"], null,
  ["Timmydle", "/games/timmydle"], ["Higher or Lower", "/games/higher-lower"], ["Level Rank", "/games/level-rank"], ["Wheel Spinner", "/games/wheel-spinner"],
];

const NAV: { label: string; to: string }[] = [
  { label: "TIMMY LIST", to: "/list" },
  { label: "LEADERBOARD", to: "/leaderboard" },
  { label: "PACKS", to: "/packs" },
];

// AREDL's Radix NavigationMenu item: opens on hover or click, with Radix's motion and keyboard handling
function GamesMenu() {
  return (
    <NavigationMenu.Item className="relative">
      <NavigationMenu.Trigger className="group inline-flex h-10 w-max items-center justify-center rounded-md px-4 py-2 hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none disabled:pointer-events-none disabled:opacity-50 data-[active]:bg-accent/50 data-[state=open]:bg-accent/50 group bg-transparent text-lg font-semibold hover:scale-105 hover:shadow-xl transition-all text-secondary-light">
        CHALLENGES/GAMES{" "}
        <ChevronDown className="relative top-px ml-1 size-5 transition duration-200 group-data-[state=open]:rotate-180" aria-hidden="true" />
      </NavigationMenu.Trigger>
      <NavigationMenu.Content className={NAV_CONTENT}>
        {GAMES.map((g, i) =>
          g ? (
            <NavigationMenu.Link key={g[1]} asChild><Link to={g[1]} className={NAV_ITEM}>{g[0].toUpperCase()}</Link></NavigationMenu.Link>
          ) : (
            <div key={"sep" + i} role="none" className={MENU_SEPARATOR} />
          ),
        )}
      </NavigationMenu.Content>
    </NavigationMenu.Item>
  );
}

// AREDL's account menu: the avatar opens PROFILE / CLAN / SETTINGS / LOGOUT
function UserMenu({ name }: { name: string }) {
  const A = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [clanTag, setClanTag] = useState<string | null>(null);
  // the clan you're in (same source as the /clan page)
  useEffect(() => { if (A.user) A.call<{ clan?: { tag?: string } | null }>("clanLead", { op: "mine" }).then((j) => setClanTag(j.ok && j.clan?.tag ? j.clan.tag : null), () => {}); }, [name, !!A.user]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dropdown
      wrapClass="flex items-center"
      label="Account"
      trigger={() => (
        <button type="button" aria-label="Account menu" className="focus:outline-none size-12 rounded-full cursor-pointer transition-transform hover:scale-110">
          <img className="size-12 rounded-full" src={avatarUrl(name)} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = AVATAR_DEFAULT; }} alt="Avatar" />
        </button>
      )}
    >
      <MenuItem asChild><Link to="/profile/user/$name" params={{ name }}>PROFILE</Link></MenuItem>
      <MenuItem asChild>{clanTag ? <Link to="/profile/clan/$tag" params={{ tag: clanTag }}>CLAN</Link> : <Link to="/clan">CLAN</Link>}</MenuItem>
      <MenuItem asChild><Link to="/settings">SETTINGS</Link></MenuItem>
      {A.isAdmin && <MenuItem asChild><Link to="/staff">STAFF</Link></MenuItem>}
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
      wrapClass="focus:outline-none cursor-pointer transition-transform hover:scale-110"
      label="Notifications"
      trigger={(open) => (
        <button type="button" aria-label="Notifications" onPointerDown={() => { if (!open) load(); }} onKeyDown={(e) => { if (!open && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) load(); }} className="relative block">
          <Bell fill="currentColor" className="w-12 h-12 p-2.5 bg-primary text-primary-foreground rounded-full" />
          {/* AREDL: a red count on the bell (9+ past nine) until you press Clear all */}
          {shown.length > 0 && <div className="absolute top-0 right-0 -mt-1 -mr-1 bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full border-2 border-background-light min-w-5 text-center leading-none">{shown.length > 9 ? "9+" : shown.length}</div>}
        </button>
      )}
    >
      <div className="flex flex-col">
        <ScrollView root="relative flex min-h-0 flex-col overflow-hidden">
          <div className="p-1 min-h-[25vh] max-h-[calc(100vh-600px)] w-[25vw] flex flex-col">
            <div className="flex flex-1 flex-col gap-2 text-center w-full h-full">
              {shown.length ? (
                <>
                  {shown.map((n) => (
                    <div key={n.id} className={clsx("py-2 px-4 items-center rounded-sm border-opacity-50 border", NOTE_COLORS[n.type] || NOTE_COLORS.Info, "text-secondary-foreground")}>
                      <p className="text-xs text-left text-neutral-400">{new Date(n.at).toLocaleString()}</p>
                      <p className="text-left text-sm ">{noteText(n, levelName)}</p>
                    </div>
                  ))}
                  <button type="button" disabled={clearing} className={clsx(btn, "my-1 mx-4")} onClick={clearAll}>Clear all</button>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center">
                  <p className="text-secondary-foreground text-center">{notes == null ? "" : "You do not have any notifications."}</p>
                </div>
              )}
            </div>
          </div>
        </ScrollView>
      </div>
    </Dropdown>
  );
}

export function Header() {
  const A = useAuth();
  // while the login is being checked: who was here last time, and no LOGIN button (AREDL never flashes it either)
  const me = A.user ? A.profile : A.ready ? null : A.remembered;
  const out = A.ready && (!A.user || A.needsName);
  const [login, setLogin] = useState(false);
  // LOGIN opens the login screen (Discord, Google, username); it also opens for an account that still has to pick its username.
  useEffect(() => { if (A.needsName) setLogin(true); }, [A.needsName]);
  const [mobile, setMobile] = useState(false);
  const [games, setGames] = useState(false);
  const loc = useRouterState({ select: (s) => s.location.pathname });
  // The page is served from a prerendered "/" shell, so the active tab is set after hydration (attributes aren't patched by it).
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const path = mounted ? loc : "/";
  useEffect(() => { setMobile(false); }, [path]);
  // /login already shows the login screen: LOGIN goes to its username box instead of opening a second one
  const openLogin = () => { if (path === "/login") { setMobile(false); document.getElementById("login-name")?.focus(); } else setLogin(true); };

  return (
    <header className="flex justify-between items-start xl:items-center p-4 border-b mb-2 xl:mb-4">
      <Link to="/" className="relative inline-block">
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
              {NAV.map((n) => (
                <NavigationMenu.Item key={n.to}>
                  <NavigationMenu.Link asChild><Link to={n.to} className={(path === n.to || path.startsWith(n.to + "/")) ? navActive : navLink}>{n.label}</Link></NavigationMenu.Link>
                </NavigationMenu.Item>
              ))}
              <GamesMenu />
              <NavigationMenu.Item>
                <NavigationMenu.Link asChild><Link to="/submissions" className={path.startsWith("/submissions") ? navActive : navLink}>SUBMIT A RECORD</Link></NavigationMenu.Link>
              </NavigationMenu.Item>
            </NavigationMenu.List>
          </NavigationMenu.Root>
        </div>
        <div className={clsx("xl:hidden w-full overflow-hidden grid transition-[grid-template-rows,opacity] duration-300 ease-out", mobile ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
          <div className="min-h-0">
            <div className="flex flex-col items-end gap-1">
              {NAV.map((n) => (
                <Link key={n.to} to={n.to} className={mobileLink}>{n.label}</Link>
              ))}
              <Collapsible.Root open={games} onOpenChange={setGames} className="w-full">
                <Collapsible.Trigger className="flex w-fit items-center cursor-pointer! rounded-sm m-1 text-sm font-medium transition-all w-full px-4 py-2 flex items-center justify-end gap-2 text-lg font-semibold text-secondary-light min-w-0">
                  <span className="min-w-0 truncate text-right text-secondary-light">CHALLENGES/GAMES</span>
                  <ChevronDown className={clsx("h-4 w-4 transition-transform shrink-0", games && "rotate-180")} />
                </Collapsible.Trigger>
                <Collapsible.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                  <div className="flex flex-col items-end gap-1 py-1 border-r mr-2">
                    {GAMES.map((g, i) => g
                      ? <Link key={g[1]} to={g[1]} className={clsx(mobileLink, "text-base")}>{g[0].toUpperCase()}</Link>
                      : <div key={"sep" + i} role="none" className={MENU_SEPARATOR} />)}
                  </div>
                </Collapsible.Content>
              </Collapsible.Root>
              <Link to="/submissions" className={mobileLink}>SUBMIT A RECORD</Link>
              <div className="shrink-0 bg-border h-0.5 w-full my-4" />
              {me ? (
                <>
                  <Link to="/profile/user/$name" params={{ name: me.username }} className={mobileLink}>PROFILE</Link>
                  <Link to="/clan" className={mobileLink}>CLAN</Link>
                  <Link to="/settings" className={mobileLink}>SETTINGS</Link>
                  {A.isAdmin && <Link to="/staff" className={mobileLink}>STAFF</Link>}
                  <Link to="/logout" search={{ redirectTo: loc } as never} className={mobileLink}>LOGOUT</Link>
                </>
              ) : out && (
                <button type="button" className={mobileLink} onClick={openLogin}>LOGIN</button>
              )}
            </div>
          </div>
        </div>
      </nav>
      <div className="hidden xl:flex flex-row items-center gap-2">
        {me ? (
          <>
            <Link to="/settings" hash="accounts" aria-label="Discord account" title="Discord account" className="w-12 h-12 p-2.5 cursor-pointer bg-primary text-primary-foreground rounded-full transition-transform hover:scale-110 flex items-center justify-center"><DiscordIcon size={28} /></Link>
            <BellMenu />
            <UserMenu name={me.username} />
          </>
        ) : out && (
          <>
            <button type="button" onClick={A.login} aria-label="Log in with Discord" title="Log in with Discord" className="w-12 h-12 p-2.5 cursor-pointer bg-primary text-primary-foreground rounded-full transition-transform hover:scale-110 flex items-center justify-center">
              <DiscordIcon size={28} />
            </button>
            <button type="button" onClick={openLogin} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md font-semibold ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2">
              LOGIN
            </button>
          </>
        )}
      </div>
      {login && path !== "/login" && <LoginDialog onClose={() => setLogin(false)} />}
    </header>
  );
}
