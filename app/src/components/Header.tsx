import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Menu } from "lucide-react";
import clsx from "clsx";
import { classic, mobileLink, navLink } from "../lib/ui";
import { DiscordIcon } from "./icons";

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

export function Header() {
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
                <a href={classic("sub")} className={navLink}>SUBMIT A RECORD</a>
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
              <a href={classic("sub")} className={mobileLink}>SUBMIT A RECORD</a>
              <div className="shrink-0 bg-border h-0.5 w-full my-4" />
              <a href={classic("legacy-login")} className={mobileLink}>LOGIN</a>
            </div>
          </div>
        </div>
      </nav>
      <div className="hidden xl:flex flex-row items-center gap-2">
        <a href={classic("")} aria-label="Log in with Discord" title="Log in with Discord" className="w-12 h-12 p-2.5 cursor-pointer bg-primary text-primary-foreground rounded-full transition-transform hover:scale-110 flex items-center justify-center">
          <DiscordIcon size={28} />
        </a>
        <a href={classic("legacy-login")} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-lg font-semibold ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2">
          LOGIN
        </a>
      </div>
    </header>
  );
}
