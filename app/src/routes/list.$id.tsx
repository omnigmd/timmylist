import { DataTable } from "../components/ui/table";
import { Separator } from "../components/ui/separator";
import { NotFound } from "../components/NotFound";
import { ScrollArea } from "../components/ui/scroll";
import { VideoPlayer } from "../components/VideoPlayer";
import { PartnerDialog } from "../components/PartnerDialog";
import { tagDescription, useTags } from "../lib/tags";
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { keepList, pageNo, text, useUrl } from "../lib/url";
import { Link, createFileRoute, useParams } from "@tanstack/react-router";
import { Collapsible } from "radix-ui";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Info, MessageCircleWarning, Smartphone } from "lucide-react";
import { Box, Dialog, Tip } from "../components/SettingsDialog";
import { toast } from "../components/Toaster";
import { cn } from "../lib/cn";
import { get, orNotFound, type Change, type Level, type LevelDetails, type LevelUpdate, type Record as Rec } from "../lib/api";
import { VideoIcon } from "../components/VideoIcon";
import { Pager } from "../components/Picker";
import { TEXT_SHADOW } from "../lib/packs";
import { usePageScope } from "../lib/staffMode";
import { LevelIdTool, LevelTables, LevelTools, RemovedLevel } from "../lib/onPage";
import { Button } from "../components/ui/button";
import { useAuth } from "../lib/auth";
import { PLATFORMER_SINCE, timeline } from "../lib/timeMachine";
import { usePageBackground } from "../components/Background";
import { Flag, LevelChip, SearchBar, UserChip, UserChips, fmtDate, fmtTime } from "../components/aredl";
import { useAppForm } from "../components/useAppForm";
import { useIdl } from "../lib/idl";
import { meta } from "../lib/meta";

export const Route = createFileRoute("/list/$id")({
  loader: async ({ params }) => {
    const [level, changes, all] = await Promise.all([
      get<LevelDetails>("/levels/" + encodeURIComponent(params.id)).catch(orNotFound),
      get<Change[]>("/changelog").catch(() => [] as Change[]),
      get<Level[]>("/levels").catch(() => [] as Level[]),
    ]);
    return { level, changes, all };
  },
  head: ({ loaderData }) => {
    const l = loaderData?.level, title = l?.name ? (l.position ? "#" + l.position + " - " : "") + l.name : "Unknown Level";
    return { meta: meta({ title, description: l?.description?.trim() || "No description was provided for this level yet.", image: l?.thumbnail ?? undefined, imageAlt: "Thumbnail for " + title }) };
  },
  component: LevelPage,
  notFoundComponent: Missing,
});

/** a level that was taken off the list still has its page for the staff */
function Missing() {
  const { id = "" } = useParams({ strict: false }) as { id?: string }, may = usePageScope();
  return /^r-?\d+$/.test(id) && may("level_modify") ? <RemovedLevel key={id} id={id} /> : <NotFound text="Level not found" />;
}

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
      <span className={cn("flex justify-center items-center text-primary clamp-[text-xs-lg-clamp] whitespace-nowrap", label !== "LEVEL ID" && "gap-1")}>
        {label}{label !== "LEVEL ID" && " "}
        {info && <Tip text={info} side="top"><Info size={15} className="cursor-pointer" onClick={() => partner && setOpen(true)} /></Tip>}
      </span>
      {open && partner && <PartnerDialog id={partner} onClose={() => setOpen(false)} />}
      {children}
    </div>
  );
}
const VAL = "flex justify-center items-center text-secondary-foreground clamp-[text-xl-3xl-clamp]";

const COPY_TAG: { [k: string]: string } = { startpos: "bg-purple-transparent text-purple-light border-purple", ldm: "bg-cyan-transparent text-cyan-light border-cyan", bugfix: "bg-confirm-transparent text-confirm-light border-confirm", globedcopy: "bg-claimed-transparent text-claimed-light border-claimed" };
// AREDL's "Custom Copies" window: the reviewed copy IDs of a level (clicking an allowed one copies it) and a box to look one up
function Copies({ copies, onClose }: { copies: NonNullable<LevelDetails["custom_copies"]>; onClose: () => void }) {
  const form = useAppForm({ defaultValues: { copy_check: null as number | null } }), listed = copies.filter((c) => c.published !== false).sort((a, b) => Number(a.id) - Number(b.id));
  const banned = (c: (typeof copies)[number]) => c.status === "Banned";
  const copy = (c: string) => navigator.clipboard.writeText(c).then(() => toast("Copied ID " + c + " to clipboard!", "info"), () => toast("Could not copy to clipboard.", true));
  const group = (title: string, gap: string, list: typeof copies) => list.length > 0 && (
    <>
      <h3 className={"text-lg font-semibold " + gap}>{title}</h3>
      <div className="flex flex-wrap items-center gap-4 py-2">
        {list.map((c) => (
          <button key={String(c.id)} type="button" onClick={() => { if (!banned(c)) copy(String(c.id)); }} className={cn("max-w-xs w-full rounded-xl border p-2 transition-colors bg-background-light", !banned(c) && "hover:bg-background-darker cursor-pointer")}>
            <div className="flex justify-between items-center mb-2 gap-2">
              <div className="flex items-center gap-2">
                {(c.type || "Unknown").split(/\s*[,/]\s*/).filter(Boolean).map((t) => (
                  <div key={t} className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]"><div className={cn("group rounded-sm px-2 py-1 font-medium uppercase", COPY_TAG[t.replace(/\W/g, "").toLowerCase()] ?? "bg-gray-500/20 text-gray-500 border-gray-500")}><p>{t.replace(/([a-z])([A-Z])/g, "$1 $2")}</p></div></div>
                ))}
              </div>
            </div>
            <div className="flex justify-between items-center">
              <h4 className="font-semibold text-2xl">ID: {c.id}</h4>
              {banned(c) && <span className="text-sm font-medium uppercase text-destructive">Banned</span>}
            </div>
            <p className="text-left text-secondary-light">Notes:{" "}{c.notes || "No description provided."}</p>
          </button>
        ))}
      </div>
    </>
  );
  return (
    <Dialog className="w-3xl" title="Custom Copies" sub="These are custom copies for this level that have already been reviewed by our staff. Some copies are not shown here, so you can also try using the field below to check if a specific ID was previously allowed or not. If you want to use a copy that has not been reviewed yet for a submission, please contact our support on Discord to get it approved." onClose={onClose}>
      <form.AppField name="copy_check">{(field) => <field.NumberField placeholder="Search for a specific custom copy ID..." label="Check ID status" classname="w-fit bg-background-darker hover:bg-background-dark" />}</form.AppField>
      <form.Subscribe selector={(s) => s.values.copy_check}>
        {(id) => {
          const found = id ? copies.find((c) => Number(c.id) === id) : undefined;
          return !id ? null : !found ? <p className="text-claimed">This copy has not been reviewed yet.</p> : banned(found) ? <p className="text-destructive">This copy was previously banned. (Notes: {found.notes})</p> : <p className="text-confirm">This copy was previously allowed.</p>;
        }}
      </form.Subscribe>
      {group("Allowed copies", "mt-2", listed.filter((c) => !banned(c)))}
      {group("Banned copies", "mt-4", listed.filter(banned))}
    </Dialog>
  );
}

// AREDL's Position History. Replaying the changelog (as the time machine does) gives this level's
// position before and after every list change, so it lists its own moves and the moves other levels caused.
type HEvent = "Placed" | "Pending" | "Removed" | "MovedUp" | "MovedDown" | "OtherPlaced" | "OtherRemoved" | "OtherMovedUp" | "OtherMovedDown";
type HRow = { event: HEvent; pos: number | null; delta: number; cause?: { id: number | null; name: string | null }; iso: string; first: boolean; n: number };
function historyRows(level: Level, all: Level[], changes: Change[]): HRow[] {
  const { steps } = timeline(all, changes, !!level.platformer), me = level.name.trim().toLowerCase();
  const start = level.platformer ? PLATFORMER_SINCE.getTime() : steps[0]?.t ?? 0; // the day this list was made
  const rows: HRow[] = [];
  for (const { c, key, t, before: was, after: now } of steps) {
    const before = was.indexOf(me) + 1 || null, after = now.indexOf(me) + 1 || null, base = { iso: new Date(t + 12 * 3600000).toISOString(), first: t <= start, n: 1 };
    if (key === me) {
      if (c.kind === "placed") rows.push({ ...base, event: "Placed", pos: c.to, delta: 0 });
      else if (c.kind === "pending") rows.push({ ...base, event: "Pending", pos: null, delta: 0 });
      else if (c.kind === "removed") rows.push({ ...base, event: "Removed", pos: null, delta: 0 });
      // the legacy list starts right under the main list
      else if (c.kind === "legacy") rows.push({ ...base, event: "MovedDown", pos: null, delta: (before ?? c.from ?? 0) - (now.length + 1) });
      else if (c.kind === "unlegacy") rows.push({ ...base, event: "MovedUp", pos: c.to, delta: was.length + 1 - (c.to ?? 0) });
      else if (before && after && before !== after) rows.push({ ...base, event: after < before ? "MovedUp" : "MovedDown", pos: after, delta: before - after });
    } else if (after && before && after !== before) {
      const event = c.kind === "placed" ? "OtherPlaced" : c.kind === "removed" || c.kind === "legacy" ? "OtherRemoved" : after > before ? "OtherMovedUp" : "OtherMovedDown";
      rows.push({ ...base, event, pos: after, delta: before - after, cause: c.level });
    }
  }
  // the day the list was made only counts for the level's own placement
  return rows.filter((r) => r.event === "Placed" || !r.first).reverse();
}
/** AREDL's "Group similar entries": rows of the same kind that follow each other become one */
function grouped(rows: HRow[]) {
  const out: HRow[] = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.event === r.event) { last.n += 1; last.delta += r.delta; last.cause = undefined; } else out.push({ ...r });
  }
  return out;
}
const OTHER: Partial<Record<HEvent, string>> = { OtherPlaced: "placed above", OtherMovedUp: "moved above", OtherMovedDown: "moved below", OtherRemoved: "removed from the list" };
const historyColor = (e: HEvent) => (e === "MovedUp" ? "bg-confirm-transparent hover:!bg-confirm-transparent" : e === "MovedDown" || e === "Removed" ? "bg-destructive-transparent hover:!bg-destructive-transparent" : OTHER[e] ? "bg-background-light hover:!bg-background-light" : "bg-transparent hover:!bg-transparent");

function PositionHistory({ level, all, changes }: { level: Level; all: Level[]; changes: Change[] }) {
  const [group, setGroup] = useState(false), [hide, setHide] = useState(false), [histOpen, setHistOpen] = useState(false);
  const rows = useMemo(() => {
    const r = historyRows(level, all, changes).filter((x) => !hide || x.event !== "OtherPlaced");
    return group ? grouped(r) : r;
  }, [level, all, changes, group, hide]);
  const cause = (x: HRow): ReactNode => {
    const other = OTHER[x.event], l = all.find((y) => y.id === x.cause?.id);
    if (other) return x.n > 1 ? <>{" "}{x.n}{" levels were " + other}</> : <><LevelChip id={l ? x.cause!.id : null} name={x.cause?.name} level={l} className="p-1 text-secondary-foreground bg-transparent font-semibold clamp-[text-xs-sm-clamp]" />{" was " + other}</>;
    switch (x.event) {
      case "Placed": return !x.first ? <>Placed at #{x.pos}</> : level.platformer ? <>Platformer was added to the Timmylist ({<>Placed at #{x.pos}</>})</> : <>The Timmylist was created ({<>Placed at #{x.pos}</>})</>;
      case "Pending": return "Added as pending";
      case "Removed": return "Removed from the list";
      case "MovedUp": return <>Moved up to #{x.pos}</>;
      default: return x.pos ? "Moved down to #" + x.pos : "Moved to legacy list";
    }
  };
  return (
    <Collapsible.Root className="mt-6 mr-4 text-left" open={histOpen} onOpenChange={setHistOpen}>
      <Collapsible.Trigger className="flex w-fit items-center cursor-pointer! rounded-sm m-1 text-sm font-medium transition-all">
        <h2 className="transition-colors text-3xl font-medium px-0.5 hover:text-secondary-light">Position History</h2>
        <ChevronDown className={cn("w-6 h-6 transition-transform text-primary", histOpen && "rotate-180")} />
      </Collapsible.Trigger>
      <Collapsible.Content className="overflow-hidden">
        <div className="p-2">
          <div className="flex items-center flex-wrap gap-4 my-2 lg:mx-2">
            <div className="flex items-center gap-2"><Box id="groupActions" on={group} onClick={() => setGroup((v) => !v)} /><label htmlFor="groupActions" className="text-secondary-light">Group similar entries</label></div>
            <div className="flex items-center gap-2"><Box id="hideOtherPlaced" on={hide} onClick={() => setHide((v) => !v)} /><label htmlFor="hideOtherPlaced" className="text-secondary-light">Hide other levels placements</label></div>
          </div>
          <div className="relative w-full">
            <DataTable rows={rows} id={(x) => rows.indexOf(x)} className={{ head: "clamp-[text-xs-sm-clamp] px-0.5 lg:p-2 bg-transparent hover:!bg-transparent", cell: "px-0.5 py-2 lg:px-2" }} rowClass={(x) => historyColor(x.event)}
              columns={[
                { head: "Position", cell: (x) => <p className="text-center">{x.pos ? "#" + x.pos : "-"}</p> },
                { head: "Change", cell: (x) => (x.event === "Placed" || x.event === "Pending" || x.event === "Removed" ? "" : <>{x.delta > 0 ? <ArrowUp className="inline text-confirm clamp-[text-xs-sm-clamp]" /> : <ArrowDown className="inline text-destructive clamp-[text-xs-sm-clamp]" />} {Math.abs(x.delta)}</>) },
                { head: "Cause", cell: (x) => <div className="clamp-[text-xs-sm-clamp]">{cause(x)}</div> },
                { head: "Date", cell: (x) => <Link to="/list/$id" params={{ id: String(level.id) }} search={((o: Record<string, unknown>) => ({ ...o, time_machine: x.iso })) as never}>{fmtDate(x.iso)} </Link> },
              ]} />
          </div>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

// AREDL's records column: 50 a page, oldest first, with the level's updates (buffs, nerfs, fixes) placed between them by date
const PER = 50;
type Item = { rec: Rec } | { upd: LevelUpdate };
const UPDATE: Record<string, string> = { buff: "Buff", nerf: "Nerf", balance: "Balance", bugfix: "BugFix", other: "Other" };
const at = (s: string | null | undefined) => { const t = Date.parse(s || ""); return Number.isNaN(t) ? 0 : t; };
function Records({ level }: { level: LevelDetails }) {
  const A = useAuth();
  const [{ search: q, page }, setRec] = useUrl("records", { search: "", page: 1 }, (v) => { const o = v as { search?: unknown; page?: unknown } | undefined; return o && typeof o === "object" ? { search: text()(o.search) ?? "", page: pageNo(o.page) ?? 1 } : undefined; }, true);
  const setPage = (n: number) => setRec((o) => ({ ...o, page: n }));
  const [upds, setUpds] = useState<LevelUpdate[]>([]);
  useEffect(() => { setUpds([]); A.call<{ updates?: LevelUpdate[] }>("lvlInfo", { lv: String(level.id) }).then((r) => setUpds(r.updates || []), () => {}); }, [level.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const may = usePageScope(), staffSearch = { ...(level.platformer ? { list: "platformer" } : {}), level: Number(level.id) } as never;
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
  return (
    <div className="shrink-0 snap-center w-screen lg:shrink lg:basis-1/4 lg:min-w-0 lg:w-max lg:snap-none lg:flex-col lg:flex-1">
      <div className="w-full h-full bg-background-dark rounded-xl items-center flex flex-col">
        <div className="flex flex-col w-11/12 mt-7 gap-2">
          <h2 className="border-b border-secondary-light pb-2 clamp-[text-xl-2xl-clamp] font-medium">{shown.length ? "Records (" + shown.length + ")" : "No records"}</h2>
          {may("submission_edit_non_self_claimed") && (
            <div className="flex gap-2 w-full justify-center">
              {may("submission_review") && <Link to="/staff/submissions" search={staffSearch}><Button className="w-full gap-2" variant="secondary">Submissions <ExternalLink /></Button></Link>}
              {may("record_modify") && <Link to="/staff/records" search={staffSearch}><Button className="w-full gap-2" variant="secondary">Records <ExternalLink /></Button></Link>}
            </div>
          )}
          {recs.length > 0 && (
            <>
              <SearchBar value={q} key={level.id} onChange={(v) => setRec({ search: v, page: 1 })} />
              <ScrollArea className="w-full h-[calc(100vh-320px)] pr-3">
                  {items.map((x) => "upd" in x ? (
                    <div key={"u" + x.upd.id} className="py-2">
                      <div className="flex items-center gap-3"><Separator className="flex-1" /><span className="text-xs font-semibold uppercase text-secondary-light">{at(x.upd.d) ? new Date(at(x.upd.d)).toLocaleDateString(undefined, /^\d{4}-\d\d-\d\d$/.test(x.upd.d) ? { timeZone: "UTC" } : undefined) : x.upd.d}</span><Separator className="flex-1" /></div>
                      <div className="py-2 text-center">
                        <p className="font-semibold uppercase text-secondary-foreground">{UPDATE[x.upd.t] ?? x.upd.t} Update</p>
                        <p className="mt-1 text-secondary-light italic">{x.upd.x}</p>
                      </div>
                      <Separator />
                    </div>
                  ) : (
                    <div key={x.rec.submitted_by.name} className="flex justify-between items-center">
                      <div className="flex gap-x-1 items-center justify-start">
                        <Flag cc={x.rec.submitted_by.country} size="lg" />
                      </div>
                      <div className="flex flex-col flex-1">
                        <UserChip name={x.rec.submitted_by.name} className="py-0.5 px-1 ml-1 clamp-[text-xs-base-clamp] bg-transparent text-secondary-foreground" />
                        <p className="clamp-[text-xs-base-clamp] text-secondary-light leading-none mb-1 ml-2">{x.rec.completion_time && x.rec.completion_time_verified !== false ? fmtTime(x.rec.completion_time) : fmtDate(x.rec.achieved_at)}</p>
                      </div>
                      <div className="flex justify-end gap-2 items-center">
                        {x.rec.mobile && <Tip text="Mobile"><Smartphone aria-label="Mobile" /></Tip>}
                        {x.rec.video_url && (
                          <a href={x.rec.video_url} target="_blank" rel="noopener" aria-label="Open completion video">
                            <VideoIcon url={x.rec.video_url} className="w-13 h-11 hover:scale-105 transition-transform" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                  <Pager page={page} pages={pages} setPage={setPage} />
                </ScrollArea>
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
  const allTags = useTags(!!level.platformer), may = usePageScope();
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
  // AREDL: with no creators listed, the publisher's label says "Publisher & Creator"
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
            <h1 className="flex justify-between border-b text-secondary-foreground border-secondary-light pb-2 w-full text-4xl box-border overflow-hidden text-ellipsis font-medium mb-2">
              {level.name}
              {(may("level_modify") || may("level_tags_modify")) && <LevelTools key={level.id} id={level.id} name={level.name} upcoming={level.upcoming} thumbnail={level.thumbnail} />}
            </h1>
          </div>
          <ScrollArea className="h-[calc(100vh-220px)] w-full">
              <div className="flex flex-col items-start w-full">
                <p className="p-0 text-start w-full clamp-[text-sm-lg-clamp]">{level.description?.trim() || "No description was provided for this level yet."}</p>
              </div>
              <div className="w-full lg:w-11/12">
                <div className="flex flex-col mr-4 mb-2">
                  <div className="flex flex-wrap">
                    <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
                      {level.packs.length ? level.packs.map((p) => (
                        <Link key={p.name} to="/packs/$id" params={{ id: p.name }} search={keepList}>
                          <div className="group rounded-sm px-2 py-1 bg-background-light text-secondary-foreground hover:opacity-90 cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors" style={{ background: p.tier_color, textShadow: TEXT_SHADOW }}><p>{p.name}</p></div>
                        </Link>
                      )) : <p className="text-secondary-foreground" />}
                    </div>
                  </div>
                  <div className="my-3">{level.video_url && <VideoPlayer videoUrl={level.video_url} />}</div>
                  <div className="flex flex-wrap">
                    {level.tags.length > 0 && (
                      <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
                        {level.tags.map((t) => (
                          <TagTip key={t} text={tagDescription(allTags, t)}>
                            <div role="button" tabIndex={0} onClick={() => tagFilter(t)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tagFilter(t); } }} className="group bg-background-light cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors border border-secondary-light text-secondary-foreground clamp-[text-sm-lg-clamp] lg:text-md rounded-lg px-2 py-0.5">
                              <p>{t}</p>
                            </div>
                          </TagTip>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex mr-4 mb-2">
                  <Stat label="LEVEL ID">
                    <div className="flex flex-col items-center">
                      <span className={cn(VAL, listed.length > 0 && "leading-none")}>{level.level_id ?? "-"}{may("level_custom_copies_modify") && !level.upcoming && <LevelIdTool key={level.id} id={level.id} />}</span>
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
                <ScrollArea>
                    <div className="grid mt-2 mr-4 grid-cols-[max-content_3fr] grid-rows-auto gap-4 text-justify">
                      {people.filter(([, , n]) => n.length).map(([key, label, names]) => (
                        <Fragment key={key}>
                          <span className="uppercase text-primary font-light">{label}</span>
                          <UserChips names={names} />
                        </Fragment>
                      ))}
                    </div>
                  </ScrollArea>
                {(may("level_notes_modify") || may("level_updates_modify")) && !level.upcoming && <LevelTables key={level.id} id={level.id} />}
                <PositionHistory level={level} all={all} changes={changes} />
              </div>
            </ScrollArea>
        </div>
      </div>
      <Records level={level} />
    </>
  );
}
