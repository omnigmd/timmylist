import { Link, createFileRoute, getRouteApi, notFound } from "@tanstack/react-router";
import { get, type Level } from "../lib/api";
import { LevelRow, fmtNum } from "../components/aredl";
import { TEXT_SHADOW, tierOf } from "../lib/packs";
import { AVATAR_DEFAULT, avatarUrl } from "../lib/avatar";
import { Progress, type PackFull } from "./packs";

const parent = getRouteApi("/packs");

export const Route = createFileRoute("/packs/$id")({
  loader: async () => ({ levels: await get<Level[]>("/levels").catch(() => [] as Level[]) }),
  head: ({ params }) => ({ meta: [{ title: decodeURIComponent(params.id) }] }),
  component: PackPage,
});

function PackPage() {
  const packs = parent.useLoaderData() as PackFull[];
  const { id } = Route.useParams();
  const { levels } = Route.useLoaderData();
  const name = (() => { try { return decodeURIComponent(id); } catch { return id; } })();
  const p = packs.find((x) => x.name === name || x.name === id);
  if (!p) throw notFound();
  const t = tierOf(p.tier);
  const thumb = (lid: number | string) => levels.find((l) => String(l.id) === String(lid))?.thumbnail ?? null;
  return (
    <aside className="h-full w-screen snap-start bg-background-dark rounded-xl p-4 pt-8 flex shrink-0 lg:w-max lg:snap-none lg:shrink lg:basis-1/2 lg:min-w-0 lg:flex-1">
      <div className="flex flex-col gap-3 w-full">
        <div className="relative min-h-0 overflow-hidden flex flex-col gap-3 items-start h-[calc(100vh-170px)] w-full">
          <div className="scroll-area min-h-0 flex-1 px-3 w-full">
            <div className="flex justify-between">
              <h2 className="flex items-center gap-2 text-4xl leading-[2.5rem]">
                {p.color && <i className="inline-block size-5 rounded-full" style={{ background: p.color }} aria-hidden="true" />}
                {p.name}
              </h2>
            </div>
            <div className="flex flex-col my-2 gap-4 lg:flex-row lg:justify-between w-full">
              <div className="flex gap-2 items-center">
                <div className="group rounded-sm bg-background-light px-2 py-1 font-medium text-secondary-foreground clamp-text-xs-base" style={{ background: t.bg, textShadow: TEXT_SHADOW }}>
                  <p>{t.label}</p>
                </div>
                <p>+{fmtNum(p.points)} points</p>
              </div>
              <div className="flex items-center"><p className="text-xl">{p.levels.length} levels</p></div>
            </div>
            <div className="w-full"><Progress pct={0} height={10} /></div>
            <h3 className="text-3xl leading-16 font-semibold">Levels</h3>
            <div className="flex flex-col">
              {p.levels.map((l) => (
                <LevelRow key={l.id} id={l.id} position={l.position} name={l.name} sub={"+" + fmtNum(l.points) + " points"} thumb={thumb(l.id)} />
              ))}
            </div>
            <h3 className="text-3xl leading-16 font-semibold mt-4">Victors ({p.victors.length})</h3>
            <div className="min-h-0 w-full">
              {p.victors.map((v) => (
                <Link key={v.name} to="/profile/user/$name" params={{ name: v.name }} className="flex justify-between items-center p-2 rounded-xl hover:bg-background-semi-light transition-colors clamp-text-xs-base">
                  <div className="flex items-center gap-4">
                    <div className="relative inline-block shrink-0 overflow-visible clamp-size-10-16">
                      <img className="rounded-full w-full h-full" src={avatarUrl(v.name)} onError={(e) => { e.currentTarget.src = AVATAR_DEFAULT; }} alt="Avatar" />
                    </div>
                    <p className="clamp-text-xs-base">{v.name}</p>
                  </div>
                  <p className="text-secondary-light text-right clamp-text-xs-base">{v.finished_at ? new Date(v.finished_at).toLocaleString("en-US") : ""}</p>
                </Link>
              ))}
              {!p.victors.length && <p className="text-secondary-light p-2">Nobody has finished this pack yet.</p>}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
