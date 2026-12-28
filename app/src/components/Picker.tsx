import { useState } from "react";
import { X } from "lucide-react";
import { cn } from "../lib/cn";
import { SearchBar } from "./aredl";
import { BTN_PRIMARY, BTN_SECONDARY, Box, CloseButton, Dialog } from "./SettingsDialog";
import { ScrollArea } from "./ui/scroll";
import { DataTable } from "./ui/table";
import { PAGER_BASE, PAGER_ON, PAGER_OUTLINE, PAGER_SIZE } from "../lib/ui";

// AREDL's ItemSelector: the "Select level / user / clan / country" window. The table with tick boxes scrolls on its own;
// what you picked (with an x to take it out again) and Cancel / Save stay below it.
export type PickItem = { key: string; label: string; /** "#1 " in front of a level's name */ prefix?: string; img?: string };
const KINDS = {
  level: { title: "Select Level", head: "Level", per: 100 },
  user: { title: "Select user", head: "Name", per: 10 },
  clan: { title: "Select clan", head: "Name", per: 20 },
  country: { title: "Select Country", head: "Country", per: 100 },
} as const;
const TAGS = "inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp] ";
const TAG = "group rounded-sm px-1 text-secondary-light bg-background-light";
const FLAG = "min-w-8 min-h-8 max-w-8 max-h-8 object-contain";

export function Picker({ kind, value, items, multi, sub, onSave, onClose }: { kind: keyof typeof KINDS; /** the picked key; with `multi`, keys joined with commas */ value: string; items: PickItem[]; multi?: boolean; sub?: string; onSave: (v: string) => void; onClose: () => void }) {
  const K = KINDS[kind];
  const [sel, setSel] = useState(() => (multi ? value.split(",") : [value]).filter(Boolean));
  const flip = (k: string) => setSel(sel.includes(k) ? sel.filter((x) => x !== k) : multi ? [...sel, k] : [k]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const list = items.filter((i) => !q.trim() || i.label.toLowerCase().includes(q.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(list.length / K.per)), at = Math.min(page, pages);
  const picked = sel.flatMap((k) => items.find((i) => i.key === k) ?? []);
  const cell = (i: PickItem) =>
    kind === "level" ? <div className="flex items-center gap-2"><p className="text-secondary-light">{i.prefix}</p><p>{i.label}</p></div>
    : kind === "country" ? <div className="flex items-center space-x-2"><img className={FLAG + " h-8 w-8"} src={i.img} alt="" /><p>{i.label}</p></div>
    : <div className={TAGS}><div className={cn(TAG, "text-white border-secondary-light", "bg-transparent text-secondary-foreground")}><p>{i.label}</p></div></div>;
  const chosen = !picked.length ? "None" : kind === "country" ? picked.map((i) => (
    <div key={i.key} className="flex items-center gap-1 px-2 py-1 rounded-sm">
      <img className={FLAG} src={i.img} alt="" /><p>{i.label}</p>
      <button type="button" aria-label={"Remove " + i.label} onClick={() => flip(i.key)} className="ml-1 text-secondary-light hover:text-secondary-foreground">&times;</button>
    </div>
  )) : (
    <div className={TAGS}>
      {picked.map((i) => (
        <div key={i.key} className={cn(TAG, kind !== "level" && "text-white border-secondary-light", "flex gap-1 items-center", kind === "level" && "text-secondary-foreground")}>
          <X aria-label={"Remove " + i.label} className="h-4 w-4 rounded-full p-px hover:text-black hover:bg-secondary-foreground transition-colors cursor-pointer" onClick={() => flip(i.key)} />
          <p>{i.label}</p>
        </div>
      ))}
    </div>
  );
  const line = <div className="flex items-center gap-2">{"Selected " + kind + (multi ? "s" : "") + ": "}{chosen}</div>;
  return (
    <Dialog title={K.title + (multi ? "s" : "")} sub={sub} onClose={onClose} noScroll headClass="pl-3"
      footer={<><CloseButton className={BTN_SECONDARY}>Cancel</CloseButton><CloseButton className={BTN_PRIMARY} onClick={() => onSave(sel.join(","))}>Save</CloseButton></>}>
      <ScrollArea className="flex-1 mr-1 pr-3">
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-2 lg:gap-0 lg:flex-row lg:justify-between align-items">
            <div className="flex-1"><SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} /></div>
            <div className="flex items-center"><Pager page={at} pages={pages} setPage={setPage} /></div>
          </div>
          <DataTable className="p-2 lg:p-4" rows={list.slice((at - 1) * K.per, at * K.per)} id={(i) => i.key} selected={(i) => sel.includes(i.key)} onRow={(i) => flip(i.key)}
            columns={[
              { head: "", cell: (i) => <div className="h-full flex items-center justify-center"><Box on={sel.includes(i.key)} label={i.label} /></div> },
              { head: K.head, cell },
            ]} />
        </div>
      </ScrollArea>
      <div className="ml-6 py-2">{kind === "country" ? <div className="inline-flex flex-wrap items-center gap-2">{line}</div> : line}</div>
    </Dialog>
  );
}

// AREDL's Paginator: the pages next to yours, the first and last one, and "..." boxes you can click to type a page number.
const PAGE_INPUT = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 w-16";
export function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (n: number) => void }) {
  const [editing, setEditing] = useState<"" | "start" | "end">("");
  const [val, setVal] = useState("");
  const go = (n: number) => { if (Number.isFinite(n) && n >= 1 && n <= pages) setPage(n); };
  const num = (n: number) => <button key={n} type="button" className={cn(PAGER_BASE, n === page ? PAGER_ON : PAGER_OUTLINE, PAGER_SIZE)} onClick={() => go(n)} aria-current={n === page ? "page" : undefined}>{n}</button>;
  const done = () => { go(parseInt(val, 10)); setEditing(""); };
  const dots = (at: "start" | "end", from: number) => editing === at
    ? <input key={at} autoFocus inputMode="numeric" aria-label="Page" className={PAGE_INPUT} value={val} onChange={(e) => { if (/^\d*$/.test(e.target.value)) setVal(e.target.value); }} onKeyUp={(e) => { if (e.key === "Enter") done(); }} onBlur={done} />
    : <button key={at} type="button" className={cn(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} onClick={() => { setVal(String(from)); setEditing(at); }}>...</button>;
  const near: number[] = []; for (let n = Math.max(1, page - 1); n <= Math.min(pages, page + 1); n++) near.push(n);
  return (
    <div className="flex items-center justify-center space-x-2">
      <button type="button" className={cn(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
      {page > 2 && num(1)}
      {page > 3 && dots("start", page - 1)}
      {near.map(num)}
      {page < pages - 2 && dots("end", page + 1)}
      {page < pages - 1 && num(pages)}
      <button type="button" className={cn(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} disabled={page >= pages} onClick={() => go(page + 1)}>Next</button>
    </div>
  );
}
