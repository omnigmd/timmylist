import { ScrollView } from "../components/ui/scroll";
import { PartnerDialog } from "../components/PartnerDialog";
import { tagDescription } from "../lib/tags";
import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { ChevronDown, ExternalLink, Info } from "lucide-react";
import { Dialog, Tip } from "../components/SettingsDialog";
import { toast } from "../components/Toaster";
import clsx from "clsx";
import { get, type Change, type LevelDetails } from "../lib/api";
import { usePageBackground } from "../components/Background";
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

// a level tag; hovering shows AREDL's description of the tag
function TagTip({ text, children }: { text?: string; children: ReactNode }) {
  return text ? <Tip text={text} side="bottom">{children}</Tip> : <>{children}</>;
}

// one cell of AREDL's level stats; an info icon explains where the number comes from
function Stat({ label, children, info, partner }: { label: string; children: ReactNode; info?: string; partner?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex-1 text-center uppercase p-1 border-r border-secondary-light last:border-none">
      <span className={clsx("flex justify-center items-center text-primary clamp-[text-xs-lg-clamp] whitespace-nowrap", label !== "LEVEL ID" && "gap-1")}>
        {label}
        {info && <Tip text={info} side="top"><Info className="cursor-pointer" onClick={() => partner && setOpen(true)} /></Tip>}
      </span>
      {open && partner && <PartnerDialog id={partner} onClose={() => setOpen(false)} />}
      {children}
    </div>
  );
}
const VAL = "flex justify-center items-center text-secondary-foreground clamp-[text-xl-3xl-clamp]";

// AREDL's "Custom Copies" window: the approved copy IDs of a level, a "Check ID status" box, and cards that copy their ID
function Copies({ copies, onClose }: { copies: NonNullable<LevelDetails["custom_copies"]>; onClose: () => void }) {
  const [q, setQ] = useState("");
  const ok = q && copies.some((c) => String(c.id) === q);
  const copy = (id: string) => navigator.clipboard.writeText(id).then(() => toast("Copied ID " + id + " to clipboard!"), () => toast("Copy blocked by browser", true));
  return (
    <Dialog title="Custom Copies" sub="These are custom copies for this level that have already been reviewed by our staff. Some copies are not shown here, so you can also try using the field below to check if a specific ID was previously allowed or not. If you want to use a copy that has not been reviewed yet for a submission, please contact our support on Discord to get it approved." onClose={onClose}>
      <div className="flex flex-col gap-2">
        <label htmlFor="copy_check">Check ID status</label>
        <input id="copy_check" inputMode="numeric" autoComplete="off" placeholder="Search for a specific custom copy ID..." value={q} onChange={(e) => setQ(e.target.value.replace(/\D/g, ""))}
          className="rounded-md bg-background-darker p-4 text-lg ring-offset-background transition-colors placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring w-fit field-sizing-content max-w-full" />
        {q && <p aria-live="polite" className={ok ? "text-[rgb(0,102,0)]" : "text-[rgb(255,250,158)]"}>{ok ? "This copy was previously allowed." : "This copy has not been reviewed yet."}</p>}
        <h3 className="mt-2 font-semibold">Allowed copies</h3>
        <div className="flex flex-wrap items-start gap-2 py-2">
          {copies.map((c) => (
            <button key={String(c.id)} type="button" onClick={() => copy(String(c.id))} className="flex flex-col items-start gap-2 w-80 max-w-full p-2 border border-[#404040] rounded-xl bg-background-light hover:bg-background-semilight text-left cursor-pointer transition-colors">
              {c.type && <span className="inline-block px-2 py-1 rounded font-medium uppercase" style={{ background: "rgba(40,42,62,.85)", color: "rgb(117,154,199)" }}>{c.type}</span>}
              <b className="text-[28px] leading-7 font-semibold">ID: {c.id}</b>
              {c.notes && <small className="-mt-2 text-base text-secondary-light break-words">Notes: {c.notes}</small>}
            </button>
          ))}
        </div>
      </div>
    </Dialog>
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
          <h2 className="border-b border-secondary-light pb-2 clamp-[text-xl-2xl-clamp] font-medium">{recs.length ? "Records (" + recs.length + ")" : "No records"}</h2>
          {recs.length > 0 && (
            <>
              <SearchBar value={q} onChange={setQ} />
              <div className="relative flex min-h-0 flex-col overflow-hidden w-full h-[calc(100vh-320px)] pr-3">
                <ScrollView className="min-h-0 flex-1 px-3 w-full">
                  {shown.map((r) => (
                    <div key={r.submitted_by.name} className="flex justify-between items-center">
                      <div className="flex gap-x-1 items-center justify-start">
                        <Flag cc={r.submitted_by.country} size="lg" />
                      </div>
                      <div className="flex flex-col flex-1">
                        <UserChip name={r.submitted_by.name} className="py-0.5 px-1 ml-1 clamp-[text-xs-base-clamp] bg-transparent text-secondary-foreground" />
                        <p className="clamp-[text-xs-base-clamp] text-secondary-light leading-none mb-1 ml-2">{fmtDate(r.achieved_at)}</p>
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
                </ScrollView>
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
  usePageBackground(level.thumbnail);
  const copies = level.custom_copies || [];
  const [showCopies, setShowCopies] = useState(false);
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
        <div className="flex flex-col items-center w-full h-full bg-background-dark rounded-2xl clamp-[p-3-5-clamp]">
          <div className="flex flex-col items-start w-full">
            <h1 className="flex justify-between border-b text-secondary-foreground border-secondary-light pb-2 w-full text-4xl box-border overflow-hidden text-ellipsis font-medium mb-2">{level.name}</h1>
          </div>
          <div className="relative flex min-h-0 flex-col overflow-hidden h-[calc(100vh-220px)] w-full">
            <ScrollView className="min-h-0 flex-1 px-3 w-full">
              {level.description && (
                <div className="flex flex-col items-start w-full">
                  <p className="p-0 text-start w-full clamp-[text-sm-lg-clamp]">{level.description}</p>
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
                    <div className="flex flex-wrap">
                     <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
                      {level.tags.map((t) => (
                        <TagTip key={t} text={tagDescription(t, !!level.platformer)}>
                        <div role="button" tabIndex={0} className="group bg-background-light cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors border border-secondary-light text-secondary-foreground clamp-[text-sm-lg-clamp] lg:text-md rounded-lg px-2 py-0.5">
                          <p>{t}</p>
                        </div>
                        </TagTip>
                      ))}
                     </div>
                    </div>
                  )}
                </div>
                <div className="flex mr-4 mb-2">
                  <Stat label="LEVEL ID">
                    <div className="flex flex-col items-center">
                      <span className={VAL + " leading-none"}>{level.level_id ?? "-"}</span>
                      {!!copies.length && <button type="button" onClick={() => setShowCopies(true)} className="w-fit clamp-[text-2xs-lg-clamp] font-medium leading-tight border-b-2 text-secondary-light hover:text-secondary-foreground transition-colors cursor-pointer">+ {copies.length} custom cop{copies.length === 1 ? "y" : "ies"}</button>}
                    </div>
                  </Stat>
                  <Stat label="list points"><span className={VAL}>{level.points}</span></Stat>
                  <Stat label="edel enjoyment" info="What is EDEL?" partner="EDEL"><span className={VAL}>{level.edel_enjoyment ?? "-"}</span></Stat>
                </div>
                <div className="flex mr-4 mb-2">
                  <Stat label="song">
                    <span className={VAL}>
                      {level.song.url ? (
                        <a className="flex items-center" href={level.song.url} target="_blank" rel="noopener">
                          {level.song.newgrounds_id ?? "LINK"}<ExternalLink className="ml-1 clamp-[text-xs-sm-clamp]" />
                        </a>
                      ) : (
                        "-"
                      )}
                    </span>
                  </Stat>
                  <Stat label="NLW Tier" info="What is NLW?" partner="NLW"><span className={VAL}>{level.nlw_tier ?? "-"}</span></Stat>
                  <Stat label="gddl tier" info="What is NLW?" partner="GDDL"><span className={VAL}>{level.gddl_tier ?? "-"}</span></Stat>
                </div>
                {showCopies && <Copies copies={copies} onClose={() => setShowCopies(false)} />}
                <div className="relative flex min-h-0 flex-col overflow-hidden h-[20vh]">
                  <ScrollView className="min-h-0 flex-1 px-3 w-full">
                    <div className="grid mt-2 mr-4 grid-cols-[max-content_3fr] grid-rows-auto gap-4 text-justify">
                      {people.filter(([, n]) => n.length).map(([label, names]) => (
                        <div key={label} className="contents">
                          <span className="uppercase text-primary font-light">{label}</span>
                          <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
                            {names.map((n) => <UserChip key={n} name={n} />)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollView>
                </div>
                <PositionHistory changes={history} />
              </div>
            </ScrollView>
          </div>
        </div>
      </div>
      <Records level={level} />
    </section>
  );
}
