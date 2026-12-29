import { useEffect, useMemo, useState } from "react";
import { Link, Outlet, createFileRoute } from "@tanstack/react-router";
import { Collapsible } from "radix-ui";
import { ChevronDown, CircleCheckBig } from "lucide-react";
import { ScrollArea } from "../components/ui/scroll";
import { ProgressBar } from "../components/ui/progress";
import { fmtDate } from "../components/aredl";
import { useAuth } from "../lib/auth";
import { KIND, bountiesOn, byDefault, endsIn, isLive, placeOf, type Bounty } from "../lib/bounties";
import { cn } from "../lib/cn";
import { slideToInfo } from "../lib/ui";
import { meta } from "../lib/meta";
import { useStaff } from "../lib/staff";
import { usePageScope } from "../lib/staffMode";
import { PostBountyTool } from "../lib/onPage";
import type { StaffBounty } from "../components/staff/Bounties";

// AREDL's Bounty Board: Easy / Medium / Hard columns on the left, the open bounty (its own address) on the right
export const Route = createFileRoute("/games/bounty-board")({
  loaderDeps: ({ search }) => ({ list: (search as { list?: string }).list }),
  loader: ({ deps }) => bountiesOn(deps.list),
  head: () => ({ meta: meta({ title: "Bounty Board" }) }),
  component: BountyBoard,
});

// AREDL's colours: completed by you = green, ended = grey, weekly / monthly / event = yellow, bounty = the pending colour
const COLORS = {
  done: ["border-green-500", "bg-green-500", "text-green-500"],
  ended: ["border-gray-500", "bg-gray-500", "text-gray-500"],
  special: ["border-yellow-500", "bg-yellow-500", "text-yellow-500"],
  bounty: ["border-pending", "bg-pending", "text-pending"],
} as const;

function Card({ b }: { b: Bounty }) {
  const me = useAuth().profile?.username.toLowerCase(), done = !!me && b.completions.some((c) => c.name.toLowerCase() === me);
  const n = b.completions.length, live = isLive(b), [border, fill, color] = COLORS[done ? "done" : !live ? "ended" : b.kind === "bounty" ? "bounty" : "special"];
  return (
    <Link to="/games/bounty-board/$bountyid" params={{ bountyid: b.id }} search={true} resetScroll={false} onClick={slideToInfo}
      className="block w-full clamp-[p-1-2-clamp] rounded-xl border-2 transition-colors" activeProps={{ className: border + " " + fill }} inactiveProps={{ className: "hover:bg-background-light " + border }}>
      {({ isActive }) => (
        <>
          <div className={cn("flex justify-between items-center mb-1.5", isActive && "text-black")}>
            <div className="min-w-0">
              <p className={cn("font-semibold uppercase clamp-[text-xs-base-clamp]", isActive ? "text-black" : color)}>{KIND[b.kind]}</p>
              <p className="font-semibold clamp-[text-xs-xl-clamp] leading-tight wrap-break-word"><span className={isActive ? "text-black" : "text-secondary-light"}>{placeOf(b.level)} </span>- {b.level.name}</p>
              <p className="clamp-[text-xs-sm-clamp] leading-tight">{!b.ends_at ? "Added on " + fmtDate(b.added_at) : live ? endsIn(b.ends_at) : "Ended on " + fmtDate(b.ends_at)}</p>
            </div>
            {done && <CircleCheckBig size={44} className={isActive ? "text-black" : color} />}
          </div>
          <ProgressBar height={20} value={n} max={b.goal || n} text={b.goal ? n + " / " + b.goal + " completions" : n > 0 ? n + " completion" + (n > 1 ? "s" : "") : "No completions"} barClass={isActive ? "bg-white" : fill} textClass={cn(isActive ? "text-black" : "text-white", "text-2xs lg:text-xs")} />
        </>
      )}
    </Link>
  );
}

const DIFF = { easy: "Easy", medium: "Medium", hard: "Hard" };
function BountyBoard() {
  const all = Route.useLoaderData(), mode = (Route.useSearch() as { list?: string }).list === "platformer" ? "platformer" : "classic";
  // the staff also see the goals that are hidden from everybody else
  const manage = usePageScope()("bounty_manage"), goals = useStaff<{ bounties: StaffBounty[] }>("adGetBounties", {}, manage).data?.bounties;
  const list = useMemo(() => (manage && goals ? all.map((b) => (b.goal ? b : { ...b, goal: goals.find((x) => x.id === b.id)?.target ?? 0 })) : all), [all, manage, goals]);
  const [, tick] = useState(0); // "Ends in 2 hours" keeps counting
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t); }, []);
  const columns = useMemo(() => { const sorted = [...list].sort(byDefault); return (["easy", "medium", "hard"] as const).map((d) => ({ d, items: sorted.filter((b) => b.difficulty === d) })); }, [list]);
  return (
    <div className="mt-8 lg:mt-10 flex items-start justify-center">
      <div className="flex w-full h-[85vh] gap-4 overflow-x-scroll snap-x snap-mandatory lg:overflow-x-hidden lg:snap-none">
        <div className="shrink-0 w-screen snap-start lg:shrink lg:basis-2/3 lg:min-w-0 lg:w-auto lg:snap-none bg-background-dark rounded-xl clamp-[p-2-8-clamp] h-full flex flex-col items-center">
          <div className="flex gap-2 items-center mb-2"><h2 className="text-center text-secondary-foreground clamp-[text-xl-3xl-clamp] font-bold">BOUNTY BOARD</h2>{manage && <PostBountyTool list={mode} />}</div>
          <div className="flex justify-center border rounded-xl w-full flex-1 min-h-0">
            {columns.map(({ d, items }) => (
              <div key={d} className="pr-1 py-2 flex flex-col flex-1 basis-0 min-w-0 first:border-none border-l">
                <h3 className="text-center clamp-[text-sm-2xl-clamp] font-semibold uppercase">{DIFF[d]}</h3>
                <ScrollArea className="w-full flex-1 min-h-0" viewportClassName="pt-2 [scrollbar-gutter:stable]">
                  <div className="flex flex-col w-full gap-4">
                    {items.some(isLive)
                      ? items.filter(isLive).map((b) => <Card key={b.id} b={b} />)
                      : <div className="flex items-center justify-center text-center text-secondary-light w-full p-2 rounded-xl border-2 h-28 clamp-[text-xs-base-clamp]"><p>There are currently no bounties of this difficulty.</p></div>}
                    <Collapsible.Root className="w-full">
                      <Collapsible.Trigger className="flex w-fit items-center cursor-pointer! rounded-sm m-1 text-sm font-medium transition-all group">
                        <h3 className="clamp-[text-sm-xl-clamp] font-semibold uppercase">Previous Bounties</h3>
                        <ChevronDown className="w-6 h-6 transition-transform text-primary group-data-[state=open]:rotate-180" />
                      </Collapsible.Trigger>
                      <Collapsible.Content className="overflow-hidden">
                        <div className="p-0"><div className="flex flex-col w-full gap-2">{items.filter((b) => !isLive(b)).map((b) => <Card key={b.id} b={b} />)}</div></div>
                      </Collapsible.Content>
                    </Collapsible.Root>
                  </div>
                </ScrollArea>
              </div>
            ))}
          </div>
        </div>
        <div className="shrink-0 w-screen snap-start lg:shrink lg:basis-1/3 lg:min-w-0 lg:w-auto lg:snap-none bg-background-dark rounded-xl clamp-[p-2-2-clamp]"><Outlet /></div>
      </div>
    </div>
  );
}
