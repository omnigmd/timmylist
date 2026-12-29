import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowDownUp, ExternalLink, Pencil, Plus, Undo2 } from "lucide-react";
import { cn } from "../lib/cn";
import { text, useList, useUrl } from "../lib/url";
import { get, type Level } from "../lib/api";
import { useQuery } from "@tanstack/react-query";
import { day, useScope, useStaff } from "../lib/staff";
import { ListTabs, SearchBar, UserChips } from "../components/aredl";
import { Load } from "../components/Load";
import { NotFoundInline } from "../components/NotFound";
import { Tip } from "../components/SettingsDialog";
import { LevelTagTags } from "../components/staff/chips";
import { AddLevel, EditLevel, InfoTable, MoveLevel, OtherIds, useInfo, type FullLevel } from "../components/staff/Levels";
import { listParam } from "../components/staff/parts";
import { ScrollArea } from "../components/ui/scroll";
import { Separator } from "../components/ui/separator";

// AREDL's list page with its staff tools: "Add level..." on top of the list, and on the level the pencil (edit), the arrows (move), the
// pencil next to the level ID (other IDs), the notes and the updates.
export const Route = createFileRoute("/staff/levels")({ component: LevelsPage });
const ICON = "h-8 w-8 hover:text-secondary-light transition-colors cursor-pointer";
/** brings the open level into view inside the list only */
const centerIn = (el: HTMLElement | null) => { const box = el?.closest("[data-radix-scroll-area-viewport]"); if (el && box) box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2; };

function LevelsPage() {
  const [list, setList] = useList(), [search, setSearch] = useUrl<string>("search", "", text(60)), [open, setOpen] = useUrl<string | null>("edit", null, text(20)), { hasScope } = useScope(), may = hasScope("level_modify");
  const q = useStaff<{ levels: FullLevel[]; removed: FullLevel[] }>("adGetLevels"), [adding, setAdding] = useState(false), info = useRef<HTMLElement>(null);
  const all = useMemo(() => [...(q.data?.levels || []), ...(q.data?.removed || [])], [q.data]), mine = all.filter((l) => l.platformer === (list === "platformer")), n = search === "" ? NaN : Number(search);
  const shown = mine.filter((l) => (!Number.isNaN(n) && (l.level_id === n || l.position === n || l.song === n)) || l.name.toLowerCase().includes(search.toLowerCase()) || l.verifier.toLowerCase().includes(search.toLowerCase()));
  const groups = ([["", "MainList"], ["Legacy", "Legacy"], ["Pending", "Pending"], ["Removed", "Removed"]] as const).map(([label, s]) => ({ label, rows: shown.filter((l) => l.status === s) })).filter((g) => g.rows.length);
  const level = mine.find((l) => String(l.id) === open || (open === "r" + l.key && l.status === "Removed")) || mine.find((l) => l.status !== "Removed") || null, active = useRef<HTMLButtonElement>(null);
  // a link to a level of the other list: show that list
  const other = open && !mine.some((l) => String(l.id) === open || open === "r" + l.key) ? all.find((l) => String(l.id) === open) : null;
  useEffect(() => { if (other) setList(other.platformer ? "platformer" : "classic"); }, [other?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => centerIn(active.current), [level?.id, q.isPending]);
  return (
    <div className="flex h-[calc(100vh-120px)] overflow-y-hidden overflow-x-scroll snap-x snap-mandatory gap-x-2 lg:overflow-x-hidden lg:snap-none">
      <section className="flex shrink-0 max-lg:w-full snap-center overflow-y-hidden lg:snap-none lg:shrink lg:basis-1/3 lg:min-w-0 lg:flex-col h-full bg-background-dark rounded-2xl">
        <div className="flex flex-col items-center gap-4 w-full">
          <ListTabs className="pt-4 pb-2 w-5/6" size="md" value={list} onChange={(m) => { setSearch(""); setList(m, { edit: undefined }); }} />
          <div className="flex justify-between items-center mb-2 w-11/12"><SearchBar value={search} onChange={(v) => setSearch(v)} /></div>
          <ScrollArea className="h-[calc(100vh-305px)] w-full">
            {may && (
              <button type="button" onClick={() => setAdding(true)} className="p-2 rounded-md my-1 mb-4 flex w-full gap-x-2 items-center transition-colors cursor-pointer bg-background-lighttransparent hover:bg-secondary-light outline-dotted outline-neutral-700">
                <Plus className="w-20 self-center" /><p className="text-start">Add level...</p>
              </button>
            )}
            {q.isPending && <div className="p-8"><Load /></div>}
            {groups.map((g) => (
              <div key={g.label || "main"}>
                {g.label && <div className="py-2"><div className="flex items-center gap-3 text-gray-400"><Separator className="flex-1 bg-current h-1" /><span className="font-semibold uppercase text-center text-inherit">{g.label}</span><Separator className="flex-1 bg-current h-1" /></div></div>}
                {g.rows.map((l) => {
                  const on = l === level;
                  return (
                    <button key={l.key} type="button" ref={on ? active : undefined} onClick={() => { setOpen(l.status === "Removed" ? "r" + l.key : String(l.id)); info.current?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }}
                      className={cn("p-1.5 rounded-md my-0.5 group flex w-full items-center transition cursor-pointer focus-visible:bg-primary focus-visible:text-primary-foreground outline-none pl-3.5", on ? "bg-primary hover:bg-primary text-primary-foreground transition-none" : "bg-background-lighttransparent hover:bg-secondary-light")}>
                      <p className="w-20 text-center clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp]">{l.position ? "#" + l.position : "-"}</p>
                      <p className="text-start clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp] truncate">{l.name}</p>
                    </button>
                  );
                })}
              </div>
            ))}
            {!q.isPending && !groups.length && <NotFoundInline text={q.isError ? (q.error as Error).message : "No levels found"} />}
          </ScrollArea>
        </div>
      </section>
      <section ref={info} className="flex shrink-0 max-lg:w-full snap-center lg:snap-none h-full lg:shrink lg:basis-2/3 lg:min-w-0">
        {level && <LevelInfo key={level.key} level={level} all={all} setOpen={(id) => setOpen(id)} />}
      </section>
      {may && <AddLevel open={adding} onOpenChange={setAdding} list={list} all={all} onDone={(id) => setOpen(String(id))} />}
    </div>
  );
}

const Cell = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex-1 text-center uppercase p-1 border-r border-secondary-light last:border-none"><span className="flex justify-center items-center text-primary clamp-[text-xs-lg-clamp] whitespace-nowrap gap-1">{label}</span><div className="flex justify-center items-center text-secondary-foreground clamp-[text-xl-3xl-clamp]">{children}</div></div>
);
function LevelInfo({ level: l, all, setOpen }: { level: FullLevel; all: FullLevel[]; setOpen: (id: string) => void }) {
  const { hasScope } = useScope(), full = hasScope("level_modify"), may = { edit: full || hasScope("level_tags_modify"), ids: hasScope("level_custom_copies_modify"), notes: hasScope("level_notes_modify"), updates: hasScope("level_updates_modify") }, on = l.status !== "Removed";
  const [editing, setEditing] = useState(false), [moving, setMoving] = useState(false), [ids, setIds] = useState(false), q = useInfo(l, on && (may.notes || may.updates));
  // the picture, points and packs are what everybody sees
  const pub = useQuery({ queryKey: ["staff", "levels"], queryFn: () => get<Level[]>("/levels"), staleTime: 60_000 }).data?.find((x) => String(x.id) === String(l.id)), points = l.status === "Pending" ? "Pending" : l.status === "Legacy" ? "Legacy" : pub ? String(pub.points) : "-";
  const people: [string, string[]][] = [[l.creators.length ? "Publisher" : "Publisher & Creator", l.publisher ? [l.publisher] : []], ["Verifier", l.verifier ? [l.verifier] : []], [l.creators.length === 1 ? "Creator" : "Creators", l.creators]];
  return (
    <div className="flex flex-col items-center w-full h-full bg-background-dark rounded-2xl clamp-[p-3-5-clamp]">
      <div className="flex flex-col items-start w-full">
        <h1 className="flex justify-between border-b text-secondary-foreground border-secondary-light pb-2 w-full text-4xl box-border overflow-hidden text-ellipsis font-medium mb-2">
          {l.name}
          <div className="flex items-center gap-2">
            {on && may.edit && <Tip text="Edit level" side="top"><Pencil role="button" tabIndex={0} aria-label="Edit level" className={ICON} onClick={() => setEditing(true)} onKeyDown={(e) => { if (e.key === "Enter") setEditing(true); }} /></Tip>}
            {full && <Tip text={on ? "Move level" : "Put back on the list"} side="top">{on ? <ArrowDownUp role="button" tabIndex={0} aria-label="Move level" className={ICON} onClick={() => setMoving(true)} onKeyDown={(e) => { if (e.key === "Enter") setMoving(true); }} /> : <Undo2 role="button" tabIndex={0} aria-label="Put back on the list" className={ICON} onClick={() => setMoving(true)} onKeyDown={(e) => { if (e.key === "Enter") setMoving(true); }} />}</Tip>}
            {on && <Tip text="Open in new tab" side="top"><Link to="/list/$id" params={{ id: String(l.id) }} search={listParam(l.platformer ? "platformer" : "classic")} target="_blank" aria-label="Open in new tab"><ExternalLink className={ICON} /></Link></Tip>}
          </div>
        </h1>
      </div>
      <ScrollArea className="h-[calc(100vh-220px)] w-full">
        <div className="flex flex-col items-start w-full"><p className="p-0 text-start w-full clamp-[text-sm-lg-clamp]">{l.description.trim() || "No description was provided for this level yet."}</p></div>
        {!on && <p className="text-secondary-foreground bg-pending-transparent border-pending border rounded-md p-2 mr-4 my-3">This level was removed from the list{l.gone_at ? " on " + day(l.gone_at) : ""}{l.gone_by ? " by " + l.gone_by : ""}. It is only hidden: with its records it can be put back at any time.</p>}
        <div className="w-full lg:w-11/12">
          <div className="flex flex-col mr-4 mb-2">
            {pub?.thumbnail && <img src={pub.thumbnail} alt="" className="my-3 w-full max-w-2xl aspect-video object-cover rounded-xl" />}
            {!!l.tags.length && <LevelTagTags items={l.tags.map((name) => ({ name, description: "", category: "" }))} disableClick />}
          </div>
          <div className="flex mr-4 mb-2">
            <Cell label="LEVEL ID"><span className="flex items-center text-secondary-foreground">{l.level_id ?? "-"}{on && may.ids && <Pencil role="button" tabIndex={0} aria-label="Edit other IDs" className="size-6 ml-1 hover:text-secondary-light transition-colors cursor-pointer" onClick={() => setIds(true)} onKeyDown={(e) => { if (e.key === "Enter") setIds(true); }} />}</span></Cell>
            <Cell label="list points">{points}</Cell><Cell label="edel enjoyment">{l.edel ?? "-"}</Cell>
          </div>
          <div className="flex mr-4 mb-2">
            <Cell label="song">{l.song ?? (l.song_name ? <span className="normal-case truncate max-w-60 text-secondary-foreground">{l.song_name}</span> : "-")}</Cell>
            <Cell label={l.status === "Pending" ? "Estimated Placement" : "NLW Tier"}>{(l.status === "Pending" ? l.nlw_tier_estimate : l.nlw_tier) || "-"}</Cell>{!l.platformer && <Cell label="gddl tier">{l.gddl ? Math.round(l.gddl) : "-"}</Cell>}<Cell label="records">{l.records}</Cell>
          </div>
          <div className="grid mt-2 mr-4 grid-cols-[max-content_3fr] grid-rows-auto gap-4 text-justify">{people.filter(([, x]) => x.length).map(([label, names]) => <div key={label} className="contents"><span className="uppercase text-primary font-light">{label}</span><UserChips names={names} /></div>)}</div>
          {on && may.notes && <InfoTable level={l} what="note" info={q.data} />}
          {on && may.updates && <InfoTable level={l} what="update" info={q.data} />}
        </div>
      </ScrollArea>
      <EditLevel level={editing ? l : null} thumbnail={pub?.thumbnail} onClose={(id) => { setEditing(false); if (id && id !== l.id) setOpen(String(id)); }} />
      {full && <MoveLevel level={moving ? l : null} all={all} onClose={(gone) => { setMoving(false); if (gone) setOpen("r" + l.key); else if (!on) setOpen(String(l.id)); }} />}
      {ids && <OtherIds level={l} onClose={() => setIds(false)} />}
    </div>
  );
}
