// AREDL's "Badges" window (BadgesDialog): Single / Global / Tags badges on the left, the chosen one's details on the right.
import { Button } from "./ui/button";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { Popover } from "radix-ui";
import { RefreshCcw } from "lucide-react";
import { cn } from "../lib/cn";
import { get, type Badge, type BadgeSet } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Avatar } from "./Avatar";
import { BadgeIcon, BadgeInfo, unlockedOn } from "./Badge";
import { Load } from "./Load";
import { Dialog } from "./SettingsDialog";
import { act } from "./Toaster";
import { ProgressBar } from "./ui/progress";
import { ScrollArea } from "./ui/scroll";
import { usePageScope } from "../lib/staffMode";
import { BadgeTools } from "../lib/onPage";

const POPOVER =
  "p-4 text-popover-foreground shadow-md outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 flex flex-col gap-2 px-0 py-2 bg-background-semilight rounded-xl z-60 border border-secondary-light";

// AREDL's BadgeDisplay: a badge's tiers stacked 3px apart with the highest one you have on top. Clicking lists the tiers;
// the one you choose there comes to the top. A badge without tiers is chosen straight away and shows its card on the right.
function Stack({ tiers, picked, onPick }: { tiers: Badge[]; picked: string | null; onPick: (code: string) => void }) {
  const [top, setTop] = useState(() => (tiers.filter((b) => b.unlocked).pop() ?? tiers[0]).code);
  const single = tiers.length === 1, chosen = picked === top;
  const choose = (code: string) => { onPick(code); setTop(code); };
  return (
    <Popover.Root modal>
      <Popover.Trigger asChild>
        <button type="button" className="relative h-20 hover:scale-110 pb-2 transition-transform duration-100" style={{ width: 80 + (tiers.length - 1) * 3 }} onClick={() => { if (single) choose(tiers[0].code); }}>
          {tiers.map((b, i) => (
            <div key={b.code} aria-label={b.title} className="absolute size-18 top-1/2 -translate-y-1/2 overflow-visible border-0 bg-transparent p-0 cursor-pointer" style={{ left: i * 3, zIndex: b.code === top ? tiers.length + 1 : i + 1 }}>
              <BadgeIcon badge={b} title={b.title} className={cn("size-full overflow-hidden", !b.unlocked && "grayscale brightness-50", b.code === top && chosen && "scale-120")} />
            </div>
          ))}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side={single ? "right" : "bottom"} align={single ? "center" : "start"} sideOffset={4} className={POPOVER}>
          <ScrollArea>
            <div className="max-h-[40vh]">
              {tiers.map((b) => <BadgeInfo key={b.code} badge={b} selected={b.code === top && chosen} onClick={single ? undefined : () => choose(b.code)} />)}
            </div>
          </ScrollArea>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

const everyBadge = (d: BadgeSet) => [...d.single, ...d.global.flatMap((g) => g.tiers), ...d.tags.flatMap((g) => g.tiers)];
// AREDL keeps the window mounted, so it opens on the badge you last looked at (until the page reloads), and first on the featured one
const LAST = new Map<string, string>();

export function BadgesDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const A = useAuth(), router = useRouter(), who = name.toLowerCase(), path = "/users/" + encodeURIComponent(name) + "/badges";
  const mine = A.profile?.username.toLowerCase() === who, staff = usePageScope()("user_modify");
  const [data, setData] = useState<BadgeSet | null>(null), [err, setErr] = useState("");
  const [picked, setPicked] = useState<string | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { get<BadgeSet>(path).then((d) => { setPicked(LAST.get(who) ?? d.featured_badge?.code ?? null); setData(d); }, (e) => setErr(String(e.message || e))); }, [path, who]);
  const pick = (code: string) => { LAST.set(who, code); setPicked(code); };
  const badge = data && picked ? everyBadge(data).find((b) => b.code === picked) ?? null : null;
  const goal = badge?.progress ?? { value: 0, max: 1 };
  // AREDL: "Updating badge..." -> "Badge updated"; "Syncing badges..." -> "Synced N badges."
  const select = async (code: string) => {
    setBusy(true);
    const r = await act({ loading: "Updating badge...", error: "Failed to update badge: ", success: "Badge updated" }, () => A.call("profSet", { badge: code }));
    if (r?.ok) { router.invalidate(); get<BadgeSet>(path).then(setData, () => {}); } // the picture behind the window has it right away
    setBusy(false);
  };
  const sync = async () => {
    setBusy(true);
    let n = 0;
    await act({ loading: "Syncing badges...", error: "Failed to sync badges: ", success: () => "Synced " + n + " badges." }, async () => {
      const d = await get<BadgeSet>(path);
      setData(d); n = everyBadge(d).filter((b) => b.unlocked).length;
      return { ok: true };
    });
    setBusy(false);
  };
  const section = (title: string, stacks: Badge[][]): ReactNode => (
    <>
      <h3 className="text-2xl font-semibold mb-2">{title}</h3>
      <div className="flex gap-4 flex-wrap mb-8">{stacks.map((tiers) => <Stack key={tiers[0].code} tiers={tiers} picked={picked} onPick={pick} />)}</div>
    </>
  );
  return (
    <Dialog bare title="Badges" onClose={onClose}>
      {err && <p className="text-destructive-light">{err}</p>}
      {!data && !err && <div className="flex items-center justify-center min-h-[50vh] w-full"><Load /></div>}
      {data && (
        <div className="flex flex-col lg:flex-row w-full gap-2 mt-2">
          <div className="lg:w-2/3 bg-background-darker rounded-2xl p-4">
            <ScrollArea>
              <div className="lg:max-h-[70vh]">
                {section("Single Badges", data.single.map((b) => [b]))}
                {section("Global Badges", data.global.map((g) => g.tiers))}
                {section("Tags Badges", data.tags.map((g) => g.tiers))}
              </div>
            </ScrollArea>
          </div>
          <div className="lg:w-1/3 bg-background-darker rounded-2xl p-4 flex items-center flex-col gap-2">
            {/* a long list of levels scrolls here instead of running into the preview */}
            <div className="h-[30vh] w-full overflow-y-auto">
              <div className="flex gap-2">
                <div className="flex flex-col flex-1">
                  <h2 className="w-fit border-foreground border-b-3 pb-2 mb-2">{badge?.title ?? "No Badge Selected"}</h2>
                  <p>{badge?.description}</p>
                  {badge?.unlocked
                    ? <p className="text-secondary-light">{badge.earned_for}</p>
                    : <ProgressBar value={goal.value} max={goal.max} height={20} text={goal.value + "/" + goal.max} textClass="text-base" animate />}
                </div>
                {badge && <BadgeIcon badge={badge} className="size-25 overflow-hidden" />}
              </div>
              <p className="text-sm text-secondary-light mt-2">{badge?.unlocked ? unlockedOn(badge) : "Locked"}</p>
            </div>
            {/* on your own profile: how the badge looks on your picture, and the button that puts it there */}
            {mine && badge && (
              <div className="flex flex-col items-center gap-2">
                <h2>Preview</h2>
                <Avatar name={name} badge={badge} smallBadge className="size-32" />
                <div className="flex gap-2 justify-around mt-8">
                  <Button type="button" disabled={busy || !badge.unlocked} onClick={() => select(badge.code)}>Select Badge</Button>
                  <Button type="button" variant="secondary" onClick={() => { LAST.delete(who); setPicked(data.featured_badge?.code ?? null); }}>Cancel</Button>
                </div>
              </div>
            )}
            <div className="mt-auto flex flex-col gap-2">
              {staff && badge && <BadgeTools name={name} badge={badge} busy={busy} onDone={() => { get<BadgeSet>(path).then(setData, () => {}); }} />}
              {(mine || staff) && <Button type="button" variant="outline" className="gap-2" disabled={busy} onClick={sync}><RefreshCcw /> Sync Badges</Button>}
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
