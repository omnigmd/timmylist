// AREDL's "Badges" window, copied from aredl.net: Single / Global / Tags badge grids on the left (tiered badges are
// stacked; clicking a stack opens the list of its tiers), the chosen badge's details on the right.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import clsx from "clsx";
import { get, type Badge, type BadgeSet } from "../lib/api";
import { BadgeCard } from "./Avatar";
import { useAuth } from "../lib/auth";
import { toast } from "./Toaster";
import { BTN_PRIMARY, BTN_SECONDARY } from "./SettingsDialog";

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString("en-US") : "");
const ICON = "absolute size-18 top-1/2 -translate-y-1/2 overflow-visible border-0 bg-transparent p-0 cursor-pointer";
const POPOVER =
  "p-4 text-popover-foreground shadow-md outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 flex flex-col gap-2 px-0 py-2 bg-background-semilight rounded-xl z-60 border border-secondary-light";

function Single({ b, onPick }: { b: Badge; onPick: (b: Badge) => void }) {
  return (
    <button type="button" className="relative h-20 hover:scale-110 pb-2 transition-transform duration-100" style={{ width: 72 }} onClick={() => onPick(b)} aria-label={b.title}>
      <div className={ICON} style={{ left: 0, zIndex: 1 }}>
        <img src={b.icon} alt="" className={clsx("block size-full overflow-hidden", !b.unlocked && "grayscale brightness-50")} />
      </div>
    </button>
  );
}

// a tiered badge: the unlocked tiers stacked 3px apart (or the first tier greyed out); clicking lists every tier
function Stack({ tiers, onPick }: { tiers: Badge[]; onPick: (b: Badge) => void }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { const t = e.target as Node; if (!ref.current?.contains(t) && !btn.current?.contains(t)) setOpen(false); };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open]);
  const toggle = () => { const r = btn.current?.getBoundingClientRect(); if (r) setPos({ x: r.left, y: r.bottom + 4 }); setOpen((o) => !o); };
  const got = tiers.filter((t) => t.unlocked), shown = got.length ? got : [tiers[0]];
  return (
    <div className="relative">
      <button ref={btn} type="button" aria-haspopup="dialog" aria-expanded={open} data-state={open ? "open" : "closed"} className="relative h-20 hover:scale-110 pb-2 transition-transform duration-100" style={{ width: 72 + (shown.length - 1) * 3.2 }} onClick={toggle}>
        {shown.map((t, i) => (
          <div key={t.code} className={ICON} aria-label={t.title} style={{ left: i * 3.2, zIndex: i + 1 }}>
            <img src={t.icon} alt="" className={clsx("block size-full overflow-hidden", !t.unlocked && "grayscale brightness-50")} />
          </div>
        ))}
      </button>
      {open && createPortal(
        <div ref={ref} role="dialog" data-side="bottom" data-align="start" data-state="open" className={clsx(POPOVER, "fixed max-w-[80vw]")} style={{ left: pos.x, top: pos.y }}>
          <div className="scroll-area relative flex min-h-0 flex-col overflow-hidden px-3">
            <div className="max-h-[40vh]">
              {tiers.map((t) => <BadgeCard key={t.code} badge={t} onClick={() => { onPick(t); setOpen(false); }} />)}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

export function BadgesDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const [data, setData] = useState<BadgeSet | null>(null);
  const [err, setErr] = useState("");
  const [pick, setPick] = useState<Badge | null>(null);
  // on your own profile the panel can put the badge on your profile picture (saved through /api/social like the classic site)
  const A = useAuth();
  const mine = !!A.profile && A.profile.username.toLowerCase() === name.toLowerCase();
  const [feat, setFeat] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const feature = async (code: string) => {
    setBusy(true);
    const r = await A.call("profSet", { badge: code });
    setBusy(false);
    if (r.ok) { setFeat(code); toast(code ? "Featured badge updated. It shows on your profile within a few minutes." : "Featured badge removed."); } else toast(r.message || "Couldn't change your badge.", true);
  };
  useEffect(() => {
    get<BadgeSet>("/users/" + encodeURIComponent(name) + "/badges").then((d) => {
      setData(d);
      setFeat(d.featured_badge ? d.featured_badge.code : "");
      // the featured badge as it appears in the lists (so its unlocked date shows), else the first unlocked one
      const all = [...d.single, ...d.global.flatMap((g) => g.tiers), ...d.tags.flatMap((g) => g.tiers)];
      const f = d.featured_badge && all.find((b) => b.code === d.featured_badge!.code && b.tier === d.featured_badge!.tier);
      setPick(f || all.find((b) => b.unlocked) || all[0] || null);
    }, (e) => setErr(String(e.message || e)));
  }, [name]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const section = (title: string, body: React.ReactNode) => (
    <>
      <h3 className="text-2xl font-semibold mb-2">{title}</h3>
      <div className="flex gap-4 flex-wrap mb-8">{body}</div>
    </>
  );
  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      <div className="fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" data-state="open" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Badges" data-state="open" className="fixed left-[50%] top-[50%] z-50 flex min-h-0 flex-col w-[90vw] max-w-[90vw] lg:max-w-[80vw] translate-x-[-50%] translate-y-[-50%] gap-4 overflow-hidden bg-background-semilight py-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:rounded-lg max-h-[90vh]">
        <div className="mx-4 pr-2 flex min-h-0 flex-1 flex-col overflow-hidden ">
          <div className="relative flex flex-col overflow-hidden min-h-0 flex-1">
            <div className="scroll-area min-h-0 flex-1 px-3 w-full">
              <h2 className="mb-1 text-secondary-foreground text-2xl font-semibold leading-none tracking-tight">Badges</h2>
              {err && <p className="text-destructive-light">{err}</p>}
              {!data && !err && <p className="text-secondary-light">Loading…</p>}
              {data && (
                <div className="flex flex-col lg:flex-row w-full gap-2 mt-2">
                  <div className="lg:w-2/3 bg-background-darker rounded-2xl p-4">
                    <div className="relative flex min-h-0 flex-col overflow-hidden">
                      <div className="scroll-area min-h-0 flex-1 px-3 w-full lg:max-h-[70vh]">
                        {section("Single Badges", data.single.map((b) => <Single key={b.code} b={b} onPick={setPick} />))}
                        {section("Global Badges", data.global.map((g) => <Stack key={g.code} tiers={g.tiers} onPick={setPick} />))}
                        {section("Tags Badges", data.tags.map((g) => <Stack key={g.code} tiers={g.tiers} onPick={setPick} />))}
                      </div>
                    </div>
                  </div>
                  <div className="lg:w-1/3 bg-background-darker rounded-2xl p-4 flex items-center flex-col gap-2">
                    {pick && (
                      <div className="h-[30vh] w-full">
                        <div className="flex gap-2">
                          <div className="flex flex-col flex-1">
                            <h2 className="w-fit border-foreground border-b-3 pb-2 mb-2">{pick.title}</h2>
                            <p>{pick.description}</p>
                            <p className="text-secondary-light">{pick.earned_for || ""}</p>
                          </div>
                          <img src={pick.icon} alt="" className={clsx("block size-25 overflow-hidden", !pick.unlocked && "grayscale brightness-50")} />
                        </div>
                        <p className="text-sm  text-secondary-light mt-2">{pick.unlocked ? (pick.unlocked_at ? "Unlocked on " + fmt(pick.unlocked_at) : "Unlocked") : "Locked"}</p>
                      </div>
                    )}
                    <div className="mt-auto flex flex-col gap-2">
                      {mine && pick?.unlocked && (feat === pick.code
                        ? <button type="button" disabled={busy} className={BTN_SECONDARY} onClick={() => feature("")}>Remove featured badge</button>
                        : <button type="button" disabled={busy} className={BTN_PRIMARY} onClick={() => feature(pick.code)}>Set as featured badge</button>)}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        <button type="button" onClick={onClose} className="cursor-pointer absolute right-3 top-3 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none">
          <X className="h-6 w-6" />
          <span className="sr-only">Close</span>
        </button>
      </div>
    </>,
    document.body,
  );
}
