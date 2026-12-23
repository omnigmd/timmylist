import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { ChevronDown, ExternalLink } from "lucide-react";
import clsx from "clsx";
import { get, type Change, type LevelDetails } from "../lib/api";
import { Flag, SearchBar, UserChip, YouTubeIcon, fmtDate } from "../components/aredl";

export const Route = createFileRoute("/list/$id")({
  loader: async ({ params }) => {
    const [level, changes] = await Promise.all([
      get<LevelDetails>("/levels/" + encodeURIComponent(params.id)).catch(() => { throw notFound(); }),
      get<Change[]>("/changelog").catch(() => [] as Change[]),
    ]);
    return { level, changes };
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? [{ title: (loaderData.level.position ? "#" + loaderData.level.position + " - " : "Pending - ") + loaderData.level.name }] : [],
  }),
  component: LevelPage,
  notFoundComponent: () => (
    <section className="flex-1 bg-background-dark rounded-2xl p-8 text-center">
      <h2 className="text-2xl mb-2">Level not found</h2>
      <p className="text-secondary-light">This level isn&apos;t on the Timmylist.</p>
    </section>
  ),
});

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex-1 text-center uppercase p-1 border-r border-secondary-light last:border-none">
      <span className="flex justify-center items-center gap-1 text-primary text-[clamp(0.75rem,0.374rem+0.94vw,1.125rem)] whitespace-nowrap">{label}</span>
      <span className="flex justify-center items-center text-secondary-foreground clamp-text-xl-3xl">{children}</span>
    </div>
  );
}

function PositionHistory({ changes }: { changes: Change[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-6 mr-4 text-left">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-fit items-center cursor-pointer! rounded-sm m-1 text-sm font-medium transition-all" aria-expanded={open}>
        <h2 className="transition-colors text-3xl font-medium px-0.5 hover:text-secondary-light">Position History</h2>
        <ChevronDown className={clsx("w-6 h-6 transition-transform text-primary", open && "rotate-180")} />
      </button>
      {open && (
        <div className="overflow-hidden">
          {changes.length ? (
            <table className="w-full mt-2 text-sm">
              <thead>
                <tr className="text-primary uppercase text-left"><th className="p-2 font-light">Date</th><th className="p-2 font-light">Change</th><th className="p-2 font-light">Position</th></tr>
              </thead>
              <tbody>
                {changes.map((c, i) => (
                  <tr key={i} className="border-b last:border-none">
                    <td className="p-2 text-secondary-light">{c.date}</td>
                    <td className="p-2 capitalize">{c.kind}</td>
                    <td className="p-2">{c.from ? "#" + c.from + " → " : ""}{c.to ? "#" + c.to : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-secondary-light m-2">No position changes yet.</p>
          )}
        </div>
      )}
    </div>
  );
}

function Records({ level }: { level: LevelDetails }) {
  const [q, setQ] = useState("");
  const recs = useMemo(() => level.records.filter((r) => !r.is_verification), [level]);
  const shown = recs.filter((r) => !q.trim() || r.submitted_by.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="shrink-0 snap-center w-screen lg:shrink lg:basis-1/4 lg:min-w-0 lg:w-max lg:snap-none lg:flex-col lg:flex-1">
      <div className="w-full h-full bg-background-dark rounded-xl items-center flex flex-col">
        <div className="flex flex-col w-11/12 mt-7 gap-2">
          <h2 className="border-b border-secondary-light pb-2 clamp-text-xl-2xl font-medium">{recs.length ? "Records (" + recs.length + ")" : "No records"}</h2>
          {recs.length > 0 && (
            <>
              <SearchBar value={q} onChange={setQ} />
              <div className="relative flex min-h-0 flex-col overflow-hidden w-full h-[calc(100vh-320px)] pr-3">
                <div className="scroll-area min-h-0 flex-1 px-3 w-full">
                  {shown.map((r) => (
                    <div key={r.submitted_by.name} className="flex justify-between items-center">
                      <div className="flex gap-x-1 items-center justify-start">
                        <Flag cc={r.submitted_by.country} size="lg" />
                      </div>
                      <div className="flex flex-col flex-1">
                        <UserChip name={r.submitted_by.name} className="py-0.5 px-1 ml-1 clamp-text-xs-base bg-transparent text-secondary-foreground" />
                        <p className="clamp-text-xs-base text-secondary-light leading-none mb-1 ml-2">{fmtDate(r.achieved_at)}</p>
                      </div>
                      <div className="flex justify-end gap-2 items-center">
                        {r.video_url && (
                          <a href={r.video_url} target="_blank" rel="noopener" aria-label={"Watch " + r.submitted_by.name + "'s completion"}>
                            <YouTubeIcon className="w-13 h-11 hover:scale-105 transition-transform" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function LevelPage() {
  const { level, changes } = Route.useLoaderData();
  const vid = level.verification?.youtube_id || level.records.find((r) => r.youtube_id)?.youtube_id || null;
  const history = changes.filter((c) => String(c.level.id) === String(level.id));
  const people: [string, string[]][] = [
    ["Publisher", level.publisher ? [level.publisher] : []],
    ["Verifier", level.verifier ? [level.verifier] : []],
    ["Creators", level.creators],
  ];
  return (
    <section className="flex shrink-0 lg:snap-none h-full lg:shrink lg:basis-3/4 lg:min-w-0 lg:flex-3 gap-x-2">
      <div className="flex shrink-0 snap-start w-screen lg:shrink lg:basis-2/4 lg:min-w-0 lg:w-max lg:snap-none lg:flex-col lg:flex-2">
        <div className="flex flex-col items-center w-full h-full bg-background-dark rounded-2xl p-[clamp(0.75rem,0.25rem+1.25vw,1.25rem)]">
          <div className="flex flex-col items-start w-full">
            <h1 className="flex justify-between border-b text-secondary-foreground border-secondary-light pb-2 w-full text-4xl box-border overflow-hidden text-ellipsis font-medium mb-2">{level.name}</h1>
          </div>
          <div className="relative flex min-h-0 flex-col overflow-hidden h-[calc(100vh-220px)] w-full">
            <div className="scroll-area min-h-0 flex-1 px-3 w-full">
              {level.description && (
                <div className="flex flex-col items-start w-full">
                  <p className="p-0 text-start w-full text-[clamp(0.875rem,0.623rem+0.63vw,1.125rem)]">{level.description}</p>
                </div>
              )}
              <div className="w-full lg:w-11/12">
                <div className="flex flex-col mr-4 mb-2">
                  {vid ? (
                    <div className="my-3">
                      <div className="relative w-full aspect-video h-full overflow-hidden rounded-2xl">
                        <iframe className="w-full h-full" src={"https://www.youtube.com/embed/" + vid + "?rel=0"} title={level.name + " verification"} allowFullScreen loading="lazy" />
                      </div>
                    </div>
                  ) : level.thumbnail ? (
                    <div className="my-3"><img className="w-full aspect-video object-cover rounded-2xl" src={level.thumbnail} alt="" /></div>
                  ) : null}
                  {level.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {level.tags.map((t) => (
                        <div key={t} className="group bg-background-light cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors border border-secondary-light text-secondary-foreground text-[clamp(0.875rem,0.623rem+0.63vw,1.125rem)] rounded-lg px-2 py-0.5">
                          <p>{t}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex mr-4 mb-2">
                  <Stat label="LEVEL ID">{level.level_id ?? "-"}</Stat>
                  <Stat label="list points">{level.points}</Stat>
                  <Stat label="records">{level.records.filter((r) => !r.is_verification).length}</Stat>
                </div>
                <div className="flex mr-4 mb-2">
                  <Stat label="song">
                    {level.song.url ? (
                      <a className="flex items-center" href={level.song.url} target="_blank" rel="noopener">
                        {level.song.newgrounds_id ? "NG" : "LINK"}<ExternalLink className="ml-1 w-4 h-4" />
                      </a>
                    ) : (
                      "-"
                    )}
                  </Stat>
                  <Stat label="position">{level.position ? "#" + level.position : "PENDING"}</Stat>
                  <Stat label="packs">{level.packs.length || "-"}</Stat>
                </div>
                <div className="relative flex min-h-0 flex-col overflow-hidden max-h-[20vh]">
                  <div className="scroll-area min-h-0 flex-1 px-3 w-full">
                    <div className="grid mt-2 mr-4 grid-cols-[max-content_3fr] gap-4 text-justify">
                      {people.filter(([, n]) => n.length).map(([label, names]) => (
                        <div key={label} className="contents">
                          <span className="uppercase text-primary font-light">{label}</span>
                          <div className="inline-flex flex-row flex-wrap items-center gap-2">
                            {names.map((n) => <UserChip key={n} name={n} />)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                {level.verification?.video_url && (
                  <a className="inline-flex items-center gap-2 mt-4 text-secondary-light hover:text-primary transition-colors" href={level.verification.video_url} target="_blank" rel="noopener">
                    <YouTubeIcon className="w-6 h-5" /> Verification video
                  </a>
                )}
                <PositionHistory changes={history} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <Records level={level} />
    </section>
  );
}
