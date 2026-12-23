import { useMemo, useState } from "react";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { get, type LeaderboardPage, type Level, type Profile } from "../lib/api";
import { Flag, LevelRow, SearchBar, Tabs, fmtDate, fmtNum } from "../components/aredl";
import { Avatar } from "../components/Avatar";
import { BadgesDialog } from "../components/BadgesDialog";
import { tierOf, TEXT_SHADOW } from "../lib/packs";

export const Route = createFileRoute("/profile/user/$name")({
  loader: async ({ params }) => {
    const [user, levels, board] = await Promise.all([
      get<Profile>("/users/" + encodeURIComponent(params.name)).catch(() => { throw notFound(); }),
      get<Level[]>("/levels").catch(() => [] as Level[]),
      get<LeaderboardPage>("/leaderboard?per_page=200").catch(() => null),
    ]);
    return { user, levels, board: board?.data ?? [] };
  },
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: loaderData.user.name + "'s Profile" }] : [] }),
  component: ProfilePage,
  notFoundComponent: () => (
    <div className="p-4"><section className="bg-background-dark rounded-2xl p-8 text-center"><h2 className="text-2xl mb-2">Player not found</h2><p className="text-secondary-light">Nobody with that name is on the Timmylist.</p></section></div>
  ),
});

const short = (n: number) => (n >= 1000 ? (n / 1000).toFixed(2).replace(/\.?0+$/, "") + "k" : fmtNum(n));

function BigStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-center text-secondary-foreground">
      <p className="text-[clamp(1.25rem,0.25rem+2.5vw,2.25rem)] lg:text-[clamp(1.125rem,1.001rem+0.31vw,1.25rem)] leading-none uppercase">{label}</p>
      <span className="text-[clamp(2.25rem,0.75rem+3.75vw,3.75rem)] lg:text-[clamp(1.25rem,0.25rem+2.5vw,2.25rem)] leading-tight font-semibold text-secondary-foreground"><button type="button" title={fmtNum(value)}>{short(value)}</button></span>
    </div>
  );
}

const SECTION = "mt-8 text-center px-[clamp(0.75rem,0.002rem+1.87vw,1.5rem)]";
const SECTION_H = "text-[clamp(1.75rem,1.25rem+1.25vw,2.25rem)] lg:text-[clamp(1.125rem,0.501rem+1.56vw,1.75rem)] font-semibold uppercase";

function RankBox({ title, icon, rows }: { title: string; icon: string; rows: [string, string][] }) {
  return (
    <div className={SECTION}>
      <h3 className={SECTION_H}><img className="inline h-6 mr-2 align-[-3px]" src={"/icons/" + icon + ".svg"} alt="" />{title}</h3>
      <div className="mt-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between border-b py-2"><span className="text-secondary-foreground">{k}</span><span>{v}</span></div>
        ))}
      </div>
    </div>
  );
}

// AREDL's "Records Breakdown": how many of the player's levels carry each tag.
function Breakdown({ user, levels }: { user: Profile; levels: Level[] }) {
  const [tab, setTab] = useState<"tags" | "creators">("tags");
  const done = user.records.map((r) => levels.find((l) => String(l.id) === String(r.level?.id))).filter(Boolean) as Level[];
  const count = new Map<string, number>();
  for (const l of done) for (const t of tab === "tags" ? l.tags : [l.publisher, ...l.creators].filter(Boolean) as string[]) count.set(t, (count.get(t) || 0) + 1);
  const rows = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const max = rows[0]?.[1] || 1;
  return (
    <div className={SECTION}>
      <h3 className={SECTION_H}><img className="inline h-8 mr-2 align-[-6px]" src="/icons/tagsIcon.svg" alt="" />Records Breakdown</h3>
      <div className="mt-4">
        <Tabs size="text-xl" tabs={[{ value: "tags", label: "Tags" }, { value: "creators", label: "Creators" }]} value={tab} onChange={setTab} />
        <div className="mt-4 text-left px-[clamp(0.75rem,0.002rem+1.87vw,1.5rem)]">
          <div className="flex flex-col gap-2">
            {rows.map(([name, n]) => (
              <div key={name} className="flex items-center gap-2">
                <div className="w-28 text-sm text-neutral-200 truncate">{name}</div>
                <div className="relative overflow-hidden rounded flex-1 bg-background-light" role="progressbar" style={{ width: "100%", height: "1rem" }}>
                  <div className="block bg-primary" style={{ width: (n / max) * 100 + "%", height: "100%", transition: "width 500ms, background-color 150ms" }} />
                </div>
                <div className="text-xs text-neutral-400 w-8 text-right">{n}</div>
              </div>
            ))}
            {!rows.length && <p className="text-sm text-secondary-light text-center">{tab === "tags" ? "None of these levels have tags yet." : "No creators listed yet."}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

// AREDL's "Recommended Level": a level the player hasn't beaten, near the difficulty they usually play. Easier/Skip/Harder move it.
function Recommended({ user, levels }: { user: Profile; levels: Level[] }) {
  const doneIds = new Set(user.records.map((r) => String(r.level?.id)));
  const ranked = levels.filter((l) => l.position && !l.platformer).sort((a, b) => a.position! - b.position!);
  const todo = ranked.filter((l) => !doneIds.has(String(l.id)));
  const pos = user.records.map((r) => r.level?.position).filter((x): x is number => !!x);
  const avg = pos.length ? pos.reduce((a, b) => a + b, 0) / pos.length : ranked.length;
  const start = todo.length ? todo.reduce((bi, l, i) => (Math.abs(l.position! - avg) < Math.abs(todo[bi].position! - avg) ? i : bi), 0) : -1;
  const [i, setI] = useState(start);
  const [skipped, setSkipped] = useState<string[]>([]);
  const pool = todo.filter((l) => !skipped.includes(String(l.id)));
  const cur = pool[Math.max(0, Math.min(pool.length - 1, i))];
  const OUTLINE = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg border border-input bg-transparent hover:bg-accent hover:text-primary-foreground h-10 px-4 py-2";
  return (
    <div className={SECTION}>
      <h3 className={SECTION_H}><img className="inline h-10 mr-3 align-[-10px]" src="/icons/lightbulbIcon.svg" alt="" />Recommended Level</h3>
      <div className="mt-4 text-left bg-background-light p-4 rounded-xl shadow-lg space-y-4">
        {cur ? (
          <>
            <div className="flex flex-col gap-1">
              <div className="inline-flex flex-row flex-wrap items-center gap-2">
                <Link to="/list/$id" params={{ id: String(cur.id) }}>
                  <div className="group rounded-sm px-1 bg-background-light cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors inline-block text-xl sm:text-2xl font-extrabold text-primary leading-tight"><p>#{cur.position} {cur.name}</p></div>
                </Link>
              </div>
              <p className="text-xs text-neutral-500">Based on the positions of the levels you have beaten.</p>
            </div>
            <div className="text-sm text-neutral-300 space-y-1">
              <div><span className="font-semibold text-white">Position: </span>#{cur.position}</div>
              <div><span className="font-semibold text-white">List Points: </span>{cur.points}</div>
              {cur.verifier && <div><span className="font-semibold text-white">Verifier: </span>{cur.verifier}</div>}
            </div>
            <div className="flex justify-center gap-x-4">
              <button type="button" className={OUTLINE} onClick={() => setI((x) => Math.min(pool.length - 1, x + 1))}>Easier</button>
              <button type="button" className={OUTLINE} onClick={() => setSkipped((s) => [...s, String(cur.id)])}>Skip</button>
              <button type="button" className={OUTLINE} onClick={() => setI((x) => Math.max(0, x - 1))}>Harder</button>
            </div>
          </>
        ) : (
          <p className="text-sm text-neutral-300">{todo.length ? "No more levels to suggest." : "This player has beaten every level on the list!"}</p>
        )}
      </div>
    </div>
  );
}

function ProfilePage() {
  const { user, levels, board } = Route.useLoaderData();
  const [tab, setTab] = useState<"completed" | "created" | "packs">("completed");
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [q, setQ] = useState("");
  const [desc, setDesc] = useState(true);
  const [badges, setBadges] = useState(false);
  const lv = (id: number | string | undefined) => levels.find((l) => String(l.id) === String(id));
  const recs = useMemo(() => user.records.filter((r) => r.level && !!lv(r.level.id)?.platformer === (mode === "platformer")), [user, mode, levels]);
  const k = q.trim().toLowerCase();
  const done = recs.filter((r) => !k || (r.level?.name || "").toLowerCase().includes(k)).sort((a, b) => ((a.level?.position || 1e9) - (b.level?.position || 1e9)) * (desc ? 1 : -1));
  const countryRank = (() => {
    const same = board.filter((b) => b.country === user.country);
    const i = same.findIndex((b) => b.name === user.name);
    return i >= 0 ? "#" + (i + 1) : "-";
  })();
  const byCount = [...board].sort((a, b) => b.extremes - a.extremes);
  const countRank = (() => { const i = byCount.findIndex((b) => b.name === user.name); return i >= 0 ? "#" + (byCount.filter((b) => b.extremes > byCount[i].extremes).length + 1) : "-"; })();
  const hardRank = (() => {
    if (!user.hardest?.position) return "-";
    return "#" + (board.filter((b) => (b.hardest?.position || 1e9) < (user.hardest!.position || 1e9)).length + 1);
  })();
  const levelRank = (() => { const s = [...board].sort((a, b) => b.level_points - a.level_points); const i = s.findIndex((b) => b.name === user.name); return i >= 0 ? "#" + (s.filter((b) => b.level_points > s[i].level_points).length + 1) : "-"; })();

  return (
    <div>
      <main className="h-full flex justify-center">
        <div className="flex flex-col items-center gap-4 w-full h-full bg-background-dark rounded-2xl py-4">
          <div className="flex flex-col lg:flex-row w-full justify-center items-center lg:items-start lg:justify-start">
            <div className="flex flex-col w-full lg:w-2/6 lg:px-2">
              <div className="relative flex min-h-0 flex-col overflow-hidden lg:p-4 lg:h-[calc(100vh-150px)]">
                <div className="scroll-area min-h-0 flex-1 px-3 w-full">
                  <div className="flex flex-col items-center text-center w-full mt-4">
                    <Avatar name={user.name} badge={user.featured_badge} className="size-40 mb-2" smallBadge onBadgeClick={() => setBadges(true)} />
                    {badges && <BadgesDialog name={user.name} onClose={() => setBadges(false)} />}
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Flag cc={user.country} />
                      <p className="text-[clamp(1.75rem,1.25rem+1.25vw,2.25rem)] lg:text-[clamp(1.75rem,1.25rem+1.25vw,2.25rem)] leading-[1.5] font-medium text-secondary-foreground">{user.name}</p>
                    </div>
                    {user.clan?.tag && (
                      <span className="clamp-text-xl-3xl lg:text-[clamp(1.25rem,0.75rem+1.25vw,1.75rem)] leading-none text-primary uppercase hover:scale-110 transition-all">
                        <Link to="/profile/clan/$tag" params={{ tag: user.clan.tag }}>Clan: {user.clan.tag}</Link>
                      </span>
                    )}
                  </div>
                  <p className="text-center text-secondary-light mt-2">This user hasn&apos;t provided a description yet.</p>
                  <div className="w-10/12 mx-auto mt-2">
                    <Tabs size="text-[clamp(0.875rem,0.499rem+0.94vw,1.25rem)]" tabs={[{ value: "classic", label: "Classic (" + user.records.length + ")" }, { value: "platformer", label: "Platformer (0)" }]} value={mode} onChange={setMode} />
                  </div>
                  <div className="flex justify-center items-center mt-6 gap-2">
                    <BigStat label="Level Points" value={user.level_points} />
                    <BigStat label="Total Points" value={user.total_points} />
                    <BigStat label="Pack Points" value={user.pack_points} />
                  </div>
                  <RankBox title="Global Rankings" icon="globalRank" rows={[["Points Rank", levelRank], ["Points Rank (with packs)", user.rank ? "#" + user.rank : "-"], ["Timmy Count Rank", countRank], ["Hardest Level Rank", hardRank]]} />
                  <RankBox title="Country Rankings" icon="countryRank" rows={[["Points Rank (with packs)", countryRank], ["Country", user.country_name]]} />
                  <Breakdown user={user} levels={levels} />
                  <Recommended user={user} levels={levels} />
                </div>
              </div>
            </div>
            <section className="w-full p-2 lg:px-8 lg:w-4/6 text-justify">
              <Tabs size="text-[clamp(0.875rem,0.499rem+0.94vw,1.25rem)]" tabs={[{ value: "completed", label: "Completed (" + done.length + ")" }, { value: "created", label: "Created (" + user.created.length + ")" }, { value: "packs", label: "Packs (" + user.packs.length + ")" }]} value={tab} onChange={setTab} />
              <div className="w-full h-[calc(100vh-240px)] mt-2">
                <div className="scroll-area h-full px-3 w-full">
                  {tab === "completed" && (
                    <>
                      <div className="group relative z-10 px-2 shrink-0">
                        <div className="absolute inset-x-0 top-0 h-8 z-0" />
                        <div className="pt-2 mb-2 relative z-10 overflow-hidden max-h-0 opacity-0 transition-all duration-300 ease-in-out group-hover:max-h-16 group-hover:opacity-100 focus-within:max-h-16 focus-within:opacity-100">
                          <div className="flex gap-2 justify-start">
                            <SearchBar value={q} onChange={setQ} className="max-w-lg" />
                            <button type="button" onClick={() => setDesc((d) => !d)} className="flex items-center max-w-full p-4 text-lg cursor-pointer transition-colors text-secondary-foreground w-fit bg-background-darker rounded-xl">
                              {desc ? "Descending" : "Ascending"}
                              <ChevronDown className={"min-h-5 min-w-5 max-h-5 max-w-5 transition-all text-primary " + (desc ? "" : "rotate-180")} />
                            </button>
                          </div>
                        </div>
                      </div>
                      {done.map((r) => (
                        <LevelRow key={String(r.level!.id)} id={r.level!.id} position={r.level!.position} name={r.level!.name} sub={"+" + fmtNum(lv(r.level!.id)?.points ?? 0) + " points" + (r.achieved_at ? " | " + fmtDate(r.achieved_at) : "") + (r.is_verification ? " | Verified" : "")} thumb={lv(r.level!.id)?.thumbnail} video={r.video_url} />
                      ))}
                      {!done.length && <p className="text-secondary-light p-2">No completed levels.</p>}
                    </>
                  )}
                  {tab === "created" &&
                    (user.created.length ? user.created.map((l) => <LevelRow key={String(l.id)} id={l.id} position={l.position} name={l.name} sub={"+" + fmtNum(lv(l.id)?.points ?? 0) + " points"} thumb={lv(l.id)?.thumbnail} />) : <p className="text-secondary-light p-2">No created levels.</p>)}
                  {tab === "packs" &&
                    (user.packs.length ? (
                      <div className="flex flex-col gap-2">
                        {user.packs.map((p) => {
                          const t = tierOf(p.tier);
                          return (
                            <Link key={p.name} to="/packs/$id" params={{ id: p.name }} className="flex justify-between items-center p-3 rounded-xl bg-background-light hover:bg-background-semi-light transition-colors">
                              <div className="flex items-center gap-3">
                                <div className="rounded-sm px-2 py-1 font-medium text-secondary-foreground text-sm" style={{ background: t.bg, textShadow: TEXT_SHADOW }}>{t.label}</div>
                                <p className="text-xl font-semibold">{p.name}</p>
                              </div>
                              <p className="text-secondary-light">+{fmtNum(p.points)} points</p>
                            </Link>
                          );
                        })}
                      </div>
                    ) : <p className="text-secondary-light p-2">No finished packs.</p>)}
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
