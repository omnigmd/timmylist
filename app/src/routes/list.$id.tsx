import { NotFound } from "../components/NotFound";
import { ScrollView } from "../components/ui/scroll";
import { VideoPlayer, getVideoIdFromURL } from "../components/VideoPlayer";
import { PartnerDialog } from "../components/PartnerDialog";
import { tagDescription } from "../lib/tags";
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { keepList, pageNo, text, useUrl } from "../lib/url";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Collapsible } from "radix-ui";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Info, MessageCircleWarning, Smartphone } from "lucide-react";
import { Box, Dialog, Tip } from "../components/SettingsDialog";
import { toast } from "../components/Toaster";
import clsx from "clsx";
import { get, orNotFound, type Change, type Level, type LevelDetails, type LevelUpdate, type Record as Rec } from "../lib/api";
import { VideoIcon } from "../components/VideoIcon";
import { Pager } from "../components/Picker";
import { TEXT_SHADOW, tierOf } from "../lib/packs";
import { useAuth } from "../lib/auth";
import { timeline } from "../lib/timeMachine";
import { usePageBackground } from "../components/Background";
import { Flag, SearchBar, UserChip, fmtDate, fmtTime } from "../components/aredl";
import { useIdl } from "../lib/idl";

export const Route = createFileRoute("/list/$id")({
  loader: async ({ params }) => {
    const [level, changes, all] = await Promise.all([
      get<LevelDetails>("/levels/" + encodeURIComponent(params.id)).catch(orNotFound),
      get<Change[]>("/changelog").catch(() => [] as Change[]),
      get<Level[]>("/levels").catch(() => [] as Level[]),
    ]);
    return { level, changes, all };
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? [{ title: (loaderData.level.position ? "#" + loaderData.level.position + " - " : "") + loaderData.level.name }] : [{ title: "Unknown Level" }],
  }),
  component: LevelPage,
  notFoundComponent: () => <NotFound text="Level not found" />,
});

// a level tag; hovering shows AREDL's description of the tag
function TagTip({ text, children }: { text?: string; children: ReactNode }) {
  // AREDL shows a fallback line for tags without a description
  return <Tip text={text || "No description has been assigned to this tag yet."} side="bottom">{children}</Tip>;
}

// AREDL: a rating with few enjoyments gets a warning icon that opens the "Unreliable Rating" window
function EdelPending() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <MessageCircleWarning className="ml-2 cursor-pointer text-warning" onClick={() => setOpen(true)} />
      {open && <PartnerDialog id="EDEL_PENDING" onClose={() => setOpen(false)} />}
    </>
  );
}

// one cell of AREDL's level stats; an info icon explains where the number comes from
function Stat({ label, children, info, partner }: { label: string; children: ReactNode; info?: string; partner?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex-1 text-center uppercase p-1 border-r border-secondary-light last:border-none">
      <span className={clsx("flex justify-center items-center text-primary clamp-[text-xs-lg-clamp] whitespace-nowrap", label !== "LEVEL ID" && "gap-1")}>
        {label}
        {info && <Tip text={info} side="top"><Info size={15} className="cursor-pointer" onClick={() => partner && setOpen(true)} /></Tip>}
      </span>
      {open && partner && <PartnerDialog id={partner} onClose={() => setOpen(false)} />}
      {children}
    </div>
  );
}
const VAL = "flex justify-center items-center text-secondary-foreground clamp-[text-xl-3xl-clamp]";

const COPY_TAG: { [k: string]: string } = { startpos: "bg-purple-transparent text-purple-light border-purple", ldm: "bg-cyan-transparent text-cyan-light border-cyan", bugfix: "bg-confirm-transparent text-confirm-light border-confirm", globedcopy: "bg-claimed-transparent text-claimed-light border-claimed" };
// AREDL's "Custom Copies" window: the approved copy IDs of a level, a "Check ID status" box, and cards that copy their ID
function Copies({ copies, onClose }: { copies: NonNullable<LevelDetails["custom_copies"]>; onClose: () => void }) {
  const [q, setQ] = useState("");
  const found = q ? copies.find((c) => String(c.id) === q) : undefined, listed = copies.filter((c) => c.published !== false);
  const copy = (id: string) => navigator.clipboard.writeText(id).then(() => toast("Copied ID " + id + " to clipboard!", "info"), () => toast("Could not copy to clipboard.", true));
  return (
    <Dialog width="w-3xl" title="Custom Copies" sub="These are custom copies for this level that have already been reviewed by our staff. Some copies are not shown here, so you can also try using the field below to check if a specific ID was previously allowed or not. If you want to use a copy that has not been reviewed yet for a submission, please contact our support on Discord to get it approved." onClose={onClose}>
      <div className="flex flex-col gap-2">
        <label htmlFor="copy_check">Check ID status</label>
        <input id="copy_check" inputMode="numeric" autoComplete="off" placeholder="Search for a specific custom copy ID..." value={q} onChange={(e) => setQ(e.target.value.replace(/\D/g, ""))}
          className="rounded-md bg-background-darker p-4 text-lg ring-offset-background transition-colors placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring w-fit field-sizing-content max-w-full" />
        {q && <p aria-live="polite" className={!found ? "text-claimed" : found.status === "Banned" ? "text-destructive" : "text-confirm"}>{!found ? "This copy has not been reviewed yet." : found.status === "Banned" ? <>This copy was previously banned. (Notes: {found.notes})</> : "This copy was previously allowed."}</p>}
        {([["Allowed copies", "mt-2", listed.filter((c) => c.status !== "Banned")], ["Banned copies", "mt-4", listed.filter((c) => c.status === "Banned")]] as const).filter(([, , l]) => l.length).map(([title, gap, l]) => (
        <Fragment key={title}>
        <h3 className={"text-lg font-semibold " + gap}>{title}</h3>
        <div className="flex flex-wrap items-center gap-4 py-2">
          {l.map((c) => (
            <div key={String(c.id)} role="button" tabIndex={0} onClick={() => copy(String(c.id))} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); copy(String(c.id)); } }} className="max-w-xs w-full rounded-xl border p-2 transition-colors bg-background-light hover:bg-background-darker cursor-pointer">
              {c.type && <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]"><div className={clsx("group rounded-sm px-2 py-1 font-medium uppercase", COPY_TAG[c.type.replace(/\W/g, "").toLowerCase()] ?? "bg-gray-500/20 text-gray-500 border-gray-500")}><p>{c.type.replace(/([a-z])([A-Z])/g, "$1 $2")}</p></div></div>}
              <h4 className="font-semibold text-2xl">ID: {c.id}</h4>
              <p className="text-secondary-light break-words">Notes: {c.notes || "No description provided."}</p>
            </div>
          ))}
        </div>
        </Fragment>))}
      </div>
    </Dialog>
  );
}

// AREDL's Position History. Replaying the changelog (as the time machine does) gives this level's
// position before and after every list change, so it lists its own moves and the moves other levels caused.
type HRow = { pos: number | null; delta: number; own: "placed" | "up" | "down" | "removed" | null; other?: { id: number | null; name: string | null }; verb: string; date: string | null; iso: string; n: number };
function historyRows(level: Level, all: Level[], changes: Change[]): HRow[] {
  const { steps } = timeline(all, changes, !!level.platformer), me = level.name.trim().toLowerCase();
  const iso = (t: number) => new Date(t + 12 * 3600000).toISOString();
  const rows: HRow[] = [];
  for (const { c, key, t, before: was, after: now } of steps) {
    const before = was.indexOf(me) + 1 || null, after = now.indexOf(me) + 1 || null, base = { date: c.date, iso: iso(t), n: 1 };
    if (key === me) {
      if (c.kind === "placed") rows.push({ ...base, pos: c.to, delta: 0, own: "placed", verb: "Placed at #" + c.to });
      else if (c.kind === "removed") rows.push({ ...base, pos: null, delta: 0, own: "removed", verb: "Removed from the list" });
      else if (c.kind === "legacy") rows.push({ ...base, pos: null, delta: 0, own: "down", verb: "Moved to legacy list" });
      else if (c.kind === "unlegacy") rows.push({ ...base, pos: c.to, delta: 0, own: "up", verb: "Moved up to #" + c.to });
      else if (before && after && before !== after) rows.push({ ...base, pos: after, delta: before - after, own: after < before ? "up" : "down", verb: (after < before ? "Moved up to #" : "Moved down to #") + after });
    } else if (after && before && after !== before) {
      const verb = c.kind === "placed" ? "placed above" : c.kind === "removed" || c.kind === "legacy" ? "removed from the list" : after > before ? "moved above" : "moved below";
      rows.push({ ...base, pos: after, delta: before - after, own: null, other: c.level, verb });
    }
  }
  return rows.reverse();
}
const H_TD = "p-4 align-middle has-[[role=checkbox]]:pr-0 px-0.5 py-2 lg:px-2";
const H_TH = "h-12 text-left align-middle font-medium text-muted-foreground has-[[role=checkbox]]:pr-0 clamp-[text-xs-sm-clamp] px-0.5 lg:p-2 bg-transparent hover:!bg-transparent";
const H_CELL = "relative z-1 pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_select]:pointer-events-auto [&_textarea]:pointer-events-auto [&_div[role=button]]:pointer-events-auto";
const H_ROW = { placed: "bg-transparent hover:!bg-transparent", removed: "bg-destructive-transparent hover:!bg-destructive-transparent", up: "bg-confirm-transparent hover:!bg-confirm-transparent", down: "bg-destructive-transparent hover:!bg-destructive-transparent", other: "bg-background-light hover:!bg-background-light" };

function PositionHistory({ level, all, changes }: { level: Level; all: Level[]; changes: Change[] }) {
  const [group, setGroup] = useState(false), [hide, setHide] = useState(false);
  const rows = useMemo(() => {
    let r = historyRows(level, all, changes);
    if (hide) r = r.filter((x) => !(x.own === null && x.verb === "placed above"));
    if (group) {
      // AREDL: back-to-back rows caused the same way by other levels become one ("3 levels were moved above")
      const out: HRow[] = [];
      for (const x of r) {
        const last = out[out.length - 1];
        if (last && last.own === null && x.own === null && last.verb === x.verb) { last.n += 1; last.delta += x.delta; }
        else out.push({ ...x });
      }
      r = out;
    }
    return r;
  }, [level, all, changes, group, hide]);
  const [histOpen, setHistOpen] = useState(false);
  return (
    <Collapsible.Root className="mt-6 mr-4 text-left" open={histOpen} onOpenChange={setHistOpen}>
      <Collapsible.Trigger className="flex w-fit items-center cursor-pointer! rounded-sm m-1 text-sm font-medium transition-all">
        <h2 className="transition-colors text-3xl font-medium px-0.5 hover:text-secondary-light">Position History</h2>
        <ChevronDown className={clsx("w-6 h-6 transition-transform text-primary", histOpen && "rotate-180")} />
      </Collapsible.Trigger>
      <Collapsible.Content className="overflow-hidden">
        <div className="p-2">
          <div className="flex items-center flex-wrap gap-4 my-2 lg:mx-2">
            <div className="flex items-center gap-2"><Box id="groupActions" on={group} onClick={() => setGroup((v) => !v)} /><label htmlFor="groupActions" className="text-secondary-light">Group similar entries</label></div>
            <div className="flex items-center gap-2"><Box id="hideOtherPlaced" on={hide} onClick={() => setHide((v) => !v)} /><label htmlFor="hideOtherPlaced" className="text-secondary-light">Hide other levels placements</label></div>
          </div>
          <div className="relative w-full">
            <div>
              <div className="rounded-lg border overflow-hidden">
                <div className="relative w-full overflow-auto">
                  <table className="w-full caption-bottom text-sm">
                    <thead className="[&_tr]:border-b">
                      <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                        {["Position", "Change", "Cause", "Date"].map((h) => <th key={h} className={H_TH}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((x, i) => (
                        <tr key={i} data-state="false" className={clsx("border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted group", H_ROW[x.own ?? "other"])}>
                          <td className={H_TD}><div className={H_CELL}><p className="text-center">{x.pos ? "#" + x.pos : "-"}</p></div></td>
                          <td className={H_TD}>{x.delta !== 0 && <div className={H_CELL}>{x.delta > 0 ? <ArrowUp className="inline text-confirm clamp-[text-xs-sm-clamp]" /> : <ArrowDown className="inline text-destructive clamp-[text-xs-sm-clamp]" />} {Math.abs(x.delta)}</div>}</td>
                          <td className={H_TD}>
                            <div className={H_CELL}>
                              <div className="clamp-[text-xs-sm-clamp]">
                                {x.own ? x.verb : x.n > 1 ? x.n + " levels were " + x.verb : (
                                  <>
                                    <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
                                      {x.other?.id != null ? (
                                        <Link to="/list/$id" params={{ id: String(x.other.id) }}><div className="group rounded-sm cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors p-1 text-secondary-foreground bg-transparent font-semibold clamp-[text-xs-sm-clamp]"><p>{x.other.name}</p></div></Link>
                                      ) : <div className="p-1 font-semibold"><p>{x.other?.name}</p></div>}
                                    </div> was {x.verb}
                                  </>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className={H_TD}><div className={H_CELL}>{x.iso ? <a href={"/list/" + level.id + "?time_machine=" + encodeURIComponent(x.iso)}>{x.date} </a> : x.date}</div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

// AREDL's records column: 50 a page, oldest first, with the level's updates (buffs, nerfs, fixes) placed between them by date
const PER = 50;
type Item = { rec: Rec } | { upd: LevelUpdate };
const at = (s: string | null | undefined) => { const t = Date.parse(s || ""); return Number.isNaN(t) ? 0 : t; };
function Records({ level }: { level: LevelDetails }) {
  const A = useAuth();
  const [{ search: q, page }, setRec] = useUrl("records", { search: "", page: 1 }, (v) => { const o = v as { search?: unknown; page?: unknown } | undefined; return o && typeof o === "object" ? { search: text()(o.search) ?? "", page: pageNo(o.page) ?? 1 } : undefined; }, true);
  const setPage = (n: number) => setRec((o) => ({ ...o, page: n }));
  const [upds, setUpds] = useState<LevelUpdate[]>([]);
  useEffect(() => { setUpds([]); A.call<{ updates?: LevelUpdate[] }>("lvlInfo", { lv: String(level.id) }).then((r) => setUpds(r.updates || []), () => {}); }, [level.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const recs = useMemo(() => level.records.filter((r) => !r.is_verification), [level]);
  const shown = recs.filter((r) => !q.trim() || r.submitted_by.name.toLowerCase().includes(q.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(shown.length / PER)), rows = shown.slice((page - 1) * PER, page * PER);
  const items: Item[] = [];
  if (rows.length) {
    if (level.platformer) { if (page === 1) [...upds].sort((a, b) => at(b.d) - at(a.d)).forEach((upd) => items.push({ upd })); rows.forEach((rec) => items.push({ rec })); }
    else {
      const u = [...upds].sort((a, b) => at(a.d) - at(b.d)); let n = 0;
      rows.forEach((rec, i) => { while (n < u.length && at(u[n].d) <= at(rec.achieved_at)) { if (page === 1 || i > 0) items.push({ upd: u[n] }); n++; } items.push({ rec }); });
      if (page === pages) while (n < u.length) items.push({ upd: u[n++] });
    }
  }
  const Sep = ({ c }: { c?: string }) => <div role="none" className={clsx("shrink-0 bg-border h-0.5 w-full", c)} />;
  return (
    <div className="shrink-0 snap-center w-screen lg:shrink lg:basis-1/4 lg:min-w-0 lg:w-max lg:snap-none lg:flex-col lg:flex-1">
      <div className="w-full h-full bg-background-dark rounded-xl items-center flex flex-col">
        <div className="flex flex-col w-11/12 mt-7 gap-2">
          <h2 className="border-b border-secondary-light pb-2 clamp-[text-xl-2xl-clamp] font-medium">{shown.length ? "Records (" + shown.length + ")" : "No records"}</h2>
          {recs.length > 0 && (
            <>
              <SearchBar value={q} key={level.id} onChange={(v) => setRec({ search: v, page: 1 })} />
              <div className="relative flex min-h-0 flex-col overflow-hidden w-full h-[calc(100vh-320px)] pr-3">
                <ScrollView className="min-h-0 flex-1 px-3 w-full">
                  {items.map((x) => "upd" in x ? (
                    <div key={"u" + x.upd.id} className="py-2">
                      <div className="flex items-center gap-3"><Sep c="flex-1" /><span className="text-xs font-semibold uppercase text-secondary-light">{at(x.upd.d) ? new Date(at(x.upd.d)).toLocaleDateString(undefined, /^\d{4}-\d\d-\d\d$/.test(x.upd.d) ? { timeZone: "UTC" } : undefined) : x.upd.d}</span><Sep c="flex-1" /></div>
                      <div className="py-2 text-center">
                        <p className="font-semibold uppercase text-secondary-foreground">{x.upd.t} Update</p>
                        <p className="mt-1 text-secondary-light italic">{x.upd.x}</p>
                      </div>
                      <Sep />
                    </div>
                  ) : (
                    <div key={x.rec.submitted_by.name} className="flex justify-between items-center">
                      <div className="flex gap-x-1 items-center justify-start">
                        <Flag cc={x.rec.submitted_by.country} size="lg" />
                      </div>
                      <div className="flex flex-col flex-1">
                        <UserChip name={x.rec.submitted_by.name} className="py-0.5 px-1 ml-1 clamp-[text-xs-base-clamp] bg-transparent text-secondary-foreground" />
                        <p className="clamp-[text-xs-base-clamp] text-secondary-light leading-none mb-1 ml-2">{x.rec.completion_time ? fmtTime(x.rec.completion_time) : fmtDate(x.rec.achieved_at)}</p>
                      </div>
                      <div className="flex justify-end gap-2 items-center">
                        {x.rec.mobile && <Tip text="Mobile"><Smartphone aria-label="Mobile" /></Tip>}
                        {x.rec.video_url && (
                          <a href={x.rec.video_url} target="_blank" rel="noopener" aria-label={"Watch " + x.rec.submitted_by.name + "'s completion"}>
                            <VideoIcon url={x.rec.video_url} className="w-13 h-11 hover:scale-105 transition-transform" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                  <Pager page={page} pages={pages} setPage={setPage} />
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
  const { level, changes, all } = Route.useLoaderData();
  usePageBackground(level.thumbnail);
  const copies = level.custom_copies || [], listed = copies.filter((c) => c.published !== false), allowed = listed.filter((c) => c.status !== "Banned").length;
  const idl = useIdl(!!level.legacy && !level.platformer).find((l) => l.name === level.name), idlPos = idl ? (level.legacy ? idl.position : idl.formerRank) ?? -1 : -1;
  // AREDL: a level without an NLW tier shows its estimated placement while it is pending, and no box at all once it is placed
  const estimate = !level.nlw_tier && level.nlw_tier_estimate ? level.nlw_tier_estimate : null;
  const [showCopies, setShowCopies] = useState(false);
  // AREDL: clicking a tag filters the level list by it and says so
  const go = Route.useNavigate();
  const tagFilter = (t: string) => {
    go({ search: (old: Record<string, unknown>) => ({ ...old, filters: { tags: { [t]: true } } }) } as never);
    toast("Applied tag filter: " + t, "info");
  };
  const vid = level.verification?.youtube_id || level.records.find((r) => r.youtube_id)?.youtube_id || null;
  // AREDL plays the verification link itself (YouTube, Twitch or Medal) when there is one
  const vurl = (() => { const u = level.verification?.video_url || null; return u && getVideoIdFromURL(u).provider !== "Unknown" && getVideoIdFromURL(u).provider !== "Bilibili" ? u : null; })();
  // AREDL: with no creators listed, the publisher's label says "Publisher & Creator" and the box is shorter
  const solo = !level.creators.length;
  const people: [string, ReactNode, string[]][] = [
    ["p", solo ? "Publisher & Creator" : "Publisher", level.publisher ? [level.publisher] : []],
    ["v", "Verifier", level.verifier ? [level.verifier] : []],
    ["c", level.creators.length === 1 ? "Creator" : "Creators", level.creators],
  ];
  return (
    <>
      <div className="flex shrink-0 snap-start w-screen lg:shrink lg:basis-2/4 lg:min-w-0 lg:w-max lg:snap-none lg:flex-col lg:flex-2">
        <div className="flex flex-col items-center w-full h-full bg-background-dark rounded-2xl clamp-[p-3-5-clamp]">
          <div className="flex flex-col items-start w-full">
            <h1 className="flex justify-between border-b text-secondary-foreground border-secondary-light pb-2 w-full text-4xl box-border overflow-hidden text-ellipsis font-medium mb-2">{level.name}</h1>
          </div>
          <div className="relative flex min-h-0 flex-col overflow-hidden h-[calc(100vh-220px)] w-full">
            <ScrollView className="min-h-0 flex-1 px-3 w-full">
              <div className="flex flex-col items-start w-full">
                <p className="p-0 text-start w-full clamp-[text-sm-lg-clamp]">{level.description?.trim() || "No description was provided for this level yet."}</p>
              </div>
              <div className="w-full lg:w-11/12">
                <div className="flex flex-col mr-4 mb-2">
                  {level.packs.length > 0 && (
                    <div className="flex flex-wrap">
                      <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
                        {level.packs.map((p) => (
                          <Link key={p.name} to="/packs/$id" params={{ id: p.name }} search={keepList}>
                            <div className="group rounded-sm px-2 py-1 text-secondary-foreground hover:opacity-90 cursor-pointer transition-colors" style={{ background: tierOf(p.tier).bg, textShadow: TEXT_SHADOW }}><p>{p.name}</p></div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {vurl ? (
                    <div className="my-3"><VideoPlayer videoUrl={vurl} title={level.name + " verification"} /></div>
                  ) : vid ? (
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
                        <div role="button" tabIndex={0} onClick={() => tagFilter(t)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tagFilter(t); } }} className="group bg-background-light cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors border border-secondary-light text-secondary-foreground clamp-[text-sm-lg-clamp] lg:text-md rounded-lg px-2 py-0.5">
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
                      <span className={clsx(VAL, listed.length > 0 && "leading-none")}>{level.level_id ?? "-"}</span>
                      {!!listed.length && <button type="button" onClick={() => setShowCopies(true)} className="w-fit clamp-[text-2xs-lg-clamp] font-medium leading-tight border-b-2 text-secondary-light hover:text-secondary-foreground transition-colors cursor-pointer">{allowed ? "+ " + allowed + " custom cop" + (allowed > 1 ? "ies" : "y") : "Show banned copies"}</button>}
                    </div>
                  </Stat>
                  {/* AREDL: a legacy level has no list points, its place on the Insane Demon List stands there instead */}
                  {level.legacy && !level.platformer ? <Stat label="idl rank" info="What is IDL?" partner="IDL"><span className={VAL}>{idlPos !== -1 && idl ? <a className="flex items-center" href={"https://insanedemonlist.com/level/" + idl.id} target="_blank" rel="noopener">#{idlPos}<ExternalLink className="ml-1 clamp-[text-xs-sm-clamp]" /></a> : "-"}</span></Stat> : <Stat label="list points"><span className={VAL}>{level.pending ? "Pending" : level.points}</span></Stat>}
                  <Stat label="edel enjoyment" info="What is EDEL?" partner="EDEL"><span className={VAL}>{level.edel_enjoyment ? String(Math.round(level.edel_enjoyment * 100) / 100) : "-"}{level.is_edel_pending && <EdelPending />}</span></Stat>
                </div>
                <div className="flex mr-4 mb-2">
                  {(() => {
                    // AREDL's LevelInfo: a level tagged NONG labels its song box "nong download" (with the SFH info);
                    // a Newgrounds song still shows its ID, and with no song the box links to Song File Hub. One of the game's own songs is "DEFAULT"
                    const nong = (level.tags ?? []).includes("NONG");
                    const ng = level.song.newgrounds_id;
                    const href = ng ? "https://www.newgrounds.com/audio/listen/" + ng : level.song.url ? level.song.url : nong ? "https://songfilehub.com/songs?name=" + level.name : undefined;
                    const data = ng ? String(ng) : level.song.url ? "LINK" : nong ? "SFH" : level.song.name ? "DEFAULT" : "-";
                    const body = <span className={VAL}>{href ? <a className="flex items-center" href={href} target="_blank" rel="noopener">{data}<ExternalLink className="ml-1 clamp-[text-xs-sm-clamp]" /></a> : data}</span>;
                    return nong ? <Stat label="nong download" info="What is SFH?" partner="SFH">{body}</Stat> : <Stat label="song">{body}</Stat>;
                  })()}
                  {!estimate ? <Stat label="NLW Tier" info="What is NLW?" partner="NLW"><span className={VAL}>{level.nlw_tier || "-"}</span></Stat>
                    : level.pending && <Stat label="Estimated Placement" info="This is an estimate of where this level will place, usually in the form of an NLW Tier."><span className={VAL}>{estimate}</span></Stat>}
                  {!level.platformer && <Stat label="gddl tier" info="What is GDDL?" partner="GDDL"><span className={VAL}>{level.gddl_tier ? <a className="flex items-center" href={"https://gdladder.com/level/" + level.level_id} target="_blank" rel="noopener">{Math.round(level.gddl_tier)}<ExternalLink className="ml-1 clamp-[text-xs-sm-clamp]" /></a> : "-"}</span></Stat>}
                </div>
                {showCopies && <Copies copies={copies} onClose={() => setShowCopies(false)} />}
                <div className={"relative flex min-h-0 flex-col overflow-hidden " + (solo ? "h-[10vh]" : "h-[20vh]")}>
                  <ScrollView className="min-h-0 flex-1 px-3 w-full">
                    <div className="grid mt-2 mr-4 grid-cols-[max-content_3fr] grid-rows-auto gap-4 text-justify">
                      {people.filter(([, , n]) => n.length).map(([key, label, names]) => (
                        <div key={key} className="contents">
                          <span className="uppercase text-primary font-light">{label}</span>
                          <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
                            {names.map((n) => <UserChip key={n} name={n} />)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollView>
                </div>
                <PositionHistory level={level} all={all} changes={changes} />
              </div>
            </ScrollView>
          </div>
        </div>
      </div>
      <Records level={level} />
    </>
  );
}
