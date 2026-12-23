import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, createFileRoute, useParams } from "@tanstack/react-router";
import { ClockFading, Funnel, Star } from "lucide-react";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { SearchBar, Tabs } from "../components/aredl";
import { useAuth } from "../lib/auth";
import { BTN_DESTRUCTIVE, BTN_PRIMARY, BTN_SECONDARY, CheckBox, Dialog, Radio, SortArrow, SwitchRow } from "../components/SettingsDialog";

type ListOpts = { sort: "rank" | "points" | "created"; desc: boolean; hidePending: boolean; status: "all" | "done" | "todo"; from: string; to: string; tags: string[] };
const DEFAULT_OPTS: ListOpts = { sort: "rank", desc: false, hidePending: false, status: "all", from: "", to: "", tags: [] };

// AREDL's "List Search Settings" window
function ListSettings({ levels, value, loggedIn, onApply, onClose }: { levels: Level[]; value: ListOpts; loggedIn: boolean; onApply: (o: ListOpts) => void; onClose: () => void }) {
  const [o, setO] = useState(value);
  const set = (p: Partial<ListOpts>) => setO({ ...o, ...p });
  const tags = useMemo(() => [...new Set(levels.flatMap((l) => l.tags))].sort(), [levels]);
  const H = "clamp-[text-lg-xl-clamp] font-semibold mb-2";
  const POS = "p-4 text-lg ring-offset-background transition-colors placeholder:text-secondary-light focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 rounded-none hover:bg-transparent clamp-[text-sm-lg-clamp] w-18 px-2 py-1 text-center bg-transparent border-b border-secondary-light text-secondary-foreground focus:outline-none focus:border-primary";
  return (
    <Dialog title="List Search Settings" sub="Sort, filter, and display options for levels shown on the list." onClose={onClose}
      footer={<><button type="button" className={BTN_PRIMARY} onClick={() => onApply(o)}>Apply</button><button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button><button type="button" className={BTN_DESTRUCTIVE} onClick={() => onApply(DEFAULT_OPTS)}>Reset all</button></>}>
      <div className="grid gap-4 md:grid-cols-6">
        <div className="md:col-span-2">
          <h3 className={H}>Sort Type <SortArrow desc={o.desc} onClick={() => set({ desc: !o.desc })} /></h3>
          <div className="mb-4 bg-background-dark p-4 rounded-xl">
            <div className="flex flex-col gap-2">
              {([["rank", "Timmylist Rank"], ["points", "List Points"], ["created", "Creation Date"]] as const).map(([k, l]) => <Radio key={k} checked={o.sort === k} onChange={() => set({ sort: k })} label={l} />)}
            </div>
          </div>
          <h3 className={H}>Settings</h3>
          <div className="flex flex-col gap-3 bg-background-dark p-4 rounded-xl">
            <SwitchRow checked={o.hidePending} onChange={(v) => set({ hidePending: v })} label="Hide pending levels" />
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H}>Filters</h3>
          <div className="mb-4 bg-background-dark p-2 rounded-xl lg:h-[40vh]">
            <div className="scroll-area relative flex min-h-0 flex-col overflow-hidden h-full px-3">
              {loggedIn && (
                <div className="mb-4 p-2">
                  <h3 className="clamp-[text-sm-lg-clamp] font-semibold">Completion status:</h3>
                  <div className="flex flex-col gap-2 mb-2">
                    {([["all", "All Levels"], ["done", "Completed by User"], ["todo", "Not completed by User"]] as const).map(([k, l]) => <Radio key={k} checked={o.status === k} onChange={() => set({ status: k })} label={l} labelClass="clamp-[text-sm-lg-clamp]" />)}
                  </div>
                </div>
              )}
              <div className="clamp-[mb-1-4-clamp] p-2 rounded-xl">
                <h3 className="clamp-[text-sm-lg-clamp] font-semibold capitalize">position :</h3>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="clamp-[text-sm-lg-clamp] text-secondary-foreground">From</span>
                  <input className={POS} inputMode="numeric" value={o.from} onChange={(e) => set({ from: e.target.value.replace(/\D/g, "") })} placeholder="1" />
                  <span className="clamp-[text-sm-lg-clamp] text-secondary-foreground">To</span>
                  <input className={POS} inputMode="numeric" value={o.to} onChange={(e) => set({ to: e.target.value.replace(/\D/g, "") })} placeholder={String(levels.length)} />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H}>Tags</h3>
          <div className="bg-background-dark  lg:h-[40vh] rounded-lg p-4 w-full">
            <div className="flex items-center flex-wrap gap-2">
              {tags.length ? tags.map((t) => (
                <button key={t} type="button" onClick={() => set({ tags: o.tags.includes(t) ? o.tags.filter((x) => x !== t) : [...o.tags, t] })} className={clsx("px-2 py-1 clamp-[text-xs-sm-clamp] font-medium rounded cursor-pointer transition-colors", o.tags.includes(t) ? "bg-primary text-primary-foreground" : "bg-background-light text-secondary-light hover:bg-secondary hover:text-secondary-foreground")}>{t}</button>
              )) : <p className="text-secondary-light text-sm">No tags yet.</p>}
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

// AREDL's list page: the level list on the left, the level and its records on the right.
export const Route = createFileRoute("/list")({
  loader: () => get<Level[]>("/levels"),
  component: ListLayout,
});

function Sidebar({ levels }: { levels: Level[] }) {
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(false);
  const [newest, setNewest] = useState(false);
  const [opt, setOpt] = useState<ListOpts>(DEFAULT_OPTS);
  const A = useAuth();
  const [done, setDone] = useState<Set<string> | null>(null);
  useEffect(() => {
    const n = A.profile?.username; if (!n) { setDone(null); return; }
    get<{ records: { level: { id: number | string } | null }[] }>("/users/" + encodeURIComponent(n)).then((u) => setDone(new Set(u.records.map((r) => String(r.level?.id)))), () => setDone(null));
  }, [A.profile?.username]);
  const hidePending = opt.hidePending;
  const params = useParams({ strict: false }) as { id?: string };
  const active = useRef<HTMLAnchorElement>(null);
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    let out = levels.filter((l) => !!l.platformer === (mode === "platformer")).filter((l) => !hidePending || !l.pending).filter((l) => !k || l.name.toLowerCase().includes(k) || String(l.position) === k.replace("#", ""));
    const from = parseInt(opt.from, 10), to = parseInt(opt.to, 10);
    if (from) out = out.filter((l) => (l.position ?? 1e9) >= from);
    if (to) out = out.filter((l) => (l.position ?? 1e9) <= to);
    if (opt.tags.length) out = out.filter((l) => opt.tags.every((t) => l.tags.includes(t)));
    if (done && opt.status === "done") out = out.filter((l) => done.has(String(l.id)));
    if (done && opt.status === "todo") out = out.filter((l) => !done.has(String(l.id)));
    const key = (l: Level) => (opt.sort === "points" ? -l.points : opt.sort === "created" ? -(l.level_id || 0) : l.position ?? 1e9);
    out = out.slice().sort((a, b) => key(a) - key(b));
    if (opt.desc) out.reverse();
    return newest ? out.slice().reverse() : out;
  }, [levels, mode, q, hidePending, newest, opt, done]);
  useEffect(() => { active.current?.scrollIntoView({ block: "nearest" }); }, [params.id]);
  return (
    <section className="flex shrink-0 w-screen snap-center overflow-y-hidden lg:snap-none lg:shrink lg:basis-1/4 lg:min-w-0 lg:flex-col lg:w-max lg:flex-1 h-full lg:overflow-x-hidden bg-background-dark rounded-2xl">
      <div className="flex flex-col items-center gap-4 w-full">
        <div className="pt-4 pb-2 w-5/6">
          <Tabs size="md" tabs={[{ value: "classic", label: "classic" }, { value: "platformer", label: "platformer" }]} value={mode} onChange={setMode} />
        </div>
        <div className="flex justify-between items-center mb-2 w-11/12">
          <SearchBar value={q} onChange={setQ} />
          <div className="relative flex">
            <button type="button" aria-label="Filters" aria-expanded={filter} onClick={() => setFilter((f) => !f)} className={clsx("relative mx-2 transition-colors hover:text-secondary-foreground cursor-pointer", JSON.stringify(opt) !== JSON.stringify(DEFAULT_OPTS) ? "text-primary" : "text-secondary-light")}>
              <Funnel size={32} />
            </button>
            {filter && <ListSettings levels={levels} value={opt} loggedIn={!!done} onApply={(o) => { setOpt(o); setFilter(false); }} onClose={() => setFilter(false)} />}
            <button type="button" aria-label="Reverse the order" title="Reverse the order" onClick={() => setNewest((n) => !n)} className={clsx("relative mx-2 transition-colors hover:text-secondary-foreground cursor-pointer", newest ? "text-primary" : "text-secondary-light")}>
              <ClockFading size={32} />
            </button>
          </div>
        </div>
        <div className="relative flex min-h-0 flex-col overflow-hidden h-[calc(100vh-305px)] w-full">
          <div className="scroll-area min-h-0 flex-1 px-3 w-full">
            {shown.map((l) => {
              const on = String(l.id) === params.id;
              return (
                <Link
                  key={l.id}
                  ref={on ? active : undefined}
                  to="/list/$id"
                  params={{ id: String(l.id) }}
                  className={clsx(
                    "p-1.5 rounded-md my-0.5 group flex w-full items-center transition cursor-pointer focus-visible:bg-primary focus-visible:text-primary-foreground outline-none pl-3.5",
                    on ? "bg-primary hover:bg-primary text-primary-foreground hover:text-primary-foreground transition-none" : "bg-background-light-transparent hover:bg-secondary-light",
                  )}
                >
                  <p className="w-20 text-center clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp]">{l.position ? "#" + l.position : "-"}</p>
                  <p className="text-start clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp] truncate">{l.name}</p>
                  <Star className="size-6.5 ml-auto cursor-pointer transition-opacity opacity-0 group-hover:opacity-80 hover:opacity-100" />
                </Link>
              );
            })}
            {!shown.length && <p className="text-center text-secondary-light p-4">No levels found.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

function ListLayout() {
  const levels = Route.useLoaderData();
  return (
    <div className="flex h-[calc(100vh-120px)] overflow-y-hidden overflow-x-scroll snap-x snap-mandatory gap-x-2 lg:flex-1 lg:overflow-x-hidden lg:snap-none">
      <Sidebar levels={levels} />
      <Outlet />
    </div>
  );
}
