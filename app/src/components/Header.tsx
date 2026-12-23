import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Menu } from "lucide-react";
import clsx from "clsx";
import { mobileLink, navLink } from "../lib/ui";
import { DiscordIcon } from "./icons";
import { useAuth } from "../lib/auth";
import { LoginDialog } from "./LoginDialog";
import { AVATAR_DEFAULT, avatarUrl } from "../lib/avatar";
import { Bell } from "lucide-react";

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

function GamesMenu({ on }: { on: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <li className="relative" ref={ref}>
      <button
        type="button"
        data-state={open ? "open" : "closed"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={clsx(on && "bg-primary! text-primary-foreground!", "group inline-flex h-10 w-max items-center justify-center rounded-md px-4 py-2 hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none disabled:pointer-events-none disabled:opacity-50 data-[state=open]:bg-accent/50 bg-transparent text-lg font-semibold hover:scale-105 hover:shadow-xl transition-all text-secondary-light")}
      >
        CHALLENGES/GAMES
        <ChevronDown className="relative top-px ml-1 size-5 transition duration-200 group-data-[state=open]:rotate-180" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1.5 w-56 rounded-md border bg-background-light p-1 shadow-lg" role="menu">
          {GAMES.map((g, i) =>
            g ? (
              <Link key={g[1]} role="menuitem" to={g[1]} onClick={() => setOpen(false)} className="block rounded-sm px-3 py-2 text-sm font-semibold uppercase text-secondary-light transition-colors hover:bg-accent hover:text-primary-foreground">
                {g[0]}
              </Link>
            ) : (
              <div key={"sep" + i} className="my-1 h-px bg-border" />
            ),
          )}
        </div>
      )}
    </li>
  );
}

function UserMenu() {
  const A = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const name = A.profile!.username;
  const item = "block w-full text-left rounded-sm px-3 py-2 text-sm font-semibold uppercase text-secondary-light transition-colors hover:bg-accent hover:text-primary-foreground";
  return (
    <div className="flex items-center relative" ref={ref}>
      <button type="button" aria-label="Account menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="focus:outline-none size-12 rounded-full cursor-pointer transition-transform hover:scale-110 overflow-hidden">
        <img className="size-12 rounded-full object-cover" src={avatarUrl(name)} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = AVATAR_DEFAULT; }} alt="Avatar" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-md border bg-background-light p-1 shadow-lg" role="menu" onClick={() => setOpen(false)}>
          <p className="px-3 py-2 text-xs text-secondary-light">Signed in as <span className="text-foreground font-semibold">{name}</span></p>
          <Link to="/profile/user/$name" params={{ name }} className={item} role="menuitem">Profile</Link>
          <Link to="/settings" className={item} role="menuitem">Settings</Link>
          {A.isAdmin && <Link to="/staff" className={item} role="menuitem">Staff</Link>}
          <button type="button" className={item} role="menuitem" onClick={() => A.signOut()}>Logout</button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const A = useAuth();
  const [login, setLogin] = useState(false);
  useEffect(() => { if (A.needsName || (A.error && !A.user)) setLogin(true); }, [A.needsName, A.error, A.user]);
  const [mobile, setMobile] = useState(false);
  const [games, setGames] = useState(false);
  const loc = useRouterState({ select: (s) => s.location.pathname });
  // The page is served from a prerendered "/" shell, so the active tab is set after hydration (attributes aren't patched by it).
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const path = mounted ? loc : "/";
  useEffect(() => { setMobile(false); }, [path]);

  return (
    <header className="flex justify-between items-start xl:items-center p-4 border-b mb-2 xl:mb-4">
      <Link to="/" className="relative inline-block">
        <img className="block w-auto max-w-37.5 max-h-13" src="/logo.png" alt="The Timmylist logo" />
      </Link>
      <nav className="text-secondary-light font-semibold uppercase">
        <div className="xl:hidden flex items-center justify-end p-4">
          <button type="button" aria-label="Menu" aria-expanded={mobile} onClick={() => setMobile((m) => !m)} className="cursor-pointer transition-transform hover:scale-110">
            <Menu />
          </button>
        </div>
        <div className="hidden xl:flex items-center justify-start">
          <nav className="relative z-30 flex max-w-max flex-1 items-center justify-start">
            <ul className="group flex-1 list-none justify-center space-x-1 flex flex-row items-center gap-1">
              {NAV.map((n) => (
                <li key={n.to}>
                  <Link to={n.to} className={clsx(navLink, (path === n.to || path.startsWith(n.to + "/")) && "bg-primary text-primary-foreground!")}>{n.label}</Link>
                </li>
              ))}
              <GamesMenu on={path.startsWith("/games")} />
              <li>
                <Link to="/submissions" className={clsx(navLink, path.startsWith("/submissions") && "bg-primary text-primary-foreground!")}>SUBMIT A RECORD</Link>
              </li>
            </ul>
          </nav>
        </div>
        <div className={clsx("xl:hidden w-full overflow-hidden grid transition-[grid-template-rows,opacity] duration-300 ease-out", mobile ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
          <div className="min-h-0">
            <div className="flex flex-col items-end gap-1">
              {NAV.map((n) => (
                <Link key={n.to} to={n.to} className={mobileLink}>{n.label}</Link>
              ))}
              <div className="w-full">
                <button type="button" onClick={() => setGames((g) => !g)} className="flex w-fit items-center cursor-pointer! rounded-sm m-1 text-sm font-medium transition-all w-full px-4 py-2 justify-end gap-2 text-lg font-semibold text-secondary-light min-w-0">
                  <span className="min-w-0 truncate text-right text-secondary-light">CHALLENGES/GAMES</span>
                  <ChevronDown className={clsx("h-4 w-4 transition-transform shrink-0", games && "rotate-180")} />
                </button>
                {games && (
                  <div className="flex flex-col items-end">
                    {GAMES.filter(Boolean).map((g) => (
                      <Link key={g![1]} to={g![1]} className={clsx(mobileLink, "text-base")}>{g![0].toUpperCase()}</Link>
                    ))}
                  </div>
                )}
              </div>
              <Link to="/submissions" className={mobileLink}>SUBMIT A RECORD</Link>
              <div className="shrink-0 bg-border h-0.5 w-full my-4" />
              {A.user && A.profile ? (
                <>
                  <Link to="/profile/user/$name" params={{ name: A.profile.username }} className={mobileLink}>PROFILE</Link>
                  <Link to="/settings" className={mobileLink}>SETTINGS</Link>
                  {A.isAdmin && <Link to="/staff" className={mobileLink}>STAFF</Link>}
                  <button type="button" className={mobileLink} onClick={() => A.signOut()}>LOGOUT</button>
                </>
              ) : (
                <button type="button" className={mobileLink} onClick={() => setLogin(true)}>LOGIN</button>
              )}
            </div>
          </div>
        </div>
      </nav>
      <div className="hidden xl:flex flex-row items-center gap-2">
        {A.user && A.profile ? (
          <>
            <Link to="/settings" hash="accounts" aria-label="Discord account" title="Discord account" className="w-12 h-12 p-2.5 cursor-pointer bg-primary text-primary-foreground rounded-full transition-transform hover:scale-110 flex items-center justify-center"><DiscordIcon size={28} /></Link>
            <Link to="/submissions" aria-label="Your submissions" title="Your submissions" className="relative cursor-pointer transition-transform hover:scale-110"><Bell className="w-12 h-12 p-2.5 bg-primary text-primary-foreground rounded-full" /></Link>
            <UserMenu />
          </>
        ) : (
          <>
            <button type="button" onClick={() => { A.discord(); }} aria-label="Log in with Discord" title="Log in with Discord" className="w-12 h-12 p-2.5 cursor-pointer bg-primary text-primary-foreground rounded-full transition-transform hover:scale-110 flex items-center justify-center">
              <DiscordIcon size={28} />
            </button>
            <button type="button" onClick={() => setLogin(true)} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-lg font-semibold ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2">
              LOGIN
            </button>
          </>
        )}
      </div>
      {login && <LoginDialog onClose={() => setLogin(false)} />}
    </header>
  );
}
