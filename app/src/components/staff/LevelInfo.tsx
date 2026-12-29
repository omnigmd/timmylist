// A level with the staff's tools, for the Levels page of the panel and for removed levels on the list itself.
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpDown, ExternalLink, Pencil, Undo2 } from "lucide-react";
import { get, type Level } from "../../lib/api";
import { day, useScope } from "../../lib/staff";
import { UserChips } from "../aredl";
import { Tip } from "../SettingsDialog";
import { ScrollArea } from "../ui/scroll";
import { LevelTagTags } from "./chips";
import { EditLevel, InfoTable, MoveLevel, OtherIds, useInfo, type FullLevel } from "./Levels";
import { listParam } from "./parts";

const ICON = "h-8 w-8 hover:text-secondary-light transition-colors cursor-pointer";
const Cell = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex-1 text-center uppercase p-1 border-r border-secondary-light last:border-none"><span className="flex justify-center items-center text-primary clamp-[text-xs-lg-clamp] whitespace-nowrap gap-1">{label}</span><div className="flex justify-center items-center text-secondary-foreground clamp-[text-xl-3xl-clamp]">{children}</div></div>
);
export function LevelInfo({ level: l, all, setOpen }: { level: FullLevel; all: FullLevel[]; setOpen: (id: string) => void }) {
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
            {full && <Tip text={on ? "Move level" : "Put back on the list"} side="top">{on ? <ArrowUpDown role="button" tabIndex={0} aria-label="Move level" className={ICON} onClick={() => setMoving(true)} onKeyDown={(e) => { if (e.key === "Enter") setMoving(true); }} /> : <Undo2 role="button" tabIndex={0} aria-label="Put back on the list" className={ICON} onClick={() => setMoving(true)} onKeyDown={(e) => { if (e.key === "Enter") setMoving(true); }} />}</Tip>}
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
