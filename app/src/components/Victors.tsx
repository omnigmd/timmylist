import { Link } from "@tanstack/react-router";
import type { Badge } from "../lib/api";
import { cn } from "../lib/cn";
import { Avatar } from "./Avatar";
import { VirtualList } from "./VirtualList";

const TROPHY = ["", "clamp-[w-6-12-clamp] m-auto", "clamp-[w-4-8-clamp] m-auto"];
/** AREDL's CompletedByUsers: who finished a pack or a bounty, and when. The bounty board shows trophies and scrolls the list by itself (it has no scrollElement). */
export function Victors({ list, trophies, className, scrollElement }: { list: { name: string; badge?: Badge | null; at: string | null }[]; trophies?: boolean; className?: string; scrollElement?: HTMLElement | null }) {
  return (
    <VirtualList items={list} estimateSize={() => 80} overscan={10} getItemKey={(i) => list[i].name} className={cn("min-h-0 w-full", className)} scrollElement={scrollElement} renderItem={(v, i) => (
      <Link to="/profile/user/$name" params={{ name: v.name }} className="flex justify-between items-center p-2 rounded-xl hover:bg-background-semilight transition-colors clamp-[text-xs-base-clamp]">
        <div className="flex items-center gap-4">
          {trophies && <div className="clamp-[min-w-4-16-clamp] clamp-[w-8-16-clamp] shrink-0">{i < 3 ? <img src={"/assets/top" + (i + 1) + ".webp"} alt={"Top " + (i + 1)} className={TROPHY[i]} /> : <span />}</div>}
          <Avatar name={v.name} badge={v.badge} className="clamp-[size-10-16-clamp]" />
          <p className="clamp-[text-xs-base-clamp]">{v.name}</p>
        </div>
        <p className="text-secondary-light text-right clamp-[text-xs-base-clamp]">{v.at ? new Date(v.at).toLocaleString() : ""}</p>
      </Link>
    )} />
  );
}
