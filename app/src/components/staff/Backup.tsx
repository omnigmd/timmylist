// The list's backup: every saved change of the list and the uploaded level pictures in one file, and putting such a file back.
import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../lib/auth";
import { Dialog, CloseButton } from "../SettingsDialog";
import { act, toast } from "../Toaster";
import { Button } from "../ui/button";

type Doc = Record<string, unknown>;
export type BackupFile = { app: "timmylist"; format: 2; exported: string; site: string; docs: Record<string, Doc> };
type Call = <T>(a: string, b?: Record<string, unknown>) => Promise<T & { ok?: boolean; message?: string }>;
const isPicture = (id: string) => id.startsWith("cfg_img_");
/** reads everything, page by page */
async function read(call: Call): Promise<BackupFile> {
  const docs: Record<string, Doc> = {}; let page = "";
  do { const r = await call<{ docs: Record<string, Doc>; next: string }>("adGetBackup", { page }); if (!r.ok) throw new Error(r.message || "The list couldn't be read."); Object.assign(docs, r.docs); page = r.next; } while (page);
  for (const id of Object.keys(docs).filter(isPicture)) { const r = await call<{ doc: Doc | null }>("adGetPicture", { k: id.slice(8) }); if (!r.ok || !r.doc) throw new Error(r.message || "A level picture couldn't be read."); docs[id] = r.doc; }
  return { app: "timmylist", format: 2, exported: new Date().toISOString(), site: window.location.host, docs };
}
function download(b: BackupFile, tag = "backup") {
  const text = JSON.stringify(b), url = URL.createObjectURL(new Blob([text], { type: "application/json" })), a = document.createElement("a"), d = new Date(), n = (x: number) => String(x).padStart(2, "0");
  a.href = url; a.download = "timmylist-" + tag + "-" + d.getFullYear() + "-" + n(d.getMonth() + 1) + "-" + n(d.getDate()) + "_" + n(d.getHours()) + n(d.getMinutes()) + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  return Math.round(text.length / 1024);
}
const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v);
const same = (a: unknown, b: unknown) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const NAMES: Record<string, string> = { cfg_levels: "the levels", cfg_packs: "the packs", cfg_soon: "the pending levels", cfg_clans: "the clans", cfg_team: "the team", cfg_players: "the players' countries", cfg_avatars: "the profile pictures", cfg_bans: "the bans", cfg_badges: "the badges", cfg_tags: "the tags", cfg_people: "the placeholder users", cfg_bounties: "the bounties" };
type Plan = { file: BackupFile; now: BackupFile; put: string[]; del: string[] };

export function BackupCard() {
  const A = useAuth(), qc = useQueryClient(), file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [plan, setPlan] = useState<Plan | null>(null), [old, setOld] = useState(false), call = A.call as Call;
  const run = async (f: () => Promise<unknown>) => { setBusy(true); try { await f(); } catch { /* the pop-up says why */ } finally { setBusy(false); } };
  const save = () => run(() => act<{ kb: number; ok: boolean }>({ loading: "Making the backup...", success: (r) => "Backup downloaded (" + r.kb + " KB)", error: "Failed to make the backup: " }, async () => ({ ok: true, kb: download(await read(call)) })));
  const pick = (f: File) => run(async () => {
    let d: BackupFile | null = null; try { d = JSON.parse(await f.text()); } catch { /* not JSON */ }
    if (d && d.app === "timmylist" && (d as { format: number }).format === 1) { setOld(true); return; }
    if (!d || d.app !== "timmylist" || d.format !== 2 || !d.docs || !d.docs.cfg_levels) { toast("That isn't a Timmylist backup file.", true); return; }
    const { now } = await act<{ ok: boolean; now: BackupFile }>({ loading: "Comparing it with the list...", success: "Compared with the list", error: "Failed to read the list: " }, async () => ({ ok: true, now: await read(call) }));
    const put = Object.keys(d.docs).filter((id) => !same(d!.docs[id], now.docs[id])), del = Object.keys(now.docs).filter((id) => !d!.docs[id]); setPlan({ file: d, now, put, del });
  });
  return (
    <div className="bg-background-darker rounded-xl p-4 w-xl max-w-full h-64 flex flex-col justify-between">
      <div><h2 className="mb-2">Backup</h2><p className="text-secondary-light">Downloads everything that makes up the list as one file: levels with their pictures, records, players, packs, pending levels, clans, tags and badges. A backup can be restored here later.</p></div>
      <div className="flex gap-2 self-end">
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pick(f); }} />
        <Button disabled={busy} variant="secondary" onClick={() => file.current?.click()}><Upload className="mr-2" />Restore</Button>
        <Button disabled={busy} onClick={save}><Download className="mr-2" />Download backup</Button>
      </div>
      {plan && <Restore plan={plan} onClose={() => setPlan(null)} onDone={() => { qc.invalidateQueries(); }} />}
      {old && <Dialog title="Backup from the old panel" sub="This file was made with the old admin panel, which saved the list in another way. It can only be restored there." onClose={() => setOld(false)} footer={<><CloseButton variant="secondary">Cancel</CloseButton><Button asChild><a href="/classic#/admin" target="_blank" rel="noreferrer">Open the old panel</a></Button></>}>{null}</Dialog>}
    </div>
  );
}
function Restore({ plan: p, onClose, onDone }: { plan: Plan; onClose: () => void; onDone: () => void }) {
  const A = useAuth(), call = A.call as Call, [typed, setTyped] = useState(""), [copy, setCopy] = useState(true), [busy, setBusy] = useState(false), parts = [...new Set([...p.put, ...p.del].map((id) => (isPicture(id) ? "level pictures" : NAMES[id] || "records")))], when = new Date(p.file.exported).toLocaleString();
  const records = (l: string[]) => l.filter((id) => !id.startsWith("cfg_")).length, none = !p.put.length && !p.del.length;
  const go = async () => {
    setBusy(true);
    try {
      if (copy) download(p.now, "before-restore");
      await act({ loading: "Restoring the backup...", success: "Backup restored", error: "Failed to restore the backup: " }, async () => {
        // pictures one by one (they are big), the rest 200 at a time
        const small = p.put.filter((id) => !isPicture(id)), steps: { put?: Record<string, Doc>; del?: string[] }[] = [];
        for (const id of p.put.filter(isPicture)) steps.push({ put: { [id]: p.file.docs[id] } });
        for (let i = 0; i < small.length; i += 200) steps.push({ put: Object.fromEntries(small.slice(i, i + 200).map((id) => [id, p.file.docs[id]])) });
        for (let i = 0; i < p.del.length; i += 200) steps.push({ del: p.del.slice(i, i + 200) });
        for (const [i, s] of steps.entries()) { const r = await call("adRestore", { ...s, last: i === steps.length - 1, from: p.file.exported, n: p.put.length + p.del.length }); if (r.ok === false) throw new Error(r.message || "Something went wrong."); }
        return { ok: true };
      });
      onDone(); onClose();
    } catch { setBusy(false); }
  };
  return (
    <Dialog title="Restore backup" sub={"Backup from " + when} onClose={onClose} footer={none ? <CloseButton variant="secondary">Close</CloseButton> : <><CloseButton variant="secondary">Cancel</CloseButton><Button variant="destructive" disabled={busy || typed.trim() !== "RESTORE"} onClick={go}>Restore this backup</Button></>}>
      {none ? <p className="py-2">Nothing would change: the list is the same as in this backup.</p> : (
        <div className="flex flex-col gap-3 py-2">
          <p>This replaces the list on the live site for everyone. It changes {parts.join(", ")}.</p>
          <ul className="list-disc list-inside text-secondary-light"><li>{p.put.length} saved {p.put.length === 1 ? "thing" : "things"} put back ({records(p.put)} record changes)</li><li>{p.del.length} removed that came after the backup ({records(p.del)} record changes)</li></ul>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} /> Download a copy of the list as it is now first</label>
          <label className="flex flex-col gap-1">Type RESTORE to confirm<input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} className="w-60 rounded-md bg-background-dark px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring" /></label>
        </div>
      )}
    </Dialog>
  );
}
