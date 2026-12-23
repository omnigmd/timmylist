import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, createFileRoute, useParams } from "@tanstack/react-router";
import { ClockFading, Funnel, Star } from "lucide-react";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { SearchBar, Tabs } from "../components/aredl";

// AREDL's list page: the level list on the left, the level and its records on the right.
export const Route = createFileRoute("/list")({
  loader: () => get<Level[]>("/levels"),
  component: ListLayout,
});

function Sidebar({ levels }: { levels: Level[] }) {
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(false);
  const [hidePending, setHidePending] = useState(false);
  const [newest, setNewest] = useState(false);
  const params = useParams({ strict: false }) as { id?: string };
  const active = useRef<HTMLAnchorElement>(null);
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    const out = levels.filter((l) => !!l.platformer === (mode === "platformer")).filter((l) => !hidePending || !l.pending).filter((l) => !k || l.name.toLowerCase().includes(k) || String(l.position) === k.replace("#", ""));
    return newest ? out.slice().reverse() : out;
  }, [levels, mode, q, hidePending, newest]);
  useEffect(() => { active.current?.scrollIntoView({ block: "nearest" }); }, [params.id]);
  return (
    <section className="flex shrink-0 w-screen snap-center overflow-y-hidden lg:snap-none lg:shrink lg:basis-1/4 lg:min-w-0 lg:flex-col lg:w-max lg:flex-1 h-full lg:overflow-x-hidden bg-background-dark rounded-2xl">
      <div className="flex flex-col items-center gap-4 w-full">
        <div className="pt-4 pb-2 w-5/6">
          <Tabs size="text-[clamp(0.875rem,0.499rem+0.94vw,1.25rem)]" tabs={[{ value: "classic", label: "classic" }, { value: "platformer", label: "platformer" }]} value={mode} onChange={setMode} />
        </div>
        <div className="flex justify-between items-center mb-2 w-11/12">
          <SearchBar value={q} onChange={setQ} />
          <div className="relative flex">
            <button type="button" aria-label="Filters" aria-expanded={filter} onClick={() => setFilter((f) => !f)} className={clsx("relative mx-2 transition-colors hover:text-secondary-foreground cursor-pointer", hidePending ? "text-primary" : "text-secondary-light")}>
              <Funnel />
            </button>
            <button type="button" aria-label="Reverse the order" title="Reverse the order" onClick={() => setNewest((n) => !n)} className={clsx("relative mx-2 transition-colors hover:text-secondary-foreground cursor-pointer", newest ? "text-primary" : "text-secondary-light")}>
              <ClockFading />
            </button>
            {filter && (
              <div className="absolute right-0 top-full z-40 mt-2 w-56 rounded-xl border bg-background-light p-3 shadow-lg">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={hidePending} onChange={(e) => setHidePending(e.target.checked)} className="accent-[hsl(var(--primary))]" />
                  Hide pending levels
                </label>
              </div>
            )}
          </div>
        </div>
        <div className="relative flex min-h-0 flex-col overflow-hidden h-[calc(100vh-305px)] w-full">
          <div className="scroll-area min-h-0 flex-1 px-3 w-full">
            {shown.map((l) => {
              const on = String(l.id) === params.id;
              return (
                <Link
                  key={l.id}
                  ref={on ? active : undefined}
                  to="/list/$id"
                  params={{ id: String(l.id) }}
                  className={clsx(
                    "p-1.5 rounded-md my-0.5 group flex w-full items-center transition cursor-pointer focus-visible:bg-primary focus-visible:text-primary-foreground outline-none pl-3.5",
                    on ? "bg-primary hover:bg-primary text-primary-foreground hover:text-primary-foreground transition-none" : "bg-background-light-transparent hover:bg-secondary-light",
                  )}
                >
                  <p className="w-20 text-center clamp-text-xl-2xl lg:text-[clamp(0.875rem,0.623rem+0.63vw,1.125rem)]">{l.position ? "#" + l.position : "-"}</p>
                  <p className="text-start clamp-text-xl-2xl lg:text-[clamp(0.875rem,0.623rem+0.63vw,1.125rem)] truncate">{l.name}</p>
                  <Star className="size-6.5 ml-auto cursor-pointer transition-opacity opacity-0 group-hover:opacity-80 hover:opacity-100" />
                </Link>
              );
            })}
            {!shown.length && <p className="text-center text-secondary-light p-4">No levels found.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

function ListLayout() {
  const levels = Route.useLoaderData();
  return (
    <div className="flex h-[calc(100vh-120px)] overflow-y-hidden overflow-x-scroll snap-x snap-mandatory gap-x-2 lg:flex-1 lg:overflow-x-hidden lg:snap-none">
      <Sidebar levels={levels} />
      <Outlet />
    </div>
  );
}
