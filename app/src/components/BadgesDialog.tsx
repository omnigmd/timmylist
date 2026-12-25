// AREDL's "Badges" window, copied from aredl.net: Single / Global / Tags badge grids on the left (tiered badges are
// stacked; clicking a stack opens the list of its tiers), the chosen badge's details on the right.
import { Load } from "./Load";
import { ScrollView } from "./ui/scroll";
import { useEffect, useState } from "react";
import { Dialog as RDialog, Popover } from "radix-ui";
import { RefreshCcw, X } from "lucide-react";
import clsx from "clsx";
import { get, type Badge, type BadgeSet } from "../lib/api";
import { Avatar } from "./Avatar";
import { useAuth } from "../lib/auth";
import { act } from "./Toaster";
import { BTN_OUTLINE, BTN_PRIMARY } from "./SettingsDialog";
// AREDL's Cancel button (secondary)
const BTN_CANCEL = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-secondary text-secondary-foreground hover:text-primary-foreground h-10 px-4 py-2";

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString("en-US") : "");
const ICON = "absolute size-18 top-1/2 -translate-y-1/2 overflow-visible border-0 bg-transparent p-0 cursor-pointer";
const POPOVER =
  "p-4 text-popover-foreground shadow-md outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 flex flex-col gap-2 px-0 py-2 bg-background-semilight rounded-xl z-60 border border-secondary-light";

// AREDL draws badges as an SVG picture (role="img") at 125x125
function BadgeIcon({ b, className }: { b: Badge; className: string }) {
  return (
    <svg role="img" aria-label={b.title} viewBox="0 0 125 125" className={className}>
      <image href={b.icon} width="125" height="125" />
    </svg>
  );
}

// AREDL's tier list in the badge popover: no hover style, greyed text and picture while locked, the chosen one a bit bigger
function TierCard({ b, chosen, onClick }: { b: Badge; chosen: boolean; onClick: () => void }) {
  return (
    <button className={clsx("flex text-left p-2 rounded-xl w-full", !b.unlocked && "text-secondary-light")} onClick={onClick}>
      <div className="relative size-14">
        <BadgeIcon b={b} className={clsx("block absolute top-0 left-0 size-14 overflow-hidden", !b.unlocked && "grayscale brightness-50", chosen && "scale-120")} />
      </div>
      <div className="ml-2">
        <p className="text-sm font-medium">{b.title}</p>
        <p className="text-xs">{b.description}</p>
        <p className="text-xs italic text-secondary-light">{b.unlocked ? (b.unlocked_at ? "Unlocked on " + fmt(b.unlocked_at) : "Unlocked") : "Locked"}</p>
      </div>
    </button>
  );
}

// AREDL: every badge (single or tiered) is a button with all its tiers stacked 3px apart, the first one on top;
// clicking opens a popover to the right listing its tiers (a single badge is also shown on the right straight away)
function Stack({ tiers, pick, onPick }: { tiers: Badge[]; pick: Badge | null; onPick: (b: Badge) => void }) {
  const n = tiers.length;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="relative h-20 hover:scale-110 pb-2 transition-transform duration-100" style={{ width: 80 + (n - 1) * 3 }} onClick={() => { if (n === 1) onPick(tiers[0]); }}>
          {tiers.map((t, i) => (
            <div key={t.code} className={ICON} aria-label={t.title} style={{ left: i * 3, zIndex: i === 0 ? n + 1 : i + 1 }}>
              <BadgeIcon b={t} className={clsx("block size-full overflow-hidden", !t.unlocked && "grayscale brightness-50")} />
            </div>
          ))}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="right" align="center" className={clsx(POPOVER, "flex flex-col gap-2 px-0 py-2 bg-background-semilight rounded-xl z-60 border border-secondary-light")}>
          <ScrollView noBar root="relative flex min-h-0 flex-col overflow-hidden">
            <div className="max-h-[40vh]">
              {tiers.map((t) => <TierCard key={t.code} b={t} chosen={!!pick && pick.code === t.code} onClick={() => onPick(t)} />)}
            </div>
          </ScrollView>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

// AREDL's progress bar (value/max written in the middle)
function Bar({ value, max }: { value: number; max: number }) {
  const pct = max ? Math.round((value * 100) / max) : 0;
  return (
    <div aria-valuemax={max} aria-valuemin={0} aria-valuenow={value} aria-valuetext={pct + "%"} role="progressbar" data-state="loading" data-value={value} data-max={max} className="relative overflow-hidden rounded shrink-0 bg-secondary-light" style={{ width: "100%", height: 20 }}>
      <div data-state="loading" data-value={value} data-max={max} className="block bg-primary" style={{ width: pct + "%", height: "100%", transition: "width 500ms, background-color 150ms" }}>
        <span className="absolute inset-0 flex items-center justify-center font-medium text-primary-foreground text-base">{value}/{max}</span>
      </div>
    </div>
  );
}

// AREDL keeps its badges window mounted, so reopening it shows the badge you last looked at (until the page reloads)
const LAST = new Map<string, string>();

export function BadgesDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const [data, setData] = useState<BadgeSet | null>(null);
  const [err, setErr] = useState("");
  const [pick, setPick] = useState<Badge | null>(null);
  // on your own profile the panel can put the badge on your profile picture (saved through /api/social like the classic site)
  const A = useAuth();
  const mine = !!A.profile && A.profile.username.toLowerCase() === name.toLowerCase();
  const [feat, setFeat] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const load = () => get<BadgeSet>("/users/" + encodeURIComponent(name) + "/badges").then((d) => {
    setData(d); setFeat(d.featured_badge ? d.featured_badge.code : "");
    const last = LAST.get(name.toLowerCase());
    if (last) setPick((p) => p || [...d.single, ...d.global.flatMap((g) => g.tiers), ...d.tags.flatMap((g) => g.tiers)].find((b) => b.code === last) || null);
  }, (e) => setErr(String(e.message || e)));
  useEffect(() => { if (pick) LAST.set(name.toLowerCase(), pick.code); }, [pick, name]);
  useEffect(() => { load(); }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  // AREDL: "Updating badge..." -> "Badge updated"; "Syncing badges..." -> "Synced N badges."
  const select = async (b: Badge) => {
    setBusy(true);
    const r = await act({ loading: "Updating badge...", error: "Failed to update badge: ", success: "Badge updated" }, () => A.call("profSet", { badge: b.code }));
    setBusy(false);
    if (r.ok) setFeat(b.code);
  };
  const sync = async () => {
    setBusy(true);
    let n = 0;
    await act({ loading: "Syncing badges...", error: "Failed to sync badges: ", success: () => "Synced " + n + " badges." }, async () => {
      const d = await get<BadgeSet>("/users/" + encodeURIComponent(name) + "/badges");
      setData(d); setFeat(d.featured_badge ? d.featured_badge.code : "");
      n = [...d.single, ...d.global.flatMap((g) => g.tiers), ...d.tags.flatMap((g) => g.tiers)].filter((x) => x.unlocked).length;
      return { ok: true };
    });
    setBusy(false);
  };
  // Radix Dialog: focus trap, Escape and outside click close it with AREDL's closing animation
  const [open, setOpen] = useState(true);
  const close = () => { setOpen(false); setTimeout(onClose, 190); };
  const section = (title: string, body: React.ReactNode) => (
    <>
      <h3 className="text-2xl font-semibold mb-2">{title}</h3>
      <div className="flex gap-4 flex-wrap mb-8">{body}</div>
    </>
  );
  const prog = pick?.progress || { value: 0, max: 1 };
  return (
    <RDialog.Root open={open} onOpenChange={(v) => { if (!v) close(); }}>
    <RDialog.Portal>
      <RDialog.Overlay className="fixed inset-0 z-50 bg-black/80  data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <RDialog.Content aria-describedby={undefined} className="fixed left-[50%] top-[50%] z-50 flex min-h-0 flex-col w-[90vw] max-w-[90vw] lg:max-w-[80vw] translate-x-[-50%] translate-y-[-50%] gap-4 overflow-hidden bg-background-semilight py-6 px-2-6-clamp shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:rounded-lg max-h-[90vh]">
        <div className="mx-4 pr-2 flex min-h-0 flex-1 flex-col overflow-hidden ">
          <ScrollView noBar root="relative flex flex-col overflow-hidden min-h-0 flex-1">
              <RDialog.Title className="mb-1 text-secondary-foreground text-2xl font-semibold leading-none tracking-tight">Badges</RDialog.Title>
              {err && <p className="text-destructive-light">{err}</p>}
              {!data && !err && <div className="flex items-center justify-center min-h-[50vh] w-full"><Load /></div>}
              {data && (
                <div className="flex flex-col lg:flex-row w-full gap-2 mt-2">
                  <div className="lg:w-2/3 bg-background-darker rounded-2xl p-4">
                    <ScrollView noBar root="relative flex min-h-0 flex-col overflow-hidden">
                      <div className="lg:max-h-[70vh]">
                        {section("Single Badges", data.single.map((b) => <Stack key={b.code} tiers={[b]} pick={pick} onPick={setPick} />))}
                        {section("Global Badges", data.global.map((g) => <Stack key={g.code} tiers={g.tiers} pick={pick} onPick={setPick} />))}
                        {section("Tags Badges", data.tags.map((g) => <Stack key={g.code} tiers={g.tiers} pick={pick} onPick={setPick} />))}
                      </div>
                    </ScrollView>
                  </div>
                  <div className="lg:w-1/3 bg-background-darker rounded-2xl p-4 flex items-center flex-col gap-2">
                    <div className="h-[30vh] w-full">
                      <div className="flex gap-2">
                        <div className="flex flex-col flex-1">
                          <h2 className="w-fit border-foreground border-b-3 pb-2 mb-2">{pick ? pick.title : "No Badge Selected"}</h2>
                          <p>{pick ? pick.description : ""}</p>
                          <Bar value={prog.value} max={prog.max} />
                        </div>
                        {pick && <BadgeIcon b={pick} className="block size-25 overflow-hidden" />}
                      </div>
                      <p className="text-sm  text-secondary-light mt-2">{pick?.unlocked ? (pick.unlocked_at ? "Unlocked on " + fmt(pick.unlocked_at) : "Unlocked") + (pick.earned_for ? ". " + pick.earned_for : "") : "Locked"}</p>
                    </div>
                    {mine && pick && (
                      <div className="flex flex-col items-center gap-2">
                        <h2 className="">Preview</h2>
                        <Avatar name={name} badge={pick} smallBadge className="size-32" />
                        <div className="flex gap-2 justify-around mt-8">
                          <button className={BTN_PRIMARY} disabled={busy || !pick.unlocked || feat === pick.code} onClick={() => select(pick)}>Select Badge</button>
                          <button className={BTN_CANCEL} onClick={() => { LAST.delete(name.toLowerCase()); setPick(null); }}>Cancel</button>
                        </div>
                      </div>
                    )}
                    {mine && (
                      <div className="mt-auto flex flex-col gap-2">
                        <button className={clsx(BTN_OUTLINE, "gap-2")} disabled={busy} onClick={sync}><RefreshCcw /> Sync Badges</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
          </ScrollView>
        </div>
        <RDialog.Close className="cursor-pointer absolute right-3 top-3 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none">
          <X className="h-6 w-6" />
          <span className="sr-only">Close</span>
        </RDialog.Close>
      </RDialog.Content>
    </RDialog.Portal>
    </RDialog.Root>
  );
}
