import { useEffect } from "react";
import { NotFound } from "../components/NotFound";
import { ScrollView } from "../components/ui/scroll";
import { Link, createFileRoute, getRouteApi, notFound } from "@tanstack/react-router";
import { CircleCheckBig } from "lucide-react";
import { get, type LeaderboardPage, type Level } from "../lib/api";
import { LevelRow, pointsText } from "../components/aredl";
import { TEXT_SHADOW, tierOf } from "../lib/packs";
import { Avatar } from "../components/Avatar";
import { Progress, useDone, type PackFull } from "./packs";

const parent = getRouteApi("/packs");

export const Route = createFileRoute("/packs/$id")({
  loaderDeps: ({ search }) => ({ list: (search as { list?: string }).list }),
  loader: async ({ deps }) => {
    const [levels, board] = await Promise.all([get<Level[]>("/levels").catch(() => [] as Level[]), get<LeaderboardPage>("/leaderboard?per_page=200" + (deps.list === "platformer" ? "&list=platformer" : "")).catch(() => null)]);
    return { levels, board: board?.data ?? [] };
  },
  head: ({ params }) => ({ meta: [{ title: decodeURIComponent(params.id) }] }),
  component: PackPage,
  notFoundComponent: PackNotFound,
});

// AREDL: "Pack not found." with the tab titled "Unknown Pack"
function PackNotFound() {
  useEffect(() => { document.title = "Unknown Pack"; }, []);
  return <NotFound text="Pack not found." />;
}

function PackPage() {
  const packs = parent.useLoaderData() as PackFull[];
  const { id } = Route.useParams();
  const { levels, board } = Route.useLoaderData();
  const done = useDone();
  const badgeOf = (n: string) => board.find((b) => b.name.toLowerCase() === n.toLowerCase())?.featured_badge ?? null;
  const name = (() => { try { return decodeURIComponent(id); } catch { return id; } })();
  const p = packs.find((x) => x.name === name || x.name === id);
  if (!p) throw notFound();
  const t = tierOf(p.tier);
  const lv = (lid: number | string) => levels.find((l) => String(l.id) === String(lid));
  const nb = done ? p.levels.filter((l) => done.has(String(l.id))).length : 0;
  return (
    <>
      <div className="flex flex-col gap-3 w-full">
        <div className="relative min-h-0 overflow-hidden flex flex-col gap-3 items-start h-[calc(100vh-170px)] w-full">
          <ScrollView className="min-h-0 flex-1 px-3 w-full">
            <div className="flex justify-between">
              <h2 className="flex items-center gap-2 text-4xl">
                {p.color && <i className="inline-block size-5 rounded-full" style={{ background: p.color }} aria-hidden="true" />}
                {p.name}
                {!!p.levels.length && nb === p.levels.length && <CircleCheckBig className="text-primary" size={48} />}
              </h2>
            </div>
            <div className="flex flex-col my-2 gap-4 lg:flex-row lg:justify-between w-full">
              <div className="flex gap-2 items-center">
                <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
                  <div className="group rounded-sm bg-background-light px-2 py-1 font-medium text-secondary-foreground" style={{ background: t.bg, textShadow: TEXT_SHADOW }}>
                    <p>{t.label}</p>
                  </div>
                </div>
                <p>+{Math.round(p.points * 10) / 10} points</p>
              </div>
              <div className="flex items-center"><p className="text-xl">{nb}/{p.levels.length} levels completed</p></div>
            </div>
            <div className="w-full"><Progress pct={p.levels.length ? (nb * 100) / p.levels.length : 0} height={10} /></div>
            <p className="mt-2">{p.description}</p>
            <h3 className="text-3xl/16 font-semibold">Levels</h3>
            <div className="flex h-full min-h-0 w-full flex-col"><div className="min-h-0 flex-1 w-full">
              {p.levels.map((l) => (
                <LevelRow key={l.id} id={l.id} position={l.position} name={l.name} sub={pointsText(l.position, l.points, lv(l.id)?.legacy)} thumb={lv(l.id)?.thumbnail} grey={(!!done && !done.has(String(l.id))) || !!lv(l.id)?.legacy} beaten={!!done?.has(String(l.id))} />
              ))}
            </div></div>
            <h3 className="text-3xl/16 font-semibold mt-4">{p.victors.length ? "Victors (" + p.victors.length + ")" : "No Victors"}</h3>
            <div className="min-h-0 w-full">
              {p.victors.map((v) => (
                <Link key={v.name} to="/profile/user/$name" params={{ name: v.name }} className="flex justify-between items-center p-2 rounded-xl hover:bg-background-semilight transition-colors clamp-[text-xs-base-clamp]">
                  <div className="flex items-center gap-4">
                    <Avatar name={v.name} badge={badgeOf(v.name)} className="clamp-[size-10-16-clamp]" />
                    <p className="clamp-[text-xs-base-clamp]">{v.name}</p>
                  </div>
                  <p className="text-secondary-light text-right clamp-[text-xs-base-clamp]">{v.finished_at ? new Date(v.finished_at).toLocaleString() : ""}</p>
                </Link>
              ))}
            </div>
          </ScrollView>
        </div>
      </div>
    </>
  );
}
