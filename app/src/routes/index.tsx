import { ScrollView } from "../components/ui/scroll";
import { PartnerDialog } from "../components/PartnerDialog";
import { Pager } from "../components/Picker";
import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Check, Code, Globe, ShieldCheck } from "lucide-react";
import clsx from "clsx";
import { get, type Change, type LeaderboardPage, type Level, type TeamGroup } from "../lib/api";
import { btn } from "../lib/ui";
import { PARTNERS } from "../lib/partners";
import { GitHubIcon } from "../components/icons";

export const Route = createFileRoute("/")({
  loader: async () => {
    const [changelog, levels, team, board] = await Promise.all([
      get<Change[]>("/changelog").catch(() => [] as Change[]),
      get<Level[]>("/levels").catch(() => [] as Level[]),
      get<TeamGroup[]>("/team").catch(() => [] as TeamGroup[]),
      get<LeaderboardPage>("/leaderboard?per_page=200").catch(() => null),
    ]);
    return { changelog, levels, team, board: board?.data ?? [] };
  },
  component: Home,
});

/* ---------- 1. welcome ---------- */
function Welcome() {
  return (
    <div className="flex flex-col lg:flex-row p-4 rounded-xl gap-4 lg:gap-20 justify-center items-center bg-background-darker">
      <section className="w-full lg:w-3/4 my-4">
        <h1 className="text-4xl text-center font-bold text-secondary-foreground">
          WELCOME TO THE <span>TIMMYLIST</span>!
        </h1>
        <p className="mt-1 text-lg text-secondary-light text-center">
          The Timmylist (TML) is a community based on ranking every Timmy level in Geometry Dash as accurately as we can.
        </p>
        <p className="mt-1 text-center">
          <strong>Disclaimer:</strong> The Timmylist placements are decided based on various difficulty opinions from many players. Your opinions WILL differ from this list, <strong>do NOT take it as an objective fact.</strong>
        </p>
      </section>
      <Link to="/list" className={btn}>VIEW LIST</Link>
    </div>
  );
}

/* ---------- 2. changelog ---------- */
function LevelChip({ id, name, known }: { id: number | null; name: string | null; known: boolean }) {
  const inner = (
    <div className="group rounded-sm px-1 cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors bg-transparent text-secondary-foreground">
      <p>{name || "Unknown"}</p>
    </div>
  );
  return (
    <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
      {known && id != null ? <Link to="/list/$id" params={{ id: String(id) }}>{inner}</Link> : inner}
    </div>
  );
}

function ChangeLine({ c, known }: { c: Change; known: (id: number | null) => boolean }) {
  const lvl = <LevelChip id={c.level.id} name={c.level.name} known={known(c.level.id)} />;
  const around = (
    <>
      {c.above && <>, above <LevelChip id={c.above.id} name={c.above.name} known={known(c.above.id)} /></>}
      {c.below && <> {c.above ? "and" : ","} below <LevelChip id={c.below.id} name={c.below.name} known={known(c.below.id)} /></>}
    </>
  );
  return (
    <li className="text-secondary-light [&_span]:text-white my-1">
      {lvl}{" "}
      {c.kind === "placed" && <>was placed at <span>#{c.to}</span>{around}</>}
      {c.kind === "raised" && <>was raised from <span>#{c.from}</span> to <span>#{c.to}</span>{around}</>}
      {c.kind === "lowered" && <>was lowered from <span>#{c.from}</span> to <span>#{c.to}</span>{around}</>}
      {c.kind === "removed" && <>was removed from the list</>}
      {c.kind === "legacy" && <>was moved from <span>#{c.from}</span> to <span>the legacy list</span></>}
      {c.kind === "unlegacy" && <>was moved from <span>the legacy list</span> to <span>#{c.to}</span>{around}</>}
      {c.kind === ("pending" as Change["kind"]) && <>was added as pending</>}
      {!c.kind && <>was updated</>}
    </li>
  );
}

const TAB =
  "inline-flex min-w-25 data-[state=inactive]:text-secondary-light cursor-pointer items-center justify-center whitespace-nowrap border-b-4 border-transparent transition-all data-[state=inactive]:hover:text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:border-primary data-[state=active]:text-secondary-foreground text-lg flex-1 clamp-[text-sm-2xl-clamp] font-semibold text-center px-4 py-2";

function Changelog({ changes, levels }: { changes: Change[]; levels: Level[] }) {
  const [tab, setTab] = useState<"classic" | "platformer">("classic");
  const [page, setPage] = useState(1);
  const ids = useMemo(() => new Set(levels.map((l) => String(l.id))), [levels]);
  const known = (id: number | null) => id != null && ids.has(String(id));
  // AREDL shows 20 changes a page, grouped by day
  const mine = useMemo(() => changes.filter((c) => !!c.platformer === (tab === "platformer")), [changes, tab]);
  const pages = Math.max(1, Math.ceil(mine.length / 20));
  const days = useMemo(() => {
    const out: { date: string; items: Change[] }[] = [];
    for (const c of mine.slice((page - 1) * 20, page * 20)) {
      const d = c.date || "";
      if (!out.length || out[out.length - 1].date !== d) out.push({ date: d, items: [] });
      out[out.length - 1].items.push(c);
    }
    return out;
  }, [mine, page]);
  return (
    <section className="my-4 p-8 rounded-xl bg-background-darker">
      <div className="flex flex-col lg:flex-row items-center gap-2 mb-4">
        <h2 className="text-2xl font-bold">CHANGELOG</h2>
        <div className="my-2">
          <div className="shrink-0 flex justify-center gap-4" role="tablist">
            {(["classic", "platformer"] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} data-state={tab === t ? "active" : "inactive"} onClick={() => { setTab(t); setPage(1); }} className={TAB}>
                <span className="uppercase inline-block whitespace-nowrap pointer-events-none color-[inherit] font-[inherit] leading-[inherit] tracking-[inherit] text-inherit align-middle">{t === "classic" ? "Classic" : "Platformer"}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="relative flex flex-col overflow-hidden w-full min-h-[30vh] max-h-[30vh] h-[30vh] my-4">
        <ScrollView className="min-h-0 flex-1 rounded-[inherit] px-3 w-full">
          {days.length ? (
            <>
              {days.map((d) => (
                <div key={d.date} className="mb-4 text-justify">
                  <h3 className="font-bold text-primary mb-2">{d.date}</h3>
                  <ul className="pl-4 mr-8 list-disc">
                    {d.items.map((c, i) => <ChangeLine key={i} c={c} known={known} />)}
                  </ul>
                </div>
              ))}
              <Pager page={page} pages={pages} setPage={setPage} />
            </>
          ) : (
            <p className="text-secondary-light">No changes yet.</p>
          )}
        </ScrollView>
      </div>
    </section>
  );
}

/* ---------- 3. partners ---------- */
function Partners() {
  const [open, setOpen] = useState<number | null>(null);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const p = open == null ? null : PARTNERS[open];
  return (
    <section className="my-4 p-8 rounded-xl bg-background-darker">
      <h2 className="text-2xl font-bold  mb-4">OTHER WEBSITES/PARTNERS</h2>
      <p className="text-secondary-light mb-4">
        You can find below different lists/websites/resources integrated on our website and/or partnered with us! Click on their icon for more information about them!
      </p>
      <div className="flex flex-wrap gap-2 justify-start">
        {PARTNERS.map((x, i) => (
          <div key={x.short} role="button" tabIndex={0} onClick={() => setOpen(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(i); } }} className="flex flex-col items-center w-40 rounded-xl transition-transform duration-500 hover:scale-105 cursor-pointer bg-background-darker">
            {x.img && !broken[x.short] ? (
              <img className={"mt-8 rounded-full w-10 h-10 md:w-24 md:h-24" + (x.short === "AREDL" ? " object-contain" : "")} src={x.img} alt={x.name} loading="lazy" onError={() => setBroken((b) => ({ ...b, [x.short]: true }))} />
            ) : (
              <span className="mt-8 rounded-full w-10 h-10 md:w-24 md:h-24 flex items-center justify-center bg-primary text-primary-foreground" aria-label={x.name}><Globe className="w-6 h-6 md:w-12 md:h-12" /></span>
            )}
            <h3 className="text-lg md:text-2xl mt-2 font-bold text-center">{x.short}</h3>
            <p className="text-sm md:text-base p-3 mt-1 text-center text-secondary-light">{x.name}</p>
          </div>
        ))}
      </div>
      {p && <PartnerDialog key={p.short} id={p.short} onClose={() => setOpen(null)} />}
    </section>
  );
}

/* ---------- 4. github ---------- */
function GitHub() {
  return (
    <div className="flex flex-col lg:flex-row py-8 px-4 rounded-xl gap-4 justify-center items-center bg-background-darker">
      <section className="w-full lg:w-3/4 text-center lg:text-left">
        <h2 className="text-2xl font-bold text-secondary-foreground">THE TIMMYLIST GITHUB</h2>
        <p className="mt-4 text-secondary-light">
          All of the Timmylist codebase can be found on our GitHub repository.
          <br />
          Head over there if you&apos;re curious about how the website works, want to report a bug, or even contribute to the project!
        </p>
      </section>
      <button type="button" onClick={() => window.open("https://github.com/omnigmd/timmylist", "_blank", "noopener")} className="cursor-pointer justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2 flex items-center gap-2 ml-1">
        <GitHubIcon />
        The Repository
      </button>
    </div>
  );
}

/* ---------- 5. list editors ---------- */
// AREDL's own staff icons (white), and white lucide icons for the roles AREDL doesn't have.
const ICONS = { crown: null, dev: null, headmod: null, moderator: null, helper: null, mod: ShieldCheck, check: Check, build: Code, star: null } as const;
const IMG: Partial<Record<keyof typeof ICONS, string>> = {
  crown: "/assets/staff-icons/Leader.svg", star: "/staff-icons/Plus.svg",
  dev: "/assets/staff-icons/Developer.svg", headmod: "/assets/staff-icons/Head Moderator.svg",
  moderator: "/assets/staff-icons/Moderator.svg", helper: "/assets/staff-icons/Helper.svg",
};
// AREDL's staff roles, in AREDL's order; a team role named like one of these gets its icon.
const ROLES: [RegExp, keyof typeof ICONS][] = [[/^developers?$/i, "dev"], [/^head ?moderators?$/i, "headmod"], [/^moderators?$/i, "moderator"], [/^helpers?$/i, "helper"]];
const roleRank = (r: string) => { const i = ROLES.findIndex(([re]) => re.test(r.trim())); return i < 0 ? ROLES.length : i; };
function Chip({ name, icon, title }: { name: string; icon: keyof typeof ICONS; title: string }) {
  const I = ICONS[icon];
  return (
    <div className="flex items-center mb-1 p-1 rounded-md text-base bg-background-light hover:bg-primary hover:[&_p]:text-primary-foreground transition-colors">
      {IMG[icon] ? <img className="w-4 h-4 mr-1" src={IMG[icon]} alt={title} /> : I ? <I className="w-4 h-4 mr-1 text-white" aria-label={title} strokeWidth={2.5} /> : null}
      <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
        <Link to="/profile/user/$name" params={{ name }}>
          <div className="group rounded-sm px-1 cursor-pointer hover:text-primary-foreground transition-colors text-secondary-light bg-transparent border-none hover:bg-transparent">
            <p>{name}</p>
          </div>
        </Link>
      </div>
    </div>
  );
}

function Editors({ levels, team, board }: { levels: Level[]; team: TeamGroup[]; board: { name: string }[] }) {
  const display = (n: string) => {
    const k = n.toLowerCase();
    return board.find((b) => b.name.toLowerCase() === k)?.name || levels.find((l) => (l.verifier || "").toLowerCase() === k)?.verifier || n;
  };
  const groups: { title: string; names: string[]; icon: keyof typeof ICONS }[] = [];
  const add = (title: string, names: (string | null | undefined)[], icon: keyof typeof ICONS) => {
    const seen = new Set<string>(), list: string[] = [];
    for (const n of names) { if (!n) continue; const d = display(n); if (seen.has(d.toLowerCase())) continue; seen.add(d.toLowerCase()); list.push(d); }
    if (list.length) groups.push({ title, names: list, icon });
  };
  // "Owner", "Leaders" and "Creators" lines in the admin Team editor join those groups
  const from = (re: RegExp) => team.filter((t) => re.test(t.role.trim())).flatMap((t) => t.members);
  const BUILT_IN = /^(supporters?|owners?|leaders?|creators?)$/i;
  add("Owner", ["omni", ...from(/^owners?$/i)], "crown");
  add("Leaders", ["zZephyrGMD", ...from(/^leaders?$/i)], "crown");
  for (const t of [...team].sort((a, b) => roleRank(a.role) - roleRank(b.role))) {
    if (BUILT_IN.test(t.role.trim())) continue;
    add(t.role, t.members, ROLES.find(([re]) => re.test(t.role.trim()))?.[1] ?? "mod");
  }
  add("Verifiers", levels.filter((l) => !l.upcoming).map((l) => l.verifier), "check");
  add("Creators", [...levels.flatMap((l) => [l.publisher, ...(l.creators || [])]), ...from(/^creators?$/i)], "build");
  const supporters = team.filter((t) => /^supporters?$/i.test(t.role.trim())).flatMap((t) => t.members);
  return (
    <div className="flex flex-col items-center gap-4">
      <section className="p-4 rounded-xl w-full bg-background-darker">
        <h2 className="m-2 text-center">LIST EDITORS</h2>
        {groups.map((g) => (
          <div key={g.title} className="mb-3 text-center">
            <h3 className="mb-2 text-lg font-semibold">{g.title}</h3>
            <div className="flex flex-wrap justify-center gap-1">
              {g.names.map((n) => <Chip key={n} name={n} icon={g.icon} title={g.title} />)}
            </div>
          </div>
        ))}
      </section>
      {supporters.length > 0 && (
        <section className="p-4 rounded-xl w-full bg-background-darker">
          <h2 className="m-4 text-center">SUPPORTERS</h2>
          <ScrollView root="relative flex flex-col overflow-hidden mb-3 h-[52vh] w-full overflow-x-hidden" className="min-h-0 flex-1 px-3 w-full">
            <div className="flex flex-wrap justify-center gap-1">
              {supporters.map((n) => <Chip key={n} name={display(n)} icon="star" title="Supporter" />)}
            </div>
          </ScrollView>
        </section>
      )}
    </div>
  );
}

function Home() {
  const { changelog, levels, team, board } = Route.useLoaderData();
  return (
    <div className="p-4 grid gap-8 grid-cols-1 lg:grid-cols-[2.8fr_1.3fr]">
      <div>
        <Welcome />
        <Changelog changes={changelog} levels={levels} />
        <Partners />
        <GitHub />
      </div>
      <Editors levels={levels} team={team} board={board} />
    </div>
  );
}
