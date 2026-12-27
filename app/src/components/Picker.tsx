import { useState } from "react";
import clsx from "clsx";
import { CircleQuestionMark } from "lucide-react";
import { SearchBar } from "./aredl";
import { BTN_PRIMARY, BTN_SECONDARY, CheckBox, Dialog } from "./SettingsDialog";
import { PAGER_BASE, PAGER_ON, PAGER_OUTLINE, PAGER_SIZE } from "../lib/ui";

// AREDL's ItemSelector: a "Select X" window with a search box, pages, a table with tick boxes and "Selected x: ..."
export function Picker({ title, head, value, items: all, onSave, onClose, allowTyped, multi }: { multi?: boolean; title: string; head: string; value: string; items: { key: string; label: string; img?: string }[]; onSave: (v: string) => void; onClose: () => void; allowTyped?: boolean }) {
  const [sel, setSel] = useState(value);
  // multi: several keys, joined with commas
  const keys = multi ? sel.split(",").filter(Boolean) : [];
  const has = (k: string) => (multi ? keys.includes(k) : sel === k);
  const flip = (k: string) => setSel(multi ? (keys.includes(k) ? keys.filter((x) => x !== k) : [...keys, k]).join(",") : sel === k ? "" : k);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  // allowTyped: a name typed in the search box can be picked even when it isn't in the list (e.g. a new account)
  const typed = q.trim();
  const items = allowTyped && typed && !all.some((i) => i.key.toLowerCase() === typed.toLowerCase()) ? [{ key: typed, label: typed }, ...all] : all;
  const PERP = 9, list = items.filter((i) => !q.trim() || i.label.toLowerCase().includes(q.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(list.length / PERP));
  return (
    <Dialog title={title} onClose={onClose}
      footer={<><button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button><button type="button" className={BTN_PRIMARY} onClick={() => onSave(sel)}>Save</button></>}>
      <div className="flex flex-col gap-2 mt-2">
        <div className="flex flex-col gap-2 lg:gap-0 lg:flex-row lg:justify-between">
          <div className="flex-1"><SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} /></div>
          <div className="flex items-center"><Pager page={page} pages={pages} setPage={setPage} /></div>
        </div>
        <div className="rounded-lg border overflow-hidden">
          <div className="relative w-full overflow-auto">
            <table className="w-full caption-bottom text-sm">
              <thead className="[&_tr]:border-b"><tr className="border-b transition-colors hover:bg-muted/50"><th className="h-12 text-left align-middle font-medium text-muted-foreground p-2 lg:p-4" /><th className="h-12 text-left align-middle font-medium text-muted-foreground p-2 lg:p-4">{head}</th></tr></thead>
              <tbody>
                {!list.length && (
                  <tr className="border-b"><td colSpan={2} className="align-middle p-2 lg:p-4"><div className="flex items-center justify-center gap-2 py-4 text-2xl"><CircleQuestionMark size={40} className="text-primary" /><span className="border-l border-secondary-light h-8" /><span>No results</span></div></td></tr>
                )}
                {list.slice((page - 1) * PERP, page * PERP).map((i) => (
                  <tr key={i.key} className="border-b group cursor-pointer hover:bg-secondary transition-colors" onClick={() => flip(i.key)}>
                    <td className="align-middle p-2 lg:p-4 w-20"><div className="h-full flex items-center justify-center"><CheckBox checked={has(i.key)} onChange={() => {}} label="" /></div></td>
                    <td className="align-middle p-2 lg:p-4"><div className="flex items-center space-x-2">{i.img && <img className="min-w-8 min-h-8 max-w-8 max-h-8 object-contain h-8 w-8" src={i.img} alt="" />}<p>{i.label}</p></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="ml-6 py-2"><div className="inline-flex flex-wrap items-center gap-2"><div className="flex items-center gap-2">Selected {head.toLowerCase() + (multi ? "s" : "")}: {multi ? keys.map((k) => items.find((i) => i.key === k)?.label).join(", ") || "None" : sel ? items.find((i) => i.key === sel)?.label : "None"}</div></div></div>
      </div>
    </Dialog>
  );
}

// AREDL's Paginator: the pages next to yours, the first and last one, and "..." boxes you can click to type a page number.
const PAGE_INPUT = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 w-16";
export function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (n: number) => void }) {
  const [editing, setEditing] = useState<"" | "start" | "end">("");
  const [val, setVal] = useState("");
  const go = (n: number) => { if (Number.isFinite(n) && n >= 1 && n <= pages) setPage(n); };
  const num = (n: number) => <button key={n} type="button" className={clsx(PAGER_BASE, n === page ? PAGER_ON : PAGER_OUTLINE, PAGER_SIZE)} onClick={() => go(n)} aria-current={n === page ? "page" : undefined}>{n}</button>;
  const done = () => { go(parseInt(val, 10)); setEditing(""); };
  const dots = (at: "start" | "end", from: number) => editing === at
    ? <input key={at} autoFocus inputMode="numeric" aria-label="Page" className={PAGE_INPUT} value={val} onChange={(e) => { if (/^\d*$/.test(e.target.value)) setVal(e.target.value); }} onKeyUp={(e) => { if (e.key === "Enter") done(); }} onBlur={done} />
    : <button key={at} type="button" className={clsx(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} onClick={() => { setVal(String(from)); setEditing(at); }}>...</button>;
  const near: number[] = []; for (let n = Math.max(1, page - 1); n <= Math.min(pages, page + 1); n++) near.push(n);
  return (
    <div className="flex items-center justify-center space-x-2">
      <button type="button" className={clsx(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
      {page > 2 && num(1)}
      {page > 3 && dots("start", page - 1)}
      {near.map(num)}
      {page < pages - 2 && dots("end", page + 1)}
      {page < pages - 1 && num(pages)}
      <button type="button" className={clsx(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} disabled={page >= pages} onClick={() => go(page + 1)}>Next</button>
    </div>
  );
}
