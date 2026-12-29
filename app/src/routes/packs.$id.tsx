import { NotFound } from "../components/NotFound";
import { ScrollArea } from "../components/ui/scroll";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { CircleCheckBig } from "lucide-react";
import { get, type LeaderboardPage, type Level } from "../lib/api";
import { LevelRow, pointsText } from "../components/aredl";
import { VirtualList } from "../components/VirtualList";
import { useState } from "react";
import { TEXT_SHADOW, packSlug } from "../lib/packs";
import { usePageScope } from "../lib/staffMode";
import { PackTool } from "../lib/onPage";
import { useDone, type PackFull } from "./packs";
import { ProgressBar } from "../components/ui/progress";
import { Victors } from "../components/Victors";
import { meta } from "../lib/meta";

export const Route = createFileRoute("/packs/$id")({
  loaderDeps: ({ search }) => ({ list: (search as { list?: string }).list }),
  loader: async ({ params, deps }) => {
    const [packs, levels, board] = await Promise.all([get<PackFull[]>("/packs"), get<Level[]>("/levels").catch(() => [] as Level[]), get<LeaderboardPage>("/leaderboard?per_page=200" + (deps.list === "platformer" ? "&list=platformer" : "")).catch(() => null)]);
    const pack = packs.find((p) => p.name === params.id || packSlug(p.name) === params.id);
    if (!pack) throw notFound();
    return { pack, levels, board: board?.data ?? [] };
  },
  head: ({ loaderData }) => { const title = loaderData?.pack.name || "Unknown Pack"; return { meta: meta({ title, imageAlt: "Thumbnail for " + title, fullImage: true }) }; },
  component: PackPage,
  notFoundComponent: () => <NotFound text="Pack not found." />,
});

function PackPage() {
  const { pack: p, levels, board } = Route.useLoaderData();
  const done = useDone(), [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const badgeOf = (n: string) => board.find((b) => b.name.toLowerCase() === n.toLowerCase())?.featured_badge ?? null;
  const may = usePageScope(), t = { id: p.tier, name: p.tier_name, color: p.tier_color };
  const lv = (lid: number | string) => levels.find((l) => String(l.id) === String(lid));
  const nb = done ? p.levels.filter((l) => done.has(String(l.id))).length : 0;
  return (
    <>
      <div className="flex flex-col gap-3 w-full">
        <ScrollArea viewportRef={setScroller} className="flex flex-col gap-3 items-start h-[calc(100vh-170px)] w-full">
            <div className="flex justify-between">
              <h2 className="flex items-center gap-2 text-4xl">
                {p.color && <i className="inline-block size-5 rounded-full" style={{ background: p.color }} aria-hidden="true" />}
                {p.name}
                {!!p.levels.length && nb === p.levels.length && <CircleCheckBig className="text-primary" size={48} />}
              </h2>
              {may("pack_modify") && <PackTool key={p.name} name={p.name} tier={t} list={p.platformer ? "platformer" : "classic"} />}
            </div>
            <div className="flex flex-col my-2 gap-4 lg:flex-row lg:justify-between w-full">
              <div className="flex gap-2 items-center">
                <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
                  <div className="group rounded-sm bg-background-light px-2 py-1 font-medium text-secondary-foreground" style={{ background: t.color, textShadow: TEXT_SHADOW }}>
                    <p>{t.name}</p>
                  </div>
                </div>
                <p>+{Math.round(p.points * 10) / 10} points</p>
              </div>
              <div className="flex items-center"><p className="text-xl">{nb}/{p.levels.length} levels completed</p></div>
            </div>
            <div className="w-full"><ProgressBar value={nb} max={p.levels.length} animate /></div>
            <p className="mt-2">{p.description}</p>
            <h3 className="text-3xl/16 font-semibold">Levels</h3>
            <div className="flex h-full min-h-0 w-full flex-col">
              <VirtualList items={p.levels} estimateSize={() => 100} overscan={10} getItemKey={(i) => String(p.levels[i].id)} className="min-h-0 flex-1 w-full" scrollElement={scroller} renderItem={(l) => (
                <LevelRow id={l.id} position={l.position} name={l.name} sub={pointsText(l.position, l.points, lv(l.id)?.legacy)} thumb={lv(l.id)?.thumbnail} grey={(!!done && !done.has(String(l.id))) || !!lv(l.id)?.legacy} beaten={!!done?.has(String(l.id))} />
              )} />
            </div>
            <h3 className="text-3xl/16 font-semibold mt-4">{p.victors.length ? "Victors (" + p.victors.length + ")" : "No Victors"}</h3>
            <Victors list={p.victors.map((v) => ({ name: v.name, badge: badgeOf(v.name), at: v.finished_at }))} scrollElement={scroller} />
          </ScrollArea>
      </div>
    </>
  );
}
