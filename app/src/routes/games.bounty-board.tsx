import { ScrollView } from "../components/ui/scroll";
import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import clsx from "clsx";
import { Collapsible } from "radix-ui";
import { ChevronDown, CircleCheckBig } from "lucide-react";
import { useAuth } from "../lib/auth";
import { get } from "../lib/api";
import { Flag, YouTubeIcon, fmtDate } from "../components/aredl";
import { Avatar } from "../components/Avatar";
import type { Badge, Level } from "../lib/api";

// AREDL's Bounty Board: Easy / Medium / Hard columns of bounties, weekly, monthly and event levels, and a side panel.
type Bounty = { id: string; kind: "bounty" | "weekly" | "monthly" | "event"; difficulty: "easy" | "medium" | "hard"; level: Level; goal: number; reward: string | null; ends_at: string | null; added_at: string | null; posted_by: string | null; completions: { name: string; featured_badge?: Badge | null; country: string; achieved_at: string | null; video_url: string | null }[] };

export const Route = createFileRoute("/games/bounty-board")({
  loader: () => get<Bounty[]>("/bounties").catch(() => [] as Bounty[]),
  head: () => ({ meta: [{ title: "Bounty Board" }] }),
  component: () => <BountyBoard list={Route.useLoaderData()} />,
});

const KIND = { bounty: "Bounty", weekly: "Weekly", monthly: "Monthly", event: "Event" } as const;
function endsIn(iso: string) {
  let s = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 1000)); if (!s) return "Ended";
  const d = Math.floor(s / 86400), w = Math.floor(d / 7), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), p: string[] = [];
  if (w) p.push(w + " week" + (w > 1 ? "s" : "")); if (d % 7) p.push((d % 7) + " day" + (d % 7 > 1 ? "s" : "")); if (h) p.push(h + " hour" + (h > 1 ? "s" : "")); p.push(m + " minute" + (m !== 1 ? "s" : ""));
  return "Ends in " + (p.length > 1 ? p.slice(0, -1).join(" ") + " and " + p[p.length - 1] : p[0]);
}

const live = (x: Bounty) => !x.ends_at || new Date(x.ends_at).getTime() > Date.now();
// AREDL's bounty card: coloured by kind (completed by you = green, bounty = pending colour, weekly and monthly = yellow, ended = grey);
// the selected one is filled with its colour and has black text
function Card({ x, on, pick }: { x: Bounty; on: boolean; pick: (id: string) => void }) {
  const ended = !live(x), n = x.completions.length;
  // AREDL: a bounty you have completed turns green and gets a check mark
  const me = useAuth().profile?.username.toLowerCase(), mine = !!me && x.completions.some((c) => c.name.toLowerCase() === me);
  const C = mine ? "green-500" : ended ? "gray-500" : x.kind === "bounty" ? "pending" : "yellow-500";
  const BORDER = { "green-500": "border-green-500", "gray-500": "border-gray-500", pending: "border-pending", "yellow-500": "border-yellow-500" }[C];
  const FILL = { "green-500": "bg-green-500", "gray-500": "bg-gray-500", pending: "bg-pending", "yellow-500": "bg-yellow-500" }[C];
  const TEXT = { "green-500": "text-green-500", "gray-500": "text-gray-500", pending: "text-pending", "yellow-500": "text-yellow-500" }[C];
  const pct = x.goal ? Math.min(100, (n * 100) / x.goal) : 100;
  return (
    <a href={"#" + x.id} onClick={(e) => { e.preventDefault(); pick(x.id); }} aria-current={on ? "page" : undefined}
      className={clsx("block w-full clamp-[p-1-2-clamp] rounded-xl border-2 transition-colors", on ? clsx(BORDER, FILL) : clsx("hover:bg-background-light", BORDER))}>
      <div className={clsx("flex justify-between items-center mb-1.5", on && "text-black")}>
        <div className="min-w-0">
          <p className={clsx("font-semibold uppercase clamp-[text-xs-base-clamp]", on ? "text-black" : TEXT)}>{KIND[x.kind]}</p>
          <p className="font-semibold clamp-[text-xs-xl-clamp] leading-tight wrap-break-word"><span className={on ? "text-black" : "text-secondary-light"}>{x.level.position ? "#" + x.level.position : x.level.legacy ? "Legacy" : "Pending"} </span>- {x.level.name}</p>
          <p className="clamp-[text-xs-sm-clamp] leading-tight">{x.ends_at ? (live(x) ? endsIn(x.ends_at) : "Ended on " + fmtDate(x.ends_at)) : "Added on " + fmtDate(x.added_at)}</p>
        </div>
        {mine && <CircleCheckBig size={44} className={clsx("shrink-0", on ? "text-black" : TEXT)} />}
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={x.goal || n} aria-valuenow={n} className="relative overflow-hidden rounded shrink-0 bg-secondary-light" style={{ width: "100%", height: 20 }}>
        <div className={clsx("block", on ? "bg-white" : FILL)} style={{ width: pct + "%", height: "100%" }}>
          <span className={clsx("absolute inset-0 flex items-center justify-center font-medium text-2xs lg:text-xs", on ? "text-black" : "text-white")}>{x.goal ? n + " / " + x.goal + " completions" : n > 0 ? n + " completion" + (n > 1 ? "s" : "") : "No completions"}</span>
        </div>
      </div>
    </a>
  );
}

export type { Bounty };
// AREDL gives every bounty its own address (/games/bounty-board/<id>); opening the board moves to the default one
export function BountyBoard({ list, initial }: { list: Bounty[]; initial?: string }) {
  const nav = useNavigate();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t); }, []);
  const order = { event: 0, monthly: 1, weekly: 2, bounty: 3 };
  // AREDL opens on the current weekly (then monthly, event, any open bounty)
  const [sel, setSelState] = useState<string>(() => (initial && list.some((b) => b.id === initial) ? initial : (["weekly", "monthly", "event", "bounty"].map((k) => list.find((b) => b.kind === k && live(b))).find(Boolean) || list[0])?.id) || "");
  const setSel = (id: string) => { setSelState(id); nav({ to: "/games/bounty-board/$bountyid", params: { bountyid: id }, replace: true } as never); };
  useEffect(() => { if (sel && sel !== initial) nav({ to: "/games/bounty-board/$bountyid", params: { bountyid: sel }, replace: true } as never); }, []);
  const b = list.find((x) => x.id === sel) || null;
  const cols = useMemo(() => (["easy", "medium", "hard"] as const).map((d) => [d, list.filter((x) => x.difficulty === d).sort((a, c) => order[a.kind] - order[c.kind] || (c.added_at || "").localeCompare(a.added_at || ""))] as const), [list]);
  return (
    <div className="mt-8 lg:mt-10 flex items-start justify-center">
      <div className="flex w-full h-[85vh] gap-4 overflow-x-scroll snap-x snap-mandatory lg:overflow-x-hidden lg:snap-none">
        <div className="shrink-0 w-screen snap-start lg:shrink lg:basis-2/3 lg:min-w-0 lg:w-auto lg:snap-none bg-background-dark rounded-xl clamp-[p-2-8-clamp] h-full flex flex-col items-center">
          <div className="flex gap-2 items-center mb-2"><h2 className="text-center text-secondary-foreground clamp-[text-xl-3xl-clamp] font-bold">BOUNTY BOARD</h2></div>
          <div className="flex justify-center border rounded-xl w-full flex-1 min-h-0">
            {cols.map(([d, items]) => (
              <div key={d} className="pr-1 py-2 flex flex-col flex-1 basis-0 min-w-0 first:border-none border-l">
                <h3 className="text-center clamp-[text-sm-2xl-clamp] font-semibold uppercase">{d}</h3>
                <ScrollView root="relative flex flex-col overflow-hidden w-full flex-1 min-h-0" className="pt-2 [scrollbar-gutter:stable] px-3">
                  <div className="flex flex-col w-full gap-4">
                    {items.filter(live).map((x) => <Card key={x.id} x={x} on={sel === x.id} pick={setSel} />)}
                    {!items.some(live) && <div className="flex items-center justify-center text-center text-secondary-light w-full p-2 rounded-xl border-2 h-28 clamp-[text-xs-base-clamp]"><p>There are currently no bounties of this difficulty.</p></div>}
                    {items.some((x) => !live(x)) && (
                      // AREDL: ended bounties sit in a collapsible "Previous Bounties" section, greyed out
                      <Collapsible.Root className="w-full">
                        <Collapsible.Trigger className="flex w-fit items-center cursor-pointer! rounded-sm m-1 text-sm font-medium transition-all group">
                          <h3 className="clamp-[text-sm-xl-clamp] font-semibold uppercase">Previous Bounties</h3>
                          <ChevronDown className="w-6 h-6 transition-transform text-primary group-data-[state=open]:rotate-180" />
                        </Collapsible.Trigger>
                        <Collapsible.Content className="overflow-hidden">
                          <div className="p-0">
                            <div className="flex flex-col w-full gap-2">
                              {items.filter((x) => !live(x)).map((x) => <Card key={x.id} x={x} on={sel === x.id} pick={setSel} />)}
                            </div>
                          </div>
                        </Collapsible.Content>
                      </Collapsible.Root>
                    )}
                  </div>
                </ScrollView>
              </div>
            ))}
          </div>
        </div>
        <div className="shrink-0 w-screen snap-start lg:shrink lg:basis-1/3 lg:min-w-0 lg:w-auto lg:snap-none bg-background-dark rounded-xl clamp-[p-2-2-clamp]">
          <div className="p-4 w-full h-full flex flex-col gap-4">
            {b ? (
              <>
                <div className="flex justify-between"><h2 className="uppercase font-semibold w-fit border-b-2 border-secondary-foreground pb-2">{KIND[b.kind]} Timmy Level</h2></div>
                <Link to="/list/$id" params={{ id: String(b.level.id) }} className="text-secondary-foreground clamp-[text-xl-2xl-clamp] font-semibold"><span className="text-secondary-light">{b.level.position ? "#" + b.level.position : b.level.legacy ? "Legacy" : "Pending"} </span>{b.level.name}</Link>
                {b.ends_at && b.added_at ? (
                  // AREDL: start and end dates over a bar showing how much of the time has passed
                  <div className="flex flex-col gap-0.5">
                    <div className="flex justify-between font-semibold"><p>{fmtDate(b.added_at)}</p><p>{fmtDate(b.ends_at)}</p></div>
                    {(() => { const a = Date.parse(b.added_at!), e = Date.parse(b.ends_at!), pct = Math.max(0, Math.min(100, ((Date.now() - a) * 100) / Math.max(1, e - a))); return (
                      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="relative overflow-hidden rounded shrink-0 bg-secondary-light" style={{ width: "100%", height: 20 }}>
                        <div className="block bg-primary" style={{ width: pct + "%", height: "100%" }}>
                          <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-primary-foreground">{live(b) ? endsIn(b.ends_at!) : "Ended"}</span>
                        </div>
                      </div>
                    ); })()}
                  </div>
                ) : (
                  // AREDL: a plain bounty shows its start date over a full bar reading "No end date"
                  <div className="flex flex-col gap-0.5">
                    <div className="flex justify-between font-semibold"><p>{fmtDate(b.added_at)}</p></div>
                    <div className="relative overflow-hidden rounded shrink-0 bg-secondary-light" style={{ width: "100%", height: 20 }}>
                      <div className="block bg-primary" style={{ width: "100%", height: "100%" }}><span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-primary-foreground">No end date</span></div>
                    </div>
                  </div>
                )}
                {b.goal > 0 && (
                  <>
                    <p>This bounty will be closed after {b.goal} people have completed it.</p>
                    <div role="progressbar" aria-valuemin={0} aria-valuemax={b.goal} aria-valuenow={b.completions.length} className="relative overflow-hidden rounded shrink-0 bg-secondary-light" style={{ width: "100%", height: 20 }}>
                      <div className="block bg-primary" style={{ width: Math.min(100, (b.completions.length * 100) / b.goal) + "%", height: "100%" }}><span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-primary-foreground">{b.completions.length}/{b.goal} completions</span></div>
                    </div>
                  </>
                )}
                {b.reward && <p className="text-secondary-light text-sm">Reward: <span className="text-foreground">{b.reward}</span></p>}
                <div className="mt-4 flex min-h-0 flex-1 flex-col">
                {b.completions.length > 0 ? <h3 className="text-lg font-semibold">Completed by: ({b.completions.length})</h3> : <p className="text-center text-secondary-light mt-4">No one has completed this bounty.</p>}
                <ScrollView root="relative flex flex-col overflow-hidden w-full min-h-0 flex-1" className="px-3 w-full">
                  {[...b.completions].sort((x, y) => (Date.parse(x.achieved_at || "") || 0) - (Date.parse(y.achieved_at || "") || 0)).map((c, i) => (
                    <Link key={c.name} to="/profile/user/$name" params={{ name: c.name }} className="flex justify-between items-center p-2 rounded-xl hover:bg-background-semilight transition-colors clamp-[text-xs-base-clamp]">
                      <div className="flex items-center gap-4 ">
                        <div className="clamp-[min-w-4-16-clamp] clamp-[w-8-16-clamp] shrink-0">
                          {i === 0 ? <img alt="Top 1" src="/assets/top1.webp" /> : i === 1 ? <img alt="Top 2" className="clamp-[w-6-12-clamp] m-auto" src="/assets/top2.webp" /> : i === 2 ? <img alt="Top 3" className="clamp-[w-4-8-clamp] m-auto" src="/assets/top3.webp" /> : <span></span>}
                        </div>
                        <Avatar name={c.name} badge={c.featured_badge} className="clamp-[size-10-16-clamp]" />
                        <p className="clamp-[text-xs-base-clamp]">{c.name}</p>
                      </div>
                      <p className="text-secondary-light text-right clamp-[text-xs-base-clamp]">{c.achieved_at ? new Date(c.achieved_at).toLocaleString("en-US") : ""}</p>
                    </Link>
                  ))}
                  
                </ScrollView>
                </div>
              </>
            ) : (
              <p className="text-secondary-light">There are no bounties right now. The list team posts them here.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
