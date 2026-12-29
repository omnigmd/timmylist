import { cn } from "../lib/cn";
import { Button } from "../components/ui/button";
import { NotFound } from "../components/NotFound";
import { ScrollArea } from "../components/ui/scroll";
import { Tooltip } from "radix-ui";
import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Info } from "lucide-react";
import { get, orNotFound, type Level, type Pack, type Profile, type TeamGroup } from "../lib/api";
import { Flag, LevelRow, ListTabs, NO_ROWS, PackRow, TabPanel, Tabs, fmtDate, fmtTime, pointsText } from "../components/aredl";
import { ProgressBar } from "../components/ui/progress";
import { PROFILE_TIP, Rankings, SECTION, SECTION_H, UserPoints } from "../components/ProfileParts";
import { RowTable } from "../components/GroupProfile";
import { Tip } from "../components/SettingsDialog";
import { rolesOf } from "../lib/roles";
import { Avatar } from "../components/Avatar";
import { usePageBackground } from "../components/Background";
import { useAuth } from "../lib/auth";
import { NLW_TIERS } from "../lib/nlw";
import { keepList } from "../lib/url";
import { ThemedImg } from "../components/ThemedImg";
import { BadgesDialog } from "../components/BadgesDialog";
import { meta } from "../lib/meta";
import { usePageScope } from "../lib/staffMode";
import { UserTools } from "../lib/onPage";

// AREDL keeps the open tabs in the address (?list=platformer&breakdown=nlw&tab=packs); defaults are left out
type ProfileSearch = { list?: "platformer"; breakdown?: "nlw"; tab?: "created" | "packs" };
export const Route = createFileRoute("/profile/user/$name")({
  validateSearch: (s: Record<string, unknown>): ProfileSearch => ({
    ...(s.list === "platformer" ? { list: "platformer" as const } : {}),
    ...(s.breakdown === "nlw" ? { breakdown: "nlw" as const } : {}),
    ...(s.tab === "created" || s.tab === "packs" ? { tab: s.tab } : {}),
  }),
  // like AREDL, the page has the player's profile on both lists and shows the chosen one
  loader: async ({ params }) => {
    const who = "/users/" + encodeURIComponent(params.name);
    const [classic, platformer, levels, team, packs] = await Promise.all([
      get<Profile>(who).catch(orNotFound),
      get<Profile>(who + "?list=platformer").catch(orNotFound),
      get<Level[]>("/levels").catch(() => [] as Level[]),
      get<TeamGroup[]>("/team").catch(() => [] as TeamGroup[]),
      get<Pack[]>("/packs").catch(() => [] as Pack[]),
    ]);
    return { classic, platformer, levels, team, packs };
  },
  head: ({ loaderData }) => ({ meta: meta({ title: loaderData ? loaderData.classic.name + "'s Profile" : "Unknown User's Profile" }) }),
  component: ProfilePage,
  notFoundComponent: () => <NotFound text="User not found." />,
});

type Mode = "classic" | "platformer";
// tags left out of the breakdown and the recommendations, like on AREDL (game versions, Long and NONG)
const EXCLUDED_TAGS = new Set(["2.1", "2.2", "2.0", "1.9", "1.8", "1.6", "1.5", "Long", "NONG"]);
// AREDL's account status tag under the name
const STATUS: Record<number, [string, string]> = {
  1: ["SEMI-UNRANKED", "bg-claimed-transparent text-claimed-light border-claimed"],
  2: ["UNRANKED", "bg-claimed-transparent text-claimed-light border-claimed"],
  3: ["BANNED", "bg-destructive-transparent text-destructive-light border-destructive"],
};

// AREDL's "Records Breakdown": how many of the player's levels on this list carry each tag (legacy levels left out)
function Breakdown({ user, levels, mode }: { user: Profile; levels: Level[]; mode: Mode }) {
  const search = Route.useSearch();
  const go = Route.useNavigate();
  const tab: "tags" | "nlw" = search.breakdown ?? "tags";
  const setTab = (v: "tags" | "nlw") => go({ search: (o: ProfileSearch) => ({ ...o, breakdown: v === "nlw" ? "nlw" : undefined }), replace: true, resetScroll: false });
  const done = user.records.map((r) => levels.find((l) => String(l.id) === String(r.level?.id))).filter((l): l is Level => !!l && !l.legacy && !!l.platformer === (mode === "platformer"));
  const count = new Map<string, number>();
  if (tab === "nlw") for (const t of NLW_TIERS) count.set(t, 0);
  for (const l of done) for (const t of tab === "tags" ? l.tags.filter((x) => !EXCLUDED_TAGS.has(x)) : l.nlw_tier ? [l.nlw_tier] : []) count.set(t, (count.get(t) || 0) + 1);
  // NLW Tiers lists every tier hardest first, like AREDL; Tags shows the most common ones
  const rows = tab === "nlw" ? [...count.entries()] : [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  const bars = !rows.length ? <p className="text-neutral-400 mt-4">Not enough tag data to display breakdown.</p> : (
    <div className="mt-4 text-left clamp-[px-3-6-clamp]">
      <div className="flex flex-col gap-2">
        {rows.map(([name, n]) => (
          <div key={name} className="flex items-center gap-2">
            <div className="w-28 text-sm text-neutral-200 truncate">{name}</div>
            <ProgressBar value={n} max={max} height="1rem" className="flex-1 bg-background-light" label={name + (tab === "nlw" ? " NLW tier count" : " tag count")} animate />
            <div className="text-xs text-neutral-400 w-8 text-right">{n}</div>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div className={SECTION}>
      <h3 className={SECTION_H}><ThemedImg name={tab === "tags" ? "tagsIcon" : "statsIcon"} alt="breakdown icon" className="inline h-8 mr-2" />Records Breakdown</h3>
      <Tabs className="mt-4" size="sm" tabs={[{ value: "tags", label: "Tags" }, { value: "nlw", label: "NLW Tiers" }]} value={tab} onChange={setTab}>
        {bars}
        {bars}
      </Tabs>
    </div>
  );
}

// AREDL's "Recommended Level" (ProfileLevelSuggestion): unbeaten levels within 20 places of the player's average placement
// that share their 10 most common tags (version, Long and NONG tags left out), scored by tag matches x10 + EDEL enjoyment.
// Easier / Harder shift the window by 25 places; Skip shows the next of the top 10.
function Recommended({ user, levels, mode }: { user: Profile; levels: Level[]; mode: Mode }) {
  const [idx, setIdx] = useState(0);
  const [off, setOff] = useState(0);
  const list = levels.filter((l) => !l.pending && !l.legacy && !!l.platformer === (mode === "platformer"));
  const byId = new Map(list.map((l) => [String(l.id), l]));
  const done = new Set<Level>();
  for (const r of user.records) { const l = byId.get(String(r.level?.id)); if (l) done.add(l); }
  const counts: Record<string, number> = {};
  for (const l of done) for (const t of l.tags ?? []) if (!EXCLUDED_TAGS.has(t)) counts[t] = (counts[t] ?? 0) + 1;
  const top = new Set(Object.keys(counts).sort((x, y) => counts[y] - counts[x]).slice(0, 10));
  let sum = 0, n = 0; for (const l of done) if (typeof l.position === "number") { sum += l.position; n++; }
  const avg = n ? sum / n : undefined;
  type S = { level: Level; matched: string[]; tagScore: number; edelScore: number; total: number };
  let suggested: S[] = [];
  if (top.size > 0) {
    const forOffset = (o: number) => {
      const lo = avg != null ? avg + o - 20 : -Infinity, hi = avg != null ? avg + o + 20 : Infinity, out: S[] = [];
      for (const l of list) {
        if (done.has(l)) continue;
        if (typeof l.position === "number" && (l.position < lo || l.position > hi)) continue;
        const matched = (l.tags ?? []).filter((t) => top.has(t));
        if (!matched.length) continue;
        const edel = l.edel_enjoyment ?? 0, total = matched.length * 10 + edel;
        if (total <= 0) continue;
        out.push({ level: l, matched, tagScore: matched.length, edelScore: edel, total });
      }
      return out;
    };
    let all = forOffset(off);
    for (let step = 1; step <= 4 && !all.length; step++) { all = forOffset(off + step * 25); if (!all.length) all = forOffset(off - step * 25); }
    suggested = all.sort((x, y) => y.total - x.total).slice(0, 10);
  }
  const cur = suggested.length ? suggested[idx % suggested.length] : null;
  const body = !user.records.length || !list.length ? <p className="text-neutral-400">Not enough data to recommend a level.</p>
    : top.size === 0 ? <p className="text-neutral-400">Not enough tag data to recommend a level.</p>
    : !cur ? <p className="text-neutral-400">No suitable suggestion found.</p>
    : (
      <div className="mt-4 text-left bg-background-light p-4 rounded-xl shadow-lg space-y-4">
        <div className="flex flex-col gap-1">
          <div className="inline-flex flex-row flex-wrap items-center gap-2">
            <Link to="/list/$id" params={{ id: String(cur.level.id) }} search={keepList}>
              <div className="group rounded-sm px-1 bg-background-light cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors inline-block text-xl sm:text-2xl font-extrabold text-primary leading-tight"><p>#{cur.level.position} {cur.level.name}</p></div>
            </Link>
          </div>
          <p className="text-xs text-neutral-500">Based on the tags from your most played levels, your typical leaderboard range, and your EDEL preferences.</p>
        </div>
        <div className="text-sm text-neutral-300 space-y-1">
          <div><span className="font-semibold text-white">Position:</span> #{cur.level.position ?? "N/A"}</div>
          <div><span className="font-semibold text-white">EDEL Score:</span> {cur.edelScore.toFixed(2)}</div>
          <div>
            <span className="font-semibold text-white">Top Tag Matches:</span>
            <div className="flex flex-wrap gap-2 mt-1">{cur.matched.length ? cur.matched.map((t) => <span key={t} className="bg-primary/20 text-primary px-2 py-0.5 rounded text-xs font-medium">{t}</span>) : "None"}</div>
          </div>
        </div>
        <div className="flex justify-center gap-x-4">
          <Button type="button" variant="outline" disabled={!suggested.some((x) => typeof x.level.position === "number" && x.level.position > (avg ?? 0) + off)} onClick={() => setOff(off + 25)}>Easier</Button>
          <Button type="button" variant="outline" onClick={() => setIdx((idx + 1) % suggested.length)}>Skip</Button>
          <Button type="button" variant="outline" disabled={!suggested.some((x) => typeof x.level.position === "number" && x.level.position < (avg ?? 0) + off)} onClick={() => setOff(off - 25)}>Harder</Button>
        </div>
      </div>
    );
  return (
    <div className={SECTION}>
      <h3 className={SECTION_H}><ThemedImg name="lightbulbIcon" alt="Recommended Level" className="inline h-10 mr-3" />Recommended Level</h3>
      {body}
    </div>
  );
}

function ProfilePage() {
  const { classic, platformer, levels, team, packs } = Route.useLoaderData();
  const search = Route.useSearch();
  const go = Route.useNavigate();
  const A = useAuth();
  const mode: Mode = search.list ?? "classic";
  const setMode = (v: Mode) => go({ search: (o: ProfileSearch) => ({ ...o, list: v === "platformer" ? "platformer" : undefined }), replace: true, resetScroll: false });
  const user = mode === "platformer" ? platformer : classic, status = user.account_status ?? 0;
  // keeps the player's Discord picture and decoration current (the server only asks Discord once an hour per player)
  useEffect(() => {
    if (!A.user) return;
    A.token().then((t) => fetch("/api/discord-link?step=refresh", { method: "POST", headers: { Authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify({ name: user.name }) })).catch(() => {});
  }, [A.user, user.name]);
  const tab: "completed" | "created" | "packs" = search.tab ?? "completed";
  const setTab = (v: "completed" | "created" | "packs") => go({ search: (o: ProfileSearch) => ({ ...o, tab: v === "completed" ? undefined : v }), replace: true, resetScroll: false });
  const [badges, setBadges] = useState(false);
  // AREDL: the profile's background is the level the player picked in Settings, or else their hardest beaten level, faded
  const [bglv, setBglv] = useState("");
  const [bio, setBio] = useState("");
  const [placeholder, setPlaceholder] = useState(false);
  useEffect(() => { setBglv(""); setBio(""); setPlaceholder(false); }, [user.name]);
  // read again when the page is (after the staff changed something)
  useEffect(() => { let on = true; A.call<{ bglv?: string; bio?: string; ph?: number }>("profGet", { u: user.name }).then((r) => { if (on) { setBglv(r.bglv || ""); setBio(r.bio || ""); setPlaceholder(!!r.ph); } }, () => {}); return () => { on = false; }; }, [user.name, classic]); // eslint-disable-line react-hooks/exhaustive-deps
  // the staff's tools on a profile, like on AREDL
  const may = usePageScope(), stats = may("submission_see_other_reviewer_statistics") && may("submission_see_statistics"), staffLink = (s: Record<string, string>) => ({ ...(mode === "platformer" ? { list: "platformer" } : {}), ...s }) as never;
  const lv = (id: number | string | undefined) => levels.find((l) => String(l.id) === String(id));
  const legacy = (id: number | string | undefined) => !!lv(id)?.legacy;
  const recs = user.records.filter((r) => r.level);
  usePageBackground(recs.length ? (lv(bglv || undefined) ?? lv(recs[0].level!.id))?.thumbnail : null);
  const total = (p: Profile) => p.records.filter((r) => r.level && !legacy(r.level.id)).length; // legacy levels are listed but not counted
  const R = user.ranks;
  // what the player did on a level: AREDL's Publisher / Creator / Creator + Publisher label
  const same = (a: string | null | undefined) => !!a && a.toLowerCase() === user.name.toLowerCase();
  const madeAs = (id: number | string) => { const l = lv(id), p = same(l?.publisher), c = !!l?.creators.some(same); return p && c ? "Creator & Publisher" : p ? "Publisher" : "Creator"; };
  const made = user.created;
  const myPacks = [...user.packs].sort((a, b) => b.points - a.points);
  const packThumb = (name: string) => { const top = packs.find((p) => p.name === name)?.levels.slice().sort((a, b) => (a.position || 1e9) - (b.position || 1e9))[0]; return top ? lv(top.id)?.thumbnail : null; };
  // "+500 points | 12/27/2026", or the time on a platformer level; no points for unranked players
  const details = (r: (typeof recs)[number]) => [status ? "" : pointsText(r.level!.position, lv(r.level!.id)?.points ?? 0, legacy(r.level!.id)), r.completion_time ? "Time: " + fmtTime(r.completion_time) : fmtDate(r.achieved_at)].filter(Boolean).join(" | ");

  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col items-center gap-4 w-full h-full bg-background-dark rounded-2xl py-4">
        <div className="flex flex-col lg:flex-row w-full justify-center items-center lg:items-start lg:justify-start">
          <div className="flex flex-col w-full lg:w-2/6 lg:px-2">
            <ScrollArea className="lg:p-4 lg:h-[calc(100vh-150px)]">
                <div className="flex flex-col items-center text-center w-full mt-4">
                  <Avatar name={user.name} badge={user.featured_badge} className="size-40 mb-2" smallBadge editEmpty={(!!A.profile && A.profile.username.toLowerCase() === user.name.toLowerCase()) || may("user_modify")} onBadgeClick={() => setBadges(true)} />
                  {badges && <BadgesDialog name={user.name} onClose={() => setBadges(false)} />}
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Flag cc={user.country} keep />
                    <p className="clamp-[text-2xl-4xl-clamp] lg:clamp-[text-2xl-3xl-clamp] leading-[1.5!important] font-medium text-secondary-foreground">{user.name}</p>
                    {rolesOf(user.name, team).map((r) => <Tip key={r.title} text={r.title}><img className="h-8" src={r.icon} alt={"User role " + r.title} /></Tip>)}
                  </div>
                  {(may("user_modify") || may("user_ban") || stats) && <UserTools key={user.name} name={user.name} />}
                  <span className={cn("clamp-[text-xl-3xl-clamp] lg:clamp-[text-xl-2xl-clamp] leading-[1!important] text-primary uppercase", user.clan?.tag && "hover:scale-110 transition-all")}>
                    {user.clan?.tag ? <Link to="/profile/clan/$tag" params={{ tag: user.clan.tag }}>Clan: {user.clan.tag}</Link> : <>Clan: None</>}
                  </span>
                  {STATUS[status] && (
                    <div className="my-1"><div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]"><div className={"group rounded-sm px-2 py-1 font-medium " + STATUS[status][1]}><p>{STATUS[status][0]}</p></div></div></div>
                  )}
                  {placeholder && !user.clan && (
                    // AREDL: a player on the list who hasn't made an account yet (anyone in a clan is clearly around, whatever name they signed up with)
                    <p className="text-secondary-foreground bg-pending-transparent border-pending border rounded-md py-1 px-2 my-1">
                      This user is a placeholder account{" "}
                      <Tooltip.Root>
                        <Tooltip.Trigger><Info className="inline h-4 w-4" /></Tooltip.Trigger>
                        <Tooltip.Portal>
                          <Tooltip.Content side="right" sideOffset={4} className={PROFILE_TIP.replace("bg-popover", "bg-background-light")}>
                            <p className="w-lg">Placeholder accounts are not associated with an actual Discord account yet. <br />If you own this account and would like to claim it, please submit a merge request <Link to="/settings" className="text-primary underline">on the settings page</Link>.</p>
                          </Tooltip.Content>
                        </Tooltip.Portal>
                      </Tooltip.Root>
                    </p>
                  )}
                </div>
                <p className="text-center text-secondary-light mt-2">{bio || <>This user hasn&apos;t provided a description yet.</>}</p>
                {may("submission_edit_non_self_claimed") && (
                  <div className="flex flex-wrap gap-2 w-full justify-center">
                    {may("submission_review") && <Link to="/staff/submissions" search={staffLink({ submitter: user.name })}><Button className="w-full gap-2" variant="secondary">Submissions <ExternalLink /></Button></Link>}
                    {may("record_modify") && <Link to="/staff/records" search={staffLink({ submitter: user.name })}><Button className="w-full gap-2" variant="secondary">Records <ExternalLink /></Button></Link>}
                    {may("submission_review") && stats && <Link to="/staff/submissions" search={staffLink({ reviewer: user.name })}><Button className="w-full gap-2" variant="secondary">Reviewed <ExternalLink /></Button></Link>}
                  </div>
                )}
                <ListTabs className="w-10/12 mx-auto" size="md" counts={[total(classic), total(platformer)]} value={mode} onChange={setMode} />
                <div className="flex justify-center items-center mt-6 gap-2">
                  <UserPoints label="Level Points" value={R && user.level_points} />
                  <UserPoints label="Total Points" value={R && user.total_points} />
                  <UserPoints label="Pack Points" value={R && user.pack_points} />
                </div>
                <Rankings title="Global Rankings" icon="globalRank" rows={[["Points Rank", R?.raw_rank], ["Points Rank (with packs)", R?.rank], ["Timmy Count Rank", R?.extremes_rank], ["Hardest Level Rank", R?.hardest_rank]]} />
                <Rankings title="Country Rankings" icon="countryRank" rows={[["Points Rank", R?.country_raw_rank], ["Points Rank (with packs)", R?.country_rank], ["Timmy Count Rank", R?.country_extremes_rank], ["Hardest Level Rank", R?.country_hardest_rank]]} />
                <Breakdown user={user} levels={levels} mode={mode} />
                <Recommended key={mode} user={user} levels={levels} mode={mode} />
              </ScrollArea>
          </div>
          <section className="w-full p-2 lg:px-8 lg:w-4/6 text-justify">
            <Tabs size="sm" tabs={[{ value: "completed", label: "Completed (" + total(user) + ")" }, { value: "created", label: "Created (" + made.length + ")" }, { value: "packs", label: "Packs (" + myPacks.length + ")" }]} value={tab} onChange={setTab}>
              <TabPanel value="completed" className="w-full h-[calc(100vh-240px)]">
                {recs.length ? (
                  <RowTable key={user.name} enableSearch enableSort data={recs.map((r) => ({
                    key: String(r.level!.id), search: [r.level!.name], date: r.achieved_at,
                    row: <LevelRow id={r.level!.id} position={r.level!.position} name={r.level!.name} sub={details(r)} thumb={lv(r.level!.id)?.thumbnail} grey={legacy(r.level!.id)} mobile={r.mobile} video={r.video_url} role={r.is_verification ? "Verifier" : null} />,
                  }))} />
                ) : <p className={NO_ROWS}>This player does not have any records.</p>}
              </TabPanel>
              <TabPanel value="created" className="w-full h-[calc(100vh-240px)]">
                {made.length ? (
                  // AREDL: the names of the people who made a level count too
                  <RowTable key={user.name} enableSearch data={made.map((l) => ({ key: String(l.id), search: [l.name, lv(l.id)?.publisher, ...(lv(l.id)?.creators ?? [])], row: <LevelRow id={l.id} position={l.position} name={l.name} sub="" thumb={lv(l.id)?.thumbnail} grey={legacy(l.id)} role={madeAs(l.id)} /> }))} />
                ) : <p className={NO_ROWS}>This player has not created any Timmy levels.</p>}
              </TabPanel>
              <TabPanel value="packs" className="w-full h-[calc(100vh-240px)]">
                {myPacks.length
                  ? <RowTable data={myPacks.map((x) => ({ key: x.name, row: <PackRow name={x.name} points={status ? null : x.points} thumb={packThumb(x.name)} /> }))} />
                  : <p className={NO_ROWS}>This player has not completed any packs.</p>}
              </TabPanel>
            </Tabs>
          </section>
        </div>
      </div>
    </main>
  );
}
