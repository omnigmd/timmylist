import { ScrollArea } from "../components/ui/scroll";
import { PartnerDialog } from "../components/PartnerDialog";
import { Pager } from "../components/Picker";
import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Code } from "lucide-react";
import { meta } from "../lib/meta";
import { get, type Change, type LeaderboardPage, type Level, type TeamGroup } from "../lib/api";
import { useList } from "../lib/url";
import { LevelChip, ListTabs } from "../components/aredl";
import { btn } from "../lib/ui";
import { PARTNERS } from "../lib/partners";
import { SUPPORTER, roleIcon, staffOf } from "../lib/roles";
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
  head: () => ({ meta: meta({ description: "The Timmylist (TML) is a community based on ranking every Timmy level in Geometry Dash as accurately as we can.", image: "https://www.timmylist.org/logo.png", imageAlt: "" }) }),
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
function ChangeLine({ c, find }: { c: Change; find: (id: number | null) => Level | undefined }) {
  const chip = (l: { id: number | null; name: string | null }) => <LevelChip id={find(l.id) ? l.id : null} name={l.name} level={find(l.id)} className="bg-transparent text-secondary-foreground" />;
  const lvl = chip(c.level);
  const around = (
    <>
      {(c.above || c.below) && ", "}
      {c.above && <>above {chip(c.above)} {c.below && "and "}</>}
      {c.below && <>below {chip(c.below)}</>}
    </>
  );
  return (
    <li className="text-secondary-light [&_span]:text-white my-1">
      {lvl}{" "}
      {c.kind === "placed" && <>was placed at <span>#{c.to}</span>{around}</>}
      {c.kind === "raised" && <>was raised from <span>#{c.from}</span> to <span>#{c.to}</span>{around}</>}
      {c.kind === "lowered" && <>was lowered from <span>#{c.from}</span> to <span>#{c.to}</span>{around}</>}
      {c.kind === "removed" && <>was removed from the list</>}
      {c.kind === "swapped" && c.other && <>and {chip(c.other)} have been swapped, with {lvl} now sitting above at <span>#{c.to}</span></>}
      {c.kind === "legacy" && <>was moved from <span>#{c.from}</span> to <span>the legacy list</span></>}
      {c.kind === "unlegacy" && <>was moved from <span>the legacy list</span> to <span>#{c.to}</span>{around}</>}
      {c.kind === "pending" && <>was added as pending</>}
    </li>
  );
}
/** the day in the visitor's own way of writing dates, like AREDL */
const day = (d: string) => { const t = new Date(d); return d && !Number.isNaN(t.getTime()) ? t.toLocaleDateString() : d; };

function Changelog({ changes, levels }: { changes: Change[]; levels: Level[] }) {
  const [list, setList] = useList();
  const [page, setPage] = useState(1);
  const byId = useMemo(() => new Map(levels.map((l) => [String(l.id), l])), [levels]);
  const find = (id: number | null) => (id == null ? undefined : byId.get(String(id)));
  // AREDL shows 20 changes a page, grouped by day
  const mine = useMemo(() => changes.filter((c) => !!c.platformer === (list === "platformer")), [changes, list]);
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
        <ListTabs className="my-2" size="md" value={list} onChange={(l) => { setList(l); setPage(1); }} />
      </div>
      <div>
        <ScrollArea className="w-full min-h-[30vh] max-h-[30vh] h-[30vh] my-4">
          {days.map((d) => (
            <div key={d.date} className="mb-4 text-justify">
              <h3 className="font-bold text-primary mb-2">{day(d.date)}</h3>
              <ul className="pl-4 mr-8 list-disc">
                {d.items.map((c, i) => <ChangeLine key={i} c={c} find={find} />)}
              </ul>
            </div>
          ))}
          <Pager page={page} pages={pages} setPage={setPage} />
        </ScrollArea>
      </div>
    </section>
  );
}

/* ---------- 3. partners ---------- */
function Partner({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-col items-center w-40 rounded-xl transition-transform duration-500 hover:scale-105 cursor-pointer bg-background-darker" onClick={() => setOpen(true)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setOpen(true); }}>
        <img src={"/assets/partners/" + id + ".webp"} alt={name} className="mt-8 rounded-full w-10 h-10 md:w-24 md:h-24" />
        <h3 className="text-lg md:text-2xl mt-2 font-bold text-center">{id}</h3>
        <p className="text-sm md:text-base p-3 mt-1 text-center text-secondary-light">{name}</p>
      </div>
      {open && <PartnerDialog id={id} onClose={() => setOpen(false)} />}
    </>
  );
}
function Partners() {
  return (
    <section className="my-4 p-8 rounded-xl bg-background-darker">
      <h2 className="text-2xl font-bold  mb-4">OTHER WEBSITES/PARTNERS</h2>
      <p className="text-secondary-light mb-4">
        You can find below different lists/websites/resources integrated on our website and/or partnered with us! Click on their icon for more information about them!
      </p>
      <div className="flex flex-wrap gap-2 justify-start">{PARTNERS.map(([id, name]) => <Partner key={id} id={id} name={name} />)}</div>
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
/** a player with the icon of their role; the staff's names turn the colour of the button text on hover, supporters' stay white */
function Chip({ name, role, hover }: { name: string; role: string; hover: string }) {
  return (
    <div className={"flex items-center mb-1 p-1 rounded-md text-base bg-background-light hover:bg-primary transition-colors " + hover}>
      {roleIcon(role) ? <img src={roleIcon(role)} alt={role} className="w-4 h-4 mr-1" /> : <Code className="w-4 h-4 mr-1 text-white" aria-label={role} strokeWidth={2.5} />}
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
  // the name the way the player writes it
  const display = (n: string) => {
    const k = n.toLowerCase();
    return board.find((b) => b.name.toLowerCase() === k)?.name || levels.find((l) => (l.verifier || "").toLowerCase() === k)?.verifier || n;
  };
  const staff = staffOf(team).map((t) => ({ role: t.role, members: t.members.map(display) })), supporters = staff.find((t) => t.role === SUPPORTER);
  return (
    <div className="flex flex-col items-center gap-4">
      <section className="p-4 rounded-xl w-full bg-background-darker">
        <h2 className="m-2 text-center">LIST EDITORS</h2>
        {staff.filter((t) => t !== supporters).map((t) => (
          <div key={t.role} className="mb-3 text-center">
            <h3 className="mb-2 text-lg font-semibold">{t.role}s</h3>
            <div className="flex flex-wrap justify-center gap-1 ">
              {t.members.sort((a, b) => a.localeCompare(b)).map((n) => <Chip key={n} name={n} role={t.role} hover="hover:[&_p]:text-primary-foreground" />)}
            </div>
          </div>
        ))}
      </section>
      {supporters && (
        <section className="p-4 rounded-xl w-full bg-background-darker">
          <h2 className="m-4 text-center">SUPPORTERS</h2>
          <ScrollArea className="mb-3 h-[52vh] w-full overflow-x-hidden">
            <div className="flex flex-wrap justify-center gap-1 ">
              {supporters.members.map((n) => <Chip key={n} name={n} role={SUPPORTER} hover="hover:[&_p]:text-secondary-foreground" />)}
            </div>
          </ScrollArea>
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
