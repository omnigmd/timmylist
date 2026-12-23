import { useMemo, useState } from "react";
import { Link, Outlet, createFileRoute, useParams } from "@tanstack/react-router";
import clsx from "clsx";
import { Funnel } from "lucide-react";
import { get, type Pack } from "../lib/api";
import { SearchBar, Tabs } from "../components/aredl";
import { TIERS, packSlug } from "../lib/packs";

export type PackFull = Pack & { color?: string | null; victors: { name: string; country: string; finished_at: string | null }[] };

export const Route = createFileRoute("/packs")({
  loader: () => get<PackFull[]>("/packs"),
  head: () => ({ meta: [{ title: "Packs" }] }),
  component: Packs,
});

function Progress({ pct, height, on }: { pct: number; height: number; on?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded shrink-0 bg-secondary-light" role="progressbar" aria-valuenow={Math.round(pct)} style={{ width: "100%", height }}>
      <div className={clsx("block", on ? "bg-primary-foreground" : "bg-primary")} style={{ width: pct + "%", height: "100%", transition: "width 500ms ease, background-color 150ms ease" }} />
    </div>
  );
}
export { Progress };

function Packs() {
  const packs = Route.useLoaderData();
  const params = useParams({ strict: false }) as { id?: string };
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(false);
  const [tier, setTier] = useState("");
  const k = q.trim().toLowerCase();
  const groups = useMemo(
    () => TIERS.map((t) => ({ t, packs: (mode === "classic" ? packs : []).filter((p) => (p.tier || "iron") === t.key && (!tier || t.key === tier) && (!k || p.name.toLowerCase().includes(k))) })).filter((g) => g.packs.length),
    [packs, mode, k, tier],
  );
  return (
    <div>
      <div className="flex overflow-x-scroll snap-x snap-mandatory gap-x-2 lg:flex-1 lg:overflow-x-hidden lg:snap-none h-[calc(100vh-120px)]">
        <main className="bg-background-dark rounded-xl flex-col flex shrink-0 w-screen snap-start overflow-y-hidden lg:snap-none lg:shrink lg:basis-1/2 lg:min-w-0 lg:flex-col lg:w-max lg:flex-1 h-full lg:overflow-x-hidden">
          <div className="px-4 lg:px-12 pt-4">
            <div className="flex flex-col lg:flex-row items-center lg:gap-8 pb-2">
              <h1 className="text-secondary-foreground text-[3rem] leading-[3rem] font-semibold">Packs</h1>
              <div className="my-2">
                <Tabs size="md" tabs={[{ value: "classic", label: "classic" }, { value: "platformer", label: "platformer" }]} value={mode} onChange={setMode} />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center w-full relative">
                <SearchBar value={q} onChange={setQ} />
                <button type="button" aria-label="Filters" aria-expanded={filter} onClick={() => setFilter((f) => !f)}>
                  <Funnel size={32} className={clsx("mx-2 transition-colors hover:text-secondary-foreground cursor-pointer", tier ? "text-primary" : "text-secondary-light")} />
                </button>
                {filter && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-56 rounded-xl border bg-background-light p-3 shadow-lg">
                    <label className="block text-sm text-secondary-light mb-1" htmlFor="pktier">Tier</label>
                    <select id="pktier" value={tier} onChange={(e) => setTier(e.target.value)} className="w-full rounded-md bg-background-darker p-2 text-secondary-foreground outline-none focus:ring-2 focus:ring-ring">
                      <option value="">All tiers</option>
                      {TIERS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-col overflow-hidden lg:h-[calc(100vh-260px)] m-2 pt-4">
            <div className="scroll-area min-h-0 flex-1 px-3 w-full">
              <div className="flex flex-col md:grid md:grid-cols-2 gap-3 px-4 lg:px-8">
                {groups.map(({ t, packs: ps }) => (
                  <div key={t.key} className="gap-3 bg-background-dark rounded-xl">
                    <div className="flex justify-between w-full p-2 rounded-t-xl" style={{ background: t.bg }}>
                      <h2 className="text-shadow-3">{t.label}</h2>
                    </div>
                    <div className="relative flex min-h-0 flex-col overflow-hidden my-2 pr-1 max-h-[60vh] lg:max-h-[40vh]">
                      <div className="scroll-area min-h-0 flex-1 px-3 w-full">
                        <div className="flex flex-col gap-2">
                          {ps.map((p) => {
                            const on = params.id === packSlug(p.name) || (params.id && decodeURIComponent(params.id) === p.name);
                            return (
                              <Link
                                key={p.name}
                                to="/packs/$id"
                                params={{ id: p.name }}
                                className={clsx("transition-all p-2 cursor-pointer rounded-lg text-left", on ? "bg-primary hover:bg-primary text-primary-foreground hover:text-primary-foreground" : "bg-background-dark hover:bg-background-light")}
                                style={p.color && !on ? { boxShadow: "inset 4px 0 0 " + p.color } : undefined}
                              >
                                <div className="flex justify-between">
                                  <p className="text-xl font-semibold">{p.name}</p>
                                  <p>{p.levels.length} levels</p>
                                </div>
                                <div className="h-2 w-full flex items-center"><Progress pct={0} height={5} on={!!on} /></div>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                {!groups.length && <p className="text-secondary-light">{mode === "platformer" ? "No platformer packs yet." : "No packs found."}</p>}
              </div>
            </div>
          </div>
        </main>
        <Outlet />
      </div>
    </div>
  );
}
