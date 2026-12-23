// AREDL's country and clan profile pages: the flag (or clan tag), totals and members on the left,
// the levels its players beat and made on the right.
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import type { Badge, LeaderboardEntry, Level } from "../lib/api";
import { LevelRow, SearchBar, Tabs, fmtDate, fmtNum } from "./aredl";
import { Avatar } from "./Avatar";

export type Group = {
  total_points: number;
  members: (LeaderboardEntry & { featured_badge?: Badge | null })[];
  completed: { level: { id: number | string; position: number | null; name: string; points: number }; first_by: string; achieved_at: string | null; verifier: string | null; video_url: string | null }[];
  created: { id: number | string; position: number | null; name: string; points: number }[];
};

export function GroupProfile({ head, title, sub, group, levels }: { head: ReactNode; title: string; sub?: ReactNode; group: Group; levels: Level[] }) {
  const [tab, setTab] = useState<"completed" | "created">("completed");
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [q, setQ] = useState("");
  const [desc, setDesc] = useState(true);
  const lv = (id: number | string) => levels.find((l) => String(l.id) === String(id));
  const plat = (id: number | string) => !!lv(id)?.platformer;
  const done = useMemo(() => group.completed.filter((c) => plat(c.level.id) === (mode === "platformer")), [group, mode, levels]);
  const shown = done.filter((c) => !q.trim() || c.level.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => ((a.level.position || 1e9) - (b.level.position || 1e9)) * (desc ? 1 : -1));
  const made = group.created.filter((c) => plat(c.id) === (mode === "platformer"));
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col items-center gap-4 w-full h-full bg-background-dark rounded-2xl py-4">
        <div className="flex flex-col lg:flex-row w-full justify-center items-center lg:items-start lg:justify-start">
          <div className="flex flex-col w-full lg:w-2/6 lg:px-2">
            <div className="relative flex min-h-0 flex-col overflow-hidden lg:p-4 lg:h-[calc(100vh-150px)]">
              <div className="scroll-area min-h-0 flex-1 px-3 w-full">
                <div className="flex flex-col items-center text-center w-full">
                  {head}
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <p className="text-[clamp(1.75rem,1.25rem+1.25vw,2.25rem)] leading-none font-medium text-secondary-foreground">{title}</p>
                  </div>
                  {sub}
                </div>
                <div className="w-10/12 mx-auto">
                  <Tabs size="text-[clamp(0.875rem,0.499rem+0.94vw,1.25rem)]" tabs={[{ value: "classic", label: "Classic (" + group.completed.filter((c) => !plat(c.level.id)).length + ")" }, { value: "platformer", label: "Platformer (" + group.completed.filter((c) => plat(c.level.id)).length + ")" }]} value={mode} onChange={setMode} />
                </div>
                <div className="flex justify-center items-center mt-6 gap-6">
                  {[["Total Points", fmtNum(group.total_points)], ["Players", String(group.members.length)], ["Levels", String(done.length)]].map(([k, v]) => (
                    <div key={k} className="text-center text-secondary-foreground">
                      <p className="text-[clamp(1.125rem,1.001rem+0.31vw,1.25rem)] leading-none uppercase">{k}</p>
                      <span className="text-[clamp(1.25rem,0.25rem+2.5vw,2.25rem)] leading-tight font-semibold text-secondary-foreground">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-8 text-center px-[clamp(0.75rem,0.002rem+1.87vw,1.5rem)]">
                  <h3 className="text-[clamp(1.125rem,0.501rem+1.56vw,1.75rem)] font-semibold uppercase">Players</h3>
                  <div className="mt-2 text-left">
                    {group.members.map((m, i) => (
                      <Link key={m.name} to="/profile/user/$name" params={{ name: m.name }} className="flex justify-between items-center p-2 rounded-xl hover:bg-background-semi-light transition-colors">
                        <div className="flex items-center gap-3">
                          <span className="text-secondary-light w-8">#{i + 1}</span>
                          <Avatar name={m.name} badge={m.featured_badge} className="size-9" />
                          <p>{m.name}</p>
                        </div>
                        <p className="text-secondary-light">{fmtNum(m.total_points)} pts</p>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <section className="w-full p-2 lg:px-8 lg:w-4/6 text-justify">
            <Tabs size="text-[clamp(0.875rem,0.499rem+0.94vw,1.25rem)]" tabs={[{ value: "completed", label: "Completed (" + done.length + ")" }, { value: "created", label: "Created (" + made.length + ")" }]} value={tab} onChange={setTab} />
            <div className="w-full h-[calc(100vh-240px)] mt-2">
              <div className="scroll-area h-full px-3 w-full">
                {tab === "completed" && (
                  <>
                    <div className="group relative z-10 px-2 shrink-0">
                      <div className="absolute inset-x-0 top-0 h-8 z-0" />
                      <div className="pt-2 mb-2 relative z-10 overflow-hidden max-h-0 opacity-0 transition-all duration-300 ease-in-out group-hover:max-h-16 group-hover:opacity-100 focus-within:max-h-16 focus-within:opacity-100">
                        <div className="flex gap-2 justify-start">
                          <SearchBar value={q} onChange={setQ} className="max-w-lg" />
                          <button type="button" onClick={() => setDesc((d) => !d)} className="flex items-center p-4 text-lg cursor-pointer text-secondary-foreground w-fit bg-background-darker rounded-xl">
                            {desc ? "Descending" : "Ascending"}<ChevronDown className={"min-h-5 min-w-5 max-h-5 max-w-5 transition-all text-primary " + (desc ? "" : "rotate-180")} />
                          </button>
                        </div>
                      </div>
                    </div>
                    {shown.map((c) => (
                      <LevelRow key={String(c.level.id)} id={c.level.id} position={c.level.position} name={c.level.name} sub={"+" + fmtNum(c.level.points) + " points" + (c.achieved_at ? " | " + fmtDate(c.achieved_at) : "") + " | " + c.first_by} thumb={lv(c.level.id)?.thumbnail} video={c.video_url} by={c.verifier ? { label: "Verified by:", name: c.verifier } : null} />
                    ))}
                    {!shown.length && <p className="text-secondary-light p-2">No levels yet.</p>}
                  </>
                )}
                {tab === "created" && (made.length ? made.map((l) => <LevelRow key={String(l.id)} id={l.id} position={l.position} name={l.name} sub={"+" + fmtNum(l.points) + " points"} thumb={lv(l.id)?.thumbnail} />) : <p className="text-secondary-light p-2">No created levels.</p>)}
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
