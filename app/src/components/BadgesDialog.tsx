// The "Badges" window (opened from the badge on a profile picture): AREDL's Single, Global and Tags badges,
// locked ones greyed out, and every tier of a tiered badge when you pick it.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { get, type Badge, type BadgeSet } from "../lib/api";
import { BadgeCard } from "./Avatar";
import { Tabs } from "./aredl";

type Sec = "single" | "global" | "tags";

export function BadgesDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const [data, setData] = useState<BadgeSet | null>(null);
  const [err, setErr] = useState("");
  const [sec, setSec] = useState<Sec>("global");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { get<BadgeSet>("/users/" + encodeURIComponent(name) + "/badges").then(setData, (e) => setErr(String(e.message || e))); }, [name]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const best = (tiers: Badge[]) => { let b = tiers[0]; tiers.forEach((t) => { if (t.unlocked) b = t; }); return b; };
  const groups = data ? (sec === "single" ? null : sec === "global" ? data.global : data.tags) : null;
  const count = (arr: { tiers: Badge[] }[]) => arr.reduce((n, g) => n + g.tiers.filter((t) => t.unlocked).length, 0);
  const total = (arr: { tiers: Badge[] }[]) => arr.reduce((n, g) => n + g.tiers.length, 0);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Badges" className="relative w-full max-w-3xl max-h-[85vh] flex flex-col rounded-xl border bg-modal-background p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100 transition-opacity"><X className="h-5 w-5" /></button>
        <h2 className="text-2xl font-semibold mb-1">Badges</h2>
        <p className="text-secondary-light text-sm mb-3">{name}&apos;s badges. Hover a badge on a profile picture to see what it is.</p>
        {data && (
          <Tabs size="text-lg" value={sec} onChange={(v) => { setSec(v); setOpen(null); }} tabs={[
            { value: "single", label: "Single (" + data.single.filter((b) => b.unlocked).length + "/" + data.single.length + ")" },
            { value: "global", label: "Global (" + count(data.global) + "/" + total(data.global) + ")" },
            { value: "tags", label: "Tags (" + count(data.tags) + "/" + total(data.tags) + ")" },
          ]} />
        )}
        <div className="scroll-area mt-3 min-h-0 flex-1">
          {err && <p className="text-destructive-light">{err}</p>}
          {!data && !err && <p className="text-secondary-light">Loading…</p>}
          {data && sec === "single" && (
            <div className="grid sm:grid-cols-2 gap-1">{data.single.map((b) => <BadgeCard key={b.code} badge={b} />)}</div>
          )}
          {groups && !open && (
            <div className="grid sm:grid-cols-2 gap-1">
              {groups.map((g) => {
                const b = best(g.tiers), n = g.tiers.filter((t) => t.unlocked).length;
                return <BadgeCard key={g.code} badge={{ ...b, description: b.description + " (" + n + "/" + g.tiers.length + " tiers)" }} onClick={() => setOpen(g.code)} />;
              })}
            </div>
          )}
          {groups && open && (
            <div>
              <button type="button" onClick={() => setOpen(null)} className="text-primary text-sm mb-2 hover:underline">← All badges</button>
              <div className="grid sm:grid-cols-2 gap-1">
                {groups.find((g) => g.code === open)?.tiers.map((t) => (
                  <div key={t.code}>
                    <BadgeCard badge={t} />
                    {t.earned_for && <p className="text-xs text-secondary-light ml-18 -mt-1 mb-2">{t.earned_for}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
