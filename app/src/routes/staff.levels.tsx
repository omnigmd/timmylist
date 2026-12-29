import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { cn } from "../lib/cn";
import { text, useList, useUrl } from "../lib/url";
import { useScope, useStaff } from "../lib/staff";
import { ListTabs, SearchBar } from "../components/aredl";
import { Load } from "../components/Load";
import { ApiError, NotFoundInline } from "../components/NotFound";
import { LevelInfo } from "../components/staff/LevelInfo";
import { AddLevel, type FullLevel } from "../components/staff/Levels";
import { ScrollArea } from "../components/ui/scroll";
import { Separator } from "../components/ui/separator";

// AREDL's list page with its staff tools: "Add level..." on top of the list, and on the level the pencil (edit), the arrows (move), the
// pencil next to the level ID (other IDs), the notes and the updates.
export const Route = createFileRoute("/staff/levels")({ component: LevelsPage });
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
            {!q.isPending && !groups.length && (q.isError ? <ApiError error={q.error} /> : <NotFoundInline text="No levels found" />)}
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
