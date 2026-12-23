import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import clsx from "clsx";
import { Funnel } from "lucide-react";
import { get, type LeaderboardPage, type Level } from "../lib/api";
import { Flag, SearchBar, Tabs, fmtNum } from "../components/aredl";
import { PAGER_BASE, PAGER_ON, PAGER_OUTLINE, PAGER_SIZE } from "../lib/ui";
import { COUNTRIES } from "../lib/countries";
import { BTN_OUTLINE, BTN_PRIMARY, BTN_SECONDARY, CheckBox, Dialog, H3, Radio } from "../components/SettingsDialog";
import { Avatar } from "../components/Avatar";

type Tab = "users" | "countries" | "clans";
type Country = { rank: number; country: string; country_name: string; total_points: number; players: number; extremes: number };
type Clan = { tag: string | null; name: string | null; members: { name: string; total_points: number }[]; total_points: number };

export const Route = createFileRoute("/leaderboard")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab; country?: string } => ({ tab: s.tab === "countries" || s.tab === "clans" ? s.tab : undefined, country: typeof s.country === "string" && /^[a-z]{2}$/i.test(s.country) ? s.country.toLowerCase() : undefined }),
  loader: async () => {
    const [board, countries, clans, levels] = await Promise.all([
      get<LeaderboardPage>("/leaderboard?per_page=200"),
      get<Country[]>("/countries").catch(() => [] as Country[]),
      get<Clan[]>("/clans").catch(() => [] as Clan[]),
      get<Level[]>("/levels").catch(() => [] as Level[]),
    ]);
    return { board: board.data, countries, clans, levels };
  },
  head: () => ({ meta: [{ title: "Leaderboard" }] }),
  component: Leaderboard,
});

const TH = "h-12 text-left align-middle font-medium has-[[role=checkbox]]:pr-0 bg-primary text-primary-foreground !clamp-[text-xs-base-clamp] p-2";
const TD = "align-middle relative clamp-[text-xs-base-clamp] p-2";
const PER = 20;

// A table row that is a link as a whole, like AREDL's (an absolute <a> under the cell content).
function Row({ to, children }: { to: { to: string; params?: Record<string, string> }; children: ReactNode[] }) {
  return (
    <tr className="border-b group relative cursor-pointer hover:bg-secondary transition-colors h-5">
      {children.map((c, i) => (
        <td key={i} className={clsx(TD, i >= 2 && "hidden lg:table-cell")}>
          <div className="relative z-1 pointer-events-none [&_a]:pointer-events-auto">{c}</div>
          <Link {...(to as { to: "/" })} className="absolute inset-0 z-0 cursor-pointer" tabIndex={i ? -1 : 0} aria-hidden={i ? true : undefined} />
        </td>
      ))}
    </tr>
  );
}

type SortBy = "total" | "points" | "count" | "hardest";

// AREDL's "Leaderboard Settings" window, and its "Select Country" / "Select Clan" pickers
function LeaderboardSettings({ sortBy, cc, clan, clans, onApply, onClose }: { sortBy: SortBy; cc: string; clan: string; clans: string[]; onApply: (o: { sortBy: SortBy; cc: string; clan: string }) => void; onClose: () => void }) {
  const [o, setO] = useState({ sortBy, cc, clan });
  const [pick, setPick] = useState<"country" | "clan" | null>(null);
  const cname = (c: string) => COUNTRIES.find((x) => x[0] === c)?.[1] || c.toUpperCase();
  return (
    <>
      <Dialog title="Leaderboard Settings" onClose={onClose} padded
        footer={<><button type="button" className={BTN_PRIMARY} onClick={() => onApply(o)}>Apply</button><button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button></>}>
        <div className="grid lg:grid-flow-col gap-2 lg:gap-12 mt-4">
          <div>
            <h3 className={H3}>Sort By</h3>
            <div className="flex flex-col space-y-2">
              <div role="radiogroup" className="flex flex-col gap-2 bg-background-dark h-[30vh] p-4 rounded-xl">
                {([["total", "Points (with packs)"], ["points", "Points"], ["count", "Timmy Count"], ["hardest", "Hardest Level"]] as const).map(([k, l]) => <Radio key={k} checked={o.sortBy === k} onChange={() => setO({ ...o, sortBy: k })} label={l} />)}
              </div>
            </div>
          </div>
          <div>
            <h3 className={H3 + " "}>Selected Country</h3>
            <button type="button" className={BTN_OUTLINE} onClick={() => setPick("country")}>
              <span className="text-secondary-foreground flex gap-2 items-center">{o.cc ? <><img className="h-4" src={"/assets/flags/" + o.cc + ".svg"} alt="" />{cname(o.cc)}</> : "🌍 Global"}</span>
            </button>
          </div>
          <div>
            <h3 className={H3 + " "}>Selected Clan</h3>
            <button type="button" className={BTN_OUTLINE} onClick={() => setPick("clan")}>
              <span className="text-secondary-foreground flex gap-2 items-center">{o.clan ? "[" + o.clan + "]" : "None"}</span>
            </button>
          </div>
        </div>
      </Dialog>
      {pick === "country" && <Picker title="Select Country" head="Country" value={o.cc} items={COUNTRIES.map(([c, n]) => ({ key: c, label: n, img: "/assets/flags/" + c + ".svg" }))} onClose={() => setPick(null)} onSave={(v) => { setO({ ...o, cc: v }); setPick(null); }} />}
      {pick === "clan" && <Picker title="Select Clan" head="Clan" value={o.clan} items={clans.map((t) => ({ key: t, label: "[" + t + "]" }))} onClose={() => setPick(null)} onSave={(v) => { setO({ ...o, clan: v }); setPick(null); }} />}
    </>
  );
}

function Picker({ title, head, value, items, onSave, onClose }: { title: string; head: string; value: string; items: { key: string; label: string; img?: string }[]; onSave: (v: string) => void; onClose: () => void }) {
  const [sel, setSel] = useState(value);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const PERP = 9, list = items.filter((i) => !q.trim() || i.label.toLowerCase().includes(q.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(list.length / PERP));
  return (
    <Dialog title={title} onClose={onClose}
      footer={<><button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button><button type="button" className={BTN_PRIMARY} onClick={() => onSave(sel)}>Save</button></>}>
      <div className="flex flex-col gap-2 mt-2">
        <div className="flex flex-col gap-2 lg:gap-0 lg:flex-row lg:justify-between">
          <div className="flex-1"><SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} /></div>
          <div className="flex items-center"><Pager page={page} pages={pages} setPage={setPage} /></div>
        </div>
        <div className="rounded-lg border overflow-hidden">
          <div className="relative w-full overflow-auto">
            <table className="w-full caption-bottom text-sm">
              <thead className="[&_tr]:border-b"><tr className="border-b transition-colors hover:bg-muted/50"><th className="h-12 text-left align-middle font-medium text-muted-foreground p-2 lg:p-4" /><th className="h-12 text-left align-middle font-medium text-muted-foreground p-2 lg:p-4">{head}</th></tr></thead>
              <tbody>
                {list.slice((page - 1) * PERP, page * PERP).map((i) => (
                  <tr key={i.key} className="border-b group cursor-pointer hover:bg-secondary transition-colors" onClick={() => setSel(sel === i.key ? "" : i.key)}>
                    <td className="align-middle p-2 lg:p-4 w-20"><div className="h-full flex items-center justify-center"><CheckBox checked={sel === i.key} onChange={() => {}} label="" /></div></td>
                    <td className="align-middle p-2 lg:p-4"><div className="flex items-center space-x-2">{i.img && <img className="min-w-8 min-h-8 max-w-8 max-h-8 object-contain h-8 w-8" src={i.img} alt="" />}<p>{i.label}</p></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="ml-6 py-2"><div className="inline-flex flex-wrap items-center gap-2"><div className="flex items-center gap-2">Selected {head.toLowerCase()}: {sel ? items.find((i) => i.key === sel)?.label : "None"}</div></div></div>
      </div>
    </Dialog>
  );
}

function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (n: number) => void }) {
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <div className="flex items-center justify-center space-x-2">
      <button type="button" className={clsx(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      {nums.map((n) => (
        <button key={n} type="button" className={clsx(PAGER_BASE, n === page ? PAGER_ON : PAGER_OUTLINE, PAGER_SIZE)} onClick={() => setPage(n)} aria-current={n === page ? "page" : undefined}>{n}</button>
      ))}
      <button type="button" className={clsx(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
    </div>
  );
}

function Leaderboard() {
  const { board, countries, clans } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/leaderboard" });
  const tab: Tab = search.tab ?? "users";
  const setTab = (t: Tab) => { setPage(1); navigate({ search: { tab: t === "users" ? undefined : t }, replace: true }); };
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState(false);
  const [cc, setCc] = useState(() => search.country ?? "");
  const [clanTag, setClanTag] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("total");
  const [loadedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const mins = Math.floor((now - loadedAt) / 60000);
  const k = q.trim().toLowerCase();

  const users = useMemo(() => {
    const clanSet = clanTag ? new Set((clans.find((c) => c.tag === clanTag)?.members || []).map((m) => m.name.toLowerCase())) : null;
    const out = (mode === "classic" ? board : []).filter((u) => (!k || u.name.toLowerCase().includes(k)) && (!cc || u.country === cc) && (!clanSet || clanSet.has(u.name.toLowerCase())));
    if (sortBy === "total") return out;
    const key = (u: (typeof out)[number]) => (sortBy === "points" ? -u.level_points : sortBy === "count" ? -u.extremes : u.hardest?.position ?? 1e9);
    return out.slice().sort((a, b) => key(a) - key(b));
  }, [board, k, mode, cc, clanTag, clans, sortBy]);
  const cs = useMemo(() => (mode === "classic" ? countries : []).filter((c) => !k || c.country_name.toLowerCase().includes(k)), [countries, k, mode]);
  const cl = useMemo(() => (mode === "classic" ? clans : []).filter((c) => !k || (c.name || "").toLowerCase().includes(k) || (c.tag || "").toLowerCase().includes(k)), [clans, k, mode]);
  const total = tab === "users" ? users.length : tab === "countries" ? cs.length : cl.length;
  const pages = Math.max(1, Math.ceil(total / PER));
  const slice = <T,>(a: T[]) => a.slice((page - 1) * PER, page * PER);
  const tabs = <Tabs size="lg" tabs={[{ value: "users", label: "Users" }, { value: "countries", label: "Countries" }, { value: "clans", label: "Clans" }]} value={tab} onChange={setTab} />;

  return (
    <div>
      <div className="bg-background-dark rounded-2xl py-4 px-[clamp(0.5rem,-2rem+6.25vw,3rem)]">
        <div className="flex flex-col lg:flex-row items-center justify-between mr-3">
          <div className="flex flex-col lg:flex-row items-center lg:gap-12">
            <div className="flex items-center">
              <h1 className="text-secondary-foreground text-[clamp(3rem,2.252rem+1.87vw,3.75rem)] leading-[clamp(3rem,2.252rem+1.87vw,3.75rem)] font-semibold">Leaderboard</h1>
            </div>
            <div className="my-2">
              <Tabs size="lg" tabs={[{ value: "classic", label: "classic" }, { value: "platformer", label: "platformer" }]} value={mode} onChange={(m) => { setMode(m); setPage(1); }} />
            </div>
          </div>
          <div className="hidden lg:flex self-end mr-4">Last updated {mins < 1 ? "just now" : mins + " minute" + (mins === 1 ? "" : "s") + " ago"}</div>
        </div>
        <div className="relative flex min-h-0 flex-col overflow-hidden w-full h-[calc(100vh-230px)]">
          <div className="scroll-area min-h-0 flex-1 px-3 w-full">
            <div className="mr-4">
              <div className="relative w-full flex flex-col gap-2">
                <div className="flex mx-auto lg:hidden">{tabs}</div>
                <div className="flex w-full justify-between items-center py-2">
                  <div className="flex w-full gap-4">
                    <SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} />
                    <div className="flex gap-2 items-center relative">
                      <button type="button" aria-label="Filters" aria-expanded={filter} onClick={() => setFilter((f) => !f)}>
                        <Funnel size={40} className={clsx("mx-2 transition-colors hover:text-secondary-foreground cursor-pointer", cc || clanTag || sortBy !== "total" ? "text-primary" : "text-secondary-light")} />
                      </button>
                      {filter && <LeaderboardSettings sortBy={sortBy} cc={cc} clan={clanTag} clans={clans.map((c) => c.tag || "").filter(Boolean)} onClose={() => setFilter(false)} onApply={(o) => { setSortBy(o.sortBy); setCc(o.cc); setClanTag(o.clan); setPage(1); setFilter(false); }} />}
                      <div className="hidden lg:block">{tabs}</div>
                    </div>
                  </div>
                  <div className="items-center space-x-2 py-4 pl-4 hidden md:flex">
                    <Pager page={page} pages={pages} setPage={setPage} />
                  </div>
                </div>
                <div className="rounded-lg border overflow-hidden">
                  <div className="relative w-full overflow-auto">
                    <table className="w-full caption-bottom text-sm">
                      <thead className="[&_tr]:border-b">
                        {tab === "users" && (
                          <tr className="border-b"><th className={TH}>Rank</th><th className={TH}>Player</th><th className={clsx(TH, "hidden lg:table-cell")}>Points (with packs)</th><th className={clsx(TH, "hidden lg:table-cell")}>Hardest</th><th className={clsx(TH, "hidden lg:table-cell")}>Timmy count</th></tr>
                        )}
                        {tab === "countries" && (
                          <tr className="border-b"><th className={TH}>Rank</th><th className={TH}>Country</th><th className={clsx(TH, "hidden lg:table-cell")}>Points</th><th className={clsx(TH, "hidden lg:table-cell")}>Players</th><th className={clsx(TH, "hidden lg:table-cell")}>Timmy count</th></tr>
                        )}
                        {tab === "clans" && (
                          <tr className="border-b"><th className={TH}>Rank</th><th className={TH}>Clan</th><th className={clsx(TH, "hidden lg:table-cell")}>Points</th><th className={clsx(TH, "hidden lg:table-cell")}>Members</th></tr>
                        )}
                      </thead>
                      <tbody>
                        {tab === "users" &&
                          slice(users).map((u) => (
                            <Row key={u.name} to={{ to: "/profile/user/$name", params: { name: u.name } }}>
                              {[
                                <h2 key="r" className="clamp-[text-lg-2xl-clamp]">#{u.rank}</h2>,
                                <div key="p" className="flex items-center gap-x-2">
                                  <Avatar name={u.name} badge={u.featured_badge} className="size-9 mr-1 z-30" />
                                  <Flag cc={u.country} />
                                  <div className="hidden lg:flex items-center">
                                    {u.clan?.tag && (
                                      <Link to="/profile/clan/$tag" params={{ tag: u.clan.tag }}><div className="group rounded-sm cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors text-[1.3rem] font-bold text-secondary-foreground bg-transparent p-1"><p>[{u.clan.tag}]</p></div></Link>
                                    )}
                                    <h3 className="font-bold text-[1.3rem]">{u.name}</h3>
                                  </div>
                                  <div className="flex-col lg:hidden py-[0.2rem]">
                                    <div className="flex items-center">
                                      {u.clan?.tag && <div className="rounded-sm text-[1.1rem] font-bold text-secondary-foreground p-1"><p>[{u.clan.tag}]</p></div>}
                                      <h3 className="font-bold text-[1.1rem]">{u.name}</h3>
                                    </div>
                                    <div className="h-1" />
                                    <h3 className="text-secondary-light text-[1.2em]">{fmtNum(u.total_points)}pts</h3>
                                  </div>
                                </div>,
                                <h3 key="pt" className="text-secondary-light font-bold text-[1.2em]">{fmtNum(u.total_points)} points</h3>,
                                u.hardest ? (
                                  <Link key="h" to="/list/$id" params={{ id: String(u.hardest.id) }}>
                                    <div className="group rounded-sm cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors font-bold text-[1.2rem] text-secondary-light p-1 bg-transparent w-fit"><p>{u.hardest.name}</p></div>
                                  </Link>
                                ) : <span key="h" className="text-secondary-light">-</span>,
                                <h3 key="c" className="text-secondary-light font-bold text-[1.2rem]">{u.extremes} timmys</h3>,
                              ]}
                            </Row>
                          ))}
                        {tab === "countries" &&
                          slice(cs).map((c) => (
                            <Row key={c.country} to={{ to: "/profile/country/$cc", params: { cc: c.country } }}>
                              {[
                                <h2 key="r" className="clamp-[text-lg-2xl-clamp]">#{c.rank}</h2>,
                                <div key="n" className="flex items-center gap-x-3"><img className="min-w-8 min-h-8 max-w-8 max-h-8 object-contain" src={"/assets/flags/" + c.country + ".svg"} alt="" /><h3 className="font-bold text-[1.3rem]">{c.country_name}</h3></div>,
                                <h3 key="p" className="text-secondary-light font-bold text-[1.2em]">{fmtNum(c.total_points)} points</h3>,
                                <h3 key="pl" className="text-secondary-light font-bold text-[1.2rem]">{c.players} players</h3>,
                                <h3 key="e" className="text-secondary-light font-bold text-[1.2rem]">{c.extremes} timmys</h3>,
                              ]}
                            </Row>
                          ))}
                        {tab === "clans" &&
                          slice(cl).map((c, i) => (
                            <Row key={(c.tag || "") + i} to={{ to: "/profile/clan/$tag", params: { tag: c.tag || c.name || "" } }}>
                              {[
                                <h2 key="r" className="clamp-[text-lg-2xl-clamp]">#{(page - 1) * PER + i + 1}</h2>,
                                <div key="n" className="flex items-center gap-x-2"><p className="text-[1.3rem] font-bold text-secondary-foreground">[{c.tag}]</p><h3 className="font-bold text-[1.3rem]">{c.name}</h3></div>,
                                <h3 key="p" className="text-secondary-light font-bold text-[1.2em]">{fmtNum(c.total_points)} points</h3>,
                                <h3 key="m" className="text-secondary-light font-bold text-[1.2rem]">{c.members.length} members</h3>,
                              ]}
                            </Row>
                          ))}
                        {total === 0 && (
                          <tr><td colSpan={5} className="p-6 text-center text-secondary-light">{mode === "platformer" ? "No platformer records yet." : "No results."}</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="flex justify-center md:hidden py-2"><Pager page={page} pages={pages} setPage={setPage} /></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
