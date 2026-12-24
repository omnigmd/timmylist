import { ScrollView } from "../components/ui/scroll";
import { Tooltip } from "radix-ui";
import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { get, type LeaderboardPage, type Level, type Profile } from "../lib/api";
import { Flag, LevelRow, SearchBar, Tabs, fmtDate, fmtNum } from "../components/aredl";
import { Avatar } from "../components/Avatar";
import { SortMenus } from "../components/Menu";
import { usePageBackground } from "../components/Background";
import { useAuth } from "../lib/auth";
import { NLW_TIERS } from "../lib/nlw";
import { ThemedImg } from "../components/ThemedImg";
import { BadgesDialog } from "../components/BadgesDialog";
import { tierOf, TEXT_SHADOW } from "../lib/packs";

// AREDL keeps the open tabs in the address (?list=platformer&breakdown=nlw&tab=packs); defaults are left out
type ProfileSearch = { list?: "platformer"; breakdown?: "nlw"; tab?: "created" | "packs" };
export const Route = createFileRoute("/profile/user/$name")({
  validateSearch: (s: Record<string, unknown>): ProfileSearch => ({
    ...(s.list === "platformer" ? { list: "platformer" as const } : {}),
    ...(s.breakdown === "nlw" ? { breakdown: "nlw" as const } : {}),
    ...(s.tab === "created" || s.tab === "packs" ? { tab: s.tab } : {}),
  }),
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

// Settings > Display: "Compact points display" (on by default) shortens big numbers to 6.06k, like AREDL
const compact = () => { try { return localStorage.getItem("tml-compact") !== "0"; } catch { return true; } };
const short = (n: number) => (n >= 1000 && compact() ? (n / 1000).toFixed(2).replace(/\.?0+$/, "") + "k" : fmtNum(n));

const POINTS_TIP = "z-50 overflow-hidden rounded-md border bg-popover px-2 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2";
function BigStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-center text-secondary-foreground">
      <p className="clamp-[text-xl-4xl-clamp] lg:clamp-[text-lg-xl-clamp] leading-[1!important] uppercase">{label}</p>
      <span className="clamp-[text-4xl-6xl-clamp] leading-[1.25!important] lg:clamp-[text-xl-4xl-clamp] font-semibold text-secondary-foreground">{value >= 1000 && compact() ? (
        // AREDL: compact points show the exact value in a tooltip below
        <Tooltip.Root>
          <Tooltip.Trigger asChild><button type="button">{short(value)}</button></Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content side="bottom" sideOffset={4} className={POINTS_TIP}><p>{Math.round(value * 10) / 10}</p></Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      ) : <button type="button">{short(value)}</button>}</span>
    </div>
  );
}

const SECTION = "mt-8 text-center clamp-[px-3-6-clamp]";
const SECTION_H = "clamp-[text-2xl-4xl-clamp] lg:clamp-[text-lg-2xl-clamp] font-semibold uppercase";

function RankBox({ title, icon, rows }: { title: string; icon: string; rows: [string, string][] }) {
  return (
    <div className={SECTION}>
      <h3 className={SECTION_H}><ThemedImg name={icon as "globalRank"} alt={icon === "globalRank" ? "global rank icon" : "country rank icon"} className="inline h-6 mr-2" />{title}</h3>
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
  const search = Route.useSearch();
  const go = Route.useNavigate();
  const tab: "tags" | "nlw" = search.breakdown ?? "tags";
  const setTab = (v: "tags" | "nlw") => go({ search: (o: ProfileSearch) => ({ ...o, breakdown: v === "nlw" ? "nlw" : undefined }), replace: true, resetScroll: false });
  const done = user.records.map((r) => levels.find((l) => String(l.id) === String(r.level?.id))).filter(Boolean) as Level[];
  const count = new Map<string, number>();
  if (tab === "nlw") for (const t of NLW_TIERS) count.set(t, 0);
  for (const l of done) for (const t of tab === "tags" ? l.tags : l.nlw_tier ? [l.nlw_tier] : []) count.set(t, (count.get(t) || 0) + 1);
  // NLW Tiers lists every tier hardest first, like AREDL; Tags shows the most common ones
  const rows = tab === "nlw" ? [...count.entries()] : [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className={SECTION}>
      <h3 className={SECTION_H}><ThemedImg name="tagsIcon" alt="breakdown icon" className="inline h-8 mr-2" />Records Breakdown</h3>
      <div className="mt-4">
        <Tabs size="sm" tabs={[{ value: "tags", label: "Tags" }, { value: "nlw", label: "NLW Tiers" }]} value={tab} onChange={setTab} />
        {!rows.length ? <p className="text-neutral-400 mt-4">Not enough tag data to display breakdown.</p> : (
        <div className="mt-4 text-left clamp-[px-3-6-clamp]">
          <div className="flex flex-col gap-2">
            {rows.map(([name, n]) => (
              <div key={name} className="flex items-center gap-2">
                <div className="w-28 text-sm text-neutral-200 truncate">{name}</div>
                <div className="relative overflow-hidden rounded flex-1 bg-background-light" role="progressbar" aria-label={name + (tab === "nlw" ? " NLW tier count" : " tag count")} style={{ width: "100%", height: "1rem" }}>
                  <div className="block bg-primary" style={{ width: (n / max) * 100 + "%", height: "100%", transition: "width 500ms, background-color 150ms" }} />
                </div>
                <div className="text-xs text-neutral-400 w-8 text-right">{n}</div>
              </div>
            ))}
          </div>
        </div>
        )}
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
      <h3 className={SECTION_H}><ThemedImg name="lightbulbIcon" alt="Recommended Level" className="inline h-10 mr-3" />Recommended Level</h3>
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
  const search = Route.useSearch();
  const go = Route.useNavigate();
  const A = useAuth();
  const [unranked, setUnranked] = useState(false);
  // keeps the player's Discord picture and decoration current (the server only asks Discord once an hour per player)
  useEffect(() => {
    if (!A.user) return;
    A.token().then((t) => fetch("/api/discord-link?step=refresh", { method: "POST", headers: { Authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify({ name: user.name }) })).catch(() => {});
  }, [A.user, user.name]);
  useEffect(() => { A.call<{ names?: string[] }>("unranked").then((r) => setUnranked((r.names || []).some((n) => String(n).toLowerCase() === user.name.toLowerCase())), () => {}); }, [user.name]);
  const tab: "completed" | "created" | "packs" = search.tab ?? "completed";
  const setTab = (v: "completed" | "created" | "packs") => go({ search: (o: ProfileSearch) => ({ ...o, tab: v === "completed" ? undefined : v }), replace: true, resetScroll: false });
  const mode: "classic" | "platformer" = search.list ?? "classic";
  const setMode = (v: "classic" | "platformer") => go({ search: (o: ProfileSearch) => ({ ...o, list: v === "platformer" ? "platformer" : undefined }), replace: true, resetScroll: false });
  const [q, setQ] = useState("");
  const [desc, setDesc] = useState(true);
  const [by, setBy] = useState<"rank" | "date">("rank");
  const [badges, setBadges] = useState(false);
  // AREDL: the profile's background is the level the player picked in Settings, or else their hardest beaten level, faded
  const [bglv, setBglv] = useState("");
  useEffect(() => { setBglv(""); A.call<{ bglv?: string }>("profGet", { u: user.name }).then((r) => setBglv(r.bglv || ""), () => {}); }, [user.name]);
  const bgLevel = (bglv && levels.find((l) => String(l.id) === bglv)) || [...user.records].map((r) => levels.find((l) => String(l.id) === String(r.level?.id))).filter((l): l is Level => !!l && !!l.position).sort((x, y) => (x.position || 1e9) - (y.position || 1e9))[0];
  usePageBackground(bgLevel?.thumbnail);
  const lv = (id: number | string | undefined) => levels.find((l) => String(l.id) === String(id));
  const recs = useMemo(() => user.records.filter((r) => r.level && !!lv(r.level.id)?.platformer === (mode === "platformer")), [user, mode, levels]);
  const k = q.trim().toLowerCase();
  const done = recs.filter((r) => !k || (r.level?.name || "").toLowerCase().includes(k)).sort((a, b) => (by === "date" ? (Date.parse(b.achieved_at || "") || 0) - (Date.parse(a.achieved_at || "") || 0) : (a.level?.position || 1e9) - (b.level?.position || 1e9)) * (desc ? 1 : -1));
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
                <ScrollView className="min-h-0 flex-1 px-3 w-full">
                  <div className="flex flex-col items-center text-center w-full mt-4">
                    <Avatar name={user.name} badge={user.featured_badge} className="size-40 mb-2" smallBadge editEmpty={!!A.profile && A.profile.username.toLowerCase() === user.name.toLowerCase()} onBadgeClick={() => setBadges(true)} />
                    {badges && <BadgesDialog name={user.name} onClose={() => setBadges(false)} />}
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Flag cc={user.country} />
                      <p className="clamp-[text-2xl-4xl-clamp] lg:clamp-[text-2xl-3xl-clamp] leading-[1.5!important] font-medium text-secondary-foreground">{user.name}</p>
                    </div>
                    {user.clan?.tag && (
                      <span className="clamp-[text-xl-3xl-clamp] lg:clamp-[text-xl-2xl-clamp] leading-[1!important] text-primary uppercase hover:scale-110 transition-all">
                        <Link to="/profile/clan/$tag" params={{ tag: user.clan.tag }}>Clan: {user.clan.tag}</Link>
                      </span>
                    )}
                    {unranked && (
                      <div className="my-1"><div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]"><div className="group rounded-sm px-2 py-1 font-medium bg-claimed-transparent text-claimed-light border-claimed"><p>UNRANKED</p></div></div></div>
                    )}
                  </div>
                  <p className="text-center text-secondary-light mt-2">This user hasn&apos;t provided a description yet.</p>
                  <div className="w-10/12 mx-auto">
                    <Tabs size="md" tabs={[{ value: "classic", label: "Classic (" + user.records.length + ")" }, { value: "platformer", label: "Platformer (0)" }]} value={mode} onChange={setMode} />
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
                </ScrollView>
              </div>
            </div>
            <section className="w-full p-2 lg:px-8 lg:w-4/6 text-justify">
              <Tabs size="sm" tabs={[{ value: "completed", label: "Completed (" + done.length + ")" }, { value: "created", label: "Created (" + user.created.length + ")" }, { value: "packs", label: "Packs (" + user.packs.length + ")" }]} value={tab} onChange={setTab} />
              <div className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 w-full h-[calc(100vh-240px)]">
                <ScrollView className="h-full px-3 w-full">
                  {tab === "completed" && (
                    <>
                      <div className="group relative z-10 px-2 shrink-0">
                        <div className="absolute inset-x-0 top-0 h-8 z-0" />
                        <div className="pt-2 mb-2 relative z-10 overflow-hidden max-h-0 opacity-0 transition-all duration-300 ease-in-out group-hover:max-h-16 group-hover:opacity-100 focus-within:max-h-16 focus-within:opacity-100">
                          <div className="flex gap-2 justify-start">
                            <SearchBar value={q} onChange={setQ} variant="profile" />
                            <SortMenus by={by} setBy={setBy} desc={desc} setDesc={setDesc} />
                          </div>
                        </div>
                      </div>
                      {done.map((r) => (
                        <LevelRow key={String(r.level!.id)} id={r.level!.id} position={r.level!.position} name={r.level!.name} sub={"+" + fmtNum(lv(r.level!.id)?.points ?? 0) + " points" + (r.achieved_at ? " | " + fmtDate(r.achieved_at) : "") + (r.is_verification ? " | Verified" : "")} thumb={lv(r.level!.id)?.thumbnail} video={r.video_url} />
                      ))}
                      {!done.length && <p className="my-6 italic opacity-50 text-center">This player does not have any records.</p>}
                    </>
                  )}
                  {tab === "created" &&
                    (user.created.length ? user.created.map((l) => <LevelRow key={String(l.id)} id={l.id} position={l.position} name={l.name} sub={"+" + fmtNum(lv(l.id)?.points ?? 0) + " points"} thumb={lv(l.id)?.thumbnail} />) : <p className="my-6 italic opacity-50 text-center">This player has not created any Timmy levels.</p>)}
                  {tab === "packs" &&
                    (user.packs.length ? (
                      <div className="flex flex-col gap-2">
                        {user.packs.map((p) => {
                          const t = tierOf(p.tier);
                          return (
                            <Link key={p.name} to="/packs/$id" params={{ id: p.name }} className="flex justify-between items-center p-3 rounded-xl bg-background-light hover:bg-background-semilight transition-colors">
                              <div className="flex items-center gap-3">
                                <div className="rounded-sm px-2 py-1 font-medium text-secondary-foreground text-sm" style={{ background: t.bg, textShadow: TEXT_SHADOW }}>{t.label}</div>
                                <p className="text-xl font-semibold">{p.name}</p>
                              </div>
                              <p className="text-secondary-light">+{fmtNum(p.points)} points</p>
                            </Link>
                          );
                        })}
                      </div>
                    ) : <p className="my-6 italic opacity-50 text-center">This player has not completed any packs.</p>)}
                </ScrollView>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
