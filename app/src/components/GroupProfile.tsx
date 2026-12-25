// AREDL's country and clan profile pages: the flag (or clan tag), totals and members on the left,
// the levels its players beat and made on the right.
import { ScrollView } from "./ui/scroll";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Crown } from "lucide-react";
import type { Badge, LeaderboardEntry, Level } from "../lib/api";
import { LevelRow, SearchBar, Tabs, fmtDate, fmtNum } from "./aredl";
import { Avatar } from "./Avatar";
import { SortMenus } from "./Menu";
import { ThemedImg } from "./ThemedImg";
import { usePageBackground } from "./Background";

export type Group = {
  total_points: number;
  members: (LeaderboardEntry & { featured_badge?: Badge | null })[];
  completed: { level: { id: number | string; position: number | null; name: string; points: number }; first_by: string; achieved_at: string | null; verifier: string | null; video_url: string | null }[];
  created: { id: number | string; position: number | null; name: string; points: number }[];
  ranks?: { points: number | null; count: number | null; hardest: number | null; level_points: number };
};

export function GroupProfile({ head, title, sub, group, levels, kind, leader, foot }: { head: ReactNode; title: string; sub?: ReactNode; group: Group; levels: Level[]; kind: "country" | "clan"; leader?: string | null; foot?: ReactNode }) {
  const [tab, setTab] = useState<"completed" | "created">("completed");
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [q, setQ] = useState("");
  const [desc, setDesc] = useState(true);
  const [by, setBy] = useState<"rank" | "date">("rank");
  const lv = (id: number | string) => levels.find((l) => String(l.id) === String(id));
  const plat = (id: number | string) => !!lv(id)?.platformer;
  const done = useMemo(() => group.completed.filter((c) => plat(c.level.id) === (mode === "platformer")), [group, mode, levels]);
  const shown = done.filter((c) => !q.trim() || c.level.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (by === "date" ? (Date.parse(b.achieved_at || "") || 0) - (Date.parse(a.achieved_at || "") || 0) : (a.level.position || 1e9) - (b.level.position || 1e9)) * (desc ? 1 : -1));
  // AREDL shows the group's hardest level, faded, as the page background
  const top = [...group.completed].filter((c) => !plat(c.level.id)).sort((a, b) => (a.level.position || 1e9) - (b.level.position || 1e9))[0];
  usePageBackground(top ? lv(top.level.id)?.thumbnail || (top.level as { thumbnail?: string | null }).thumbnail : null);
  const members = useMemo(() => new Set(group.members.map((m) => m.name.toLowerCase())), [group]);
  const made = group.created.filter((c) => plat(c.id) === (mode === "platformer"));
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col items-center gap-4 w-full h-full bg-background-dark rounded-2xl py-4">
        <div className="flex flex-col lg:flex-row w-full justify-center items-center lg:items-start lg:justify-start">
          <div className="flex flex-col w-full lg:w-2/6 lg:px-2">
            <div className="relative flex min-h-0 flex-col overflow-hidden lg:p-4 lg:h-[calc(100vh-150px)]">
              <ScrollView className="min-h-0 flex-1 px-3 w-full">
                <div className="flex flex-col items-center text-center w-full">
                  {head}
                  <div className={"flex items-center justify-center gap-2 " + (kind === "clan" ? "mb-1" : "mb-2")}>
                    <p className={"clamp-[text-2xl-4xl-clamp] lg:clamp-[text-2xl-3xl-clamp] font-medium text-secondary-foreground " + (kind === "clan" ? "leading-[1.5!important]" : "leading-[1!important]")}>{title}</p>
                  </div>
                </div>
                {sub}
                <div className="w-10/12 mx-auto">
                  <Tabs size="md" tabs={[{ value: "classic", label: "Classic (" + group.completed.filter((c) => !plat(c.level.id)).length + ")" }, { value: "platformer", label: "Platformer (" + group.completed.filter((c) => plat(c.level.id)).length + ")" }]} value={mode} onChange={setMode} />
                </div>
                <div className="flex justify-evenly items-center mt-6">
                  <div className="text-center text-secondary-foreground">
                    <p className="clamp-[text-xl-4xl-clamp] lg:clamp-[text-lg-xl-clamp] leading-[1!important] uppercase">Level Points</p>
                    <span className="clamp-[text-5xl-8xl-clamp] lg:clamp-[text-2xl-4xl-clamp] leading-[1.25!important] font-semibold text-secondary-foreground">{Math.round(group.ranks?.level_points ?? group.total_points)}</span>
                  </div>
                </div>
                <div className="mt-8 text-center clamp-[px-3-6-clamp]">
                  <h3 className="clamp-[text-2xl-4xl-clamp] lg:clamp-[text-lg-2xl-clamp] font-semibold uppercase">
                    <ThemedImg name="globalRank" alt="global rank icon" className="inline h-6 mr-2" />
                    {kind === "clan" ? "Clan Rankings" : "Rankings"}
                  </h3>
                  <div className="mt-2">
                    {([["Points Rank", group.ranks?.points], ["Timmy Count Rank", group.ranks?.count], ["Hardest Level Rank", group.ranks?.hardest]] as const).map(([k, v]) => (
                      <div key={k} className="flex justify-between border-b py-2">
                        <span className="text-secondary-foreground">{k}</span>
                        <span>{v ? "#" + v : "-"}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {kind === "clan" && (
                  <>
                    <h2 className="clamp-[text-2xl-4xl-clamp] lg:clamp-[text-lg-2xl-clamp] font-semibold uppercase text-center my-4">Members ({group.members.length})</h2>
                    <div className="flex w-full flex-wrap justify-center gap-x-8 gap-y-4 pr-4">
                      {group.members.map((m) => (
                        <Link key={m.name} to="/profile/user/$name" params={{ name: m.name }} className="inline-flex items-center flex-none hover:scale-105 transition-transform cursor-pointer p-2 rounded-lg">
                          <Avatar name={m.name} className="size-10" />
                          <div className="ml-4">
                            <div className="flex items-center gap-2">
                              {leader && leader.toLowerCase() === m.name.toLowerCase() && <Crown fill="hsl(var(--primary))" stroke="hsl(var(--primary))" aria-hidden="true" />}
                              <p className="truncate text-xl ">{m.name}</p>
                            </div>
                            <p className="text-md text-gray-500">+{Math.round(m.total_points * 10) / 10} points</p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </>
                )}
                {foot}
              </ScrollView>
            </div>
          </div>
          <section className="w-full p-2 lg:px-8 lg:w-4/6 text-justify">
            <Tabs size="sm" tabs={[{ value: "completed", label: "Completed (" + done.length + ")" }, { value: "created", label: "Created (" + made.length + ")" }]} value={tab} onChange={setTab} />
            <div role="tabpanel" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"><div role="tabpanel" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 w-full h-[calc(100vh-240px)]">
              <ScrollView root="relative flex flex-col overflow-hidden h-full min-h-0 w-full">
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
                    <div className="min-h-0 flex-1 w-full">
                    {shown.map((c) => (
                      <LevelRow key={String(c.level.id)} id={c.level.id} position={c.level.position} name={c.level.name} sub={"+" + fmtNum(c.level.points) + " points" + (c.achieved_at ? " | " + fmtDate(c.achieved_at) : "")} thumb={lv(c.level.id)?.thumbnail} video={c.video_url} by={c.verifier && members.has(c.verifier.toLowerCase()) ? { label: "Verified by:", name: c.verifier } : { label: "First completed by:", name: c.first_by }} />
                    ))}
                    {!shown.length && <p className="my-6 italic opacity-50 text-center">No players in this {kind === "clan" ? "clan" : "country"} have any records.</p>}
                    </div>
                  </>
                )}
                {tab === "created" && (made.length ? made.map((l) => <LevelRow key={String(l.id)} id={l.id} position={l.position} name={l.name} sub={"+" + fmtNum(l.points) + " points"} thumb={lv(l.id)?.thumbnail} />) : <p className="text-secondary-light p-2">{kind === "clan" ? "No players in this clan have published or created any Timmy levels." : "No players in this country have created or published any Timmy levels."}</p>)}
              </ScrollView>
            </div></div>
          </section>
        </div>
      </div>
    </main>
  );
}
