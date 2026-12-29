// The staff's tools on the pages everybody sees, where AREDL has them: pencils, arrows and buttons that open the same windows as the
// admin panel. Only the staff load this file (lib/onPage.tsx), and only for what they may do.
import { useRef, useState, type ComponentType } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpDown, ChartColumn, Gavel, Info, Pencil, Plus, RefreshCcw } from "lucide-react";
import type { Badge } from "../../lib/api";
import { cn } from "../../lib/cn";
import type { Tier } from "../../lib/packs";
import { useStaff, useStaffSave } from "../../lib/staff";
import { usePageScope } from "../../lib/staffMode";
import { keepList, type Mode } from "../../lib/url";
import { NotFound } from "../NotFound";
import { PagePending } from "../Load";
import { Tip } from "../SettingsDialog";
import { ProgressBar } from "../ui/progress";
import { Button } from "../ui/button";
import { BountySheet, type StaffBounty } from "./Bounties";
import { AddMember, EditClan, EditMember, type Clan } from "./Clans";
import { LevelInfo } from "./LevelInfo";
import { AddLevel, EditLevel, InfoTable, MoveLevel, OtherIds, useInfo, type FullLevel } from "./Levels";
import { EditTier, NewTier, PackSheet, type StaffPack, type Tiers } from "./Packs";
import { Bans, EditUser, Information } from "./Users";

/** AREDL's icons that open something. What the window needs is read as soon as the mouse comes near (`onNear`) */
function Tool({ icon: Icon, label, className, onOpen, onNear, ...props }: { icon: ComponentType<React.SVGProps<SVGSVGElement>>; label: string; onOpen: () => void; onNear?: () => void } & Omit<React.SVGProps<SVGSVGElement>, "ref">) {
  // some of them are inside a link
  const open = (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); onOpen(); };
  return <Icon {...props} role="button" tabIndex={0} aria-label={label} className={className} onClick={(e) => { props.onClick?.(e); open(e); }} onPointerEnter={(e) => { props.onPointerEnter?.(e); onNear?.(); }} onFocus={(e) => { props.onFocus?.(e); onNear?.(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") open(e); }} />;
}
const HOVER = "hover:text-secondary-light transition-colors cursor-pointer";
/** one list of the admin panel, once it is needed */
function useNear<T>(a: `adGet${string}`): [T | undefined, () => void] { const [near, setNear] = useState(false); return [useStaff<T>(a, {}, near).data, () => setNear(true)]; }

// ---------- levels ----------
type AllLevels = { levels: FullLevel[]; removed: FullLevel[] };
const find = (d: AllLevels | undefined, id: number | string) => d?.levels.find((l) => String(l.id) === String(id)) ?? null;
/** the pencil and the arrows next to a level's name */
export function LevelTools({ id, name, upcoming, thumbnail }: { id: number | string; name: string; /** only a name in the pending list yet */ upcoming?: boolean; thumbnail?: string | null }) {
  const may = usePageScope(), full = may("level_modify"), [open, setOpen] = useState<"" | "edit" | "move">(""), [data, near] = useNear<AllLevels>("adGetLevels"), nav = useNavigate(), level = find(data, id), go = (to: number | string) => nav({ to: "/list/$id", params: { id: String(to) }, search: true } as never);
  if (upcoming) return full ? <div className="flex items-center gap-2"><Tool icon={Pencil} label="Edit level" className={cn("h-8 w-8", HOVER)} onOpen={() => nav({ to: "/staff/pending", search: { name_filter: name } } as never)} /></div> : null;
  return (
    <div className="flex items-center gap-2">
      <Tool icon={Pencil} label="Edit level" className={cn("h-8 w-8", HOVER)} onNear={near} onOpen={() => { near(); setOpen("edit"); }} />
      {full && <Tool icon={ArrowUpDown} label="Move level" className={cn("h-8 w-8", HOVER)} onNear={near} onOpen={() => { near(); setOpen("move"); }} />}
      <EditLevel level={open === "edit" ? level : null} thumbnail={thumbnail} onClose={(now) => { setOpen(""); if (now && String(now) !== String(id)) go(now); }} />
      {full && <MoveLevel level={open === "move" ? level : null} all={[...(data?.levels || []), ...(data?.removed || [])]} onClose={(gone) => { setOpen(""); if (gone && level) go("r" + level.key); }} />}
    </div>
  );
}
/** the pencil next to the level ID: its other IDs */
export function LevelIdTool({ id }: { id: number | string }) {
  const [open, setOpen] = useState(false), [data, near] = useNear<AllLevels>("adGetLevels"), level = find(data, id);
  return <><Tool icon={Pencil} label="Edit other IDs" className={cn("size-6 ml-1", HOVER)} onNear={near} onOpen={() => { near(); setOpen(true); }} />{open && level && <OtherIds level={level} onClose={() => setOpen(false)} />}</>;
}
/** "Level Notes" and "Level Updates" */
export function LevelTables({ id }: { id: number | string }) {
  const may = usePageScope(), level = { id: Number(id) }, q = useInfo(level, true);
  return <>{may("level_notes_modify") && <InfoTable level={level} what="note" info={q.data} />}{may("level_updates_modify") && <InfoTable level={level} what="update" info={q.data} />}</>;
}
export function AddLevelTool({ list }: { list: Mode }) {
  const [open, setOpen] = useState(false), all = useStaff<AllLevels>("adGetLevels").data?.levels || [], nav = useNavigate();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="p-2 rounded-md my-1 mb-4 flex w-full gap-x-2 items-center transition-colors cursor-pointer bg-background-lighttransparent hover:bg-secondary-light outline-dotted outline-neutral-700">
        <Plus className="w-20 self-center" /><p className="text-start">Add level...</p>
      </button>
      <AddLevel open={open} onOpenChange={setOpen} list={list} all={all} onDone={(id) => nav({ to: "/list/$id", params: { id: String(id) }, search: true } as never)} />
    </>
  );
}
/** a level that isn't on the list any more: /list/r<key> */
export function RemovedLevel({ id }: { id: string }) {
  const q = useStaff<AllLevels>("adGetLevels"), level = q.data?.removed.find((l) => "r" + l.key === id), nav = useNavigate();
  if (q.isPending) return <PagePending />;
  if (!level) return <NotFound text="Level not found" />;
  return <div className="flex shrink-0 snap-start w-screen lg:shrink lg:basis-2/4 lg:min-w-0 lg:w-max lg:snap-none lg:flex-col lg:flex-2"><LevelInfo level={level} all={[...q.data!.levels, ...q.data!.removed]} setOpen={(to) => nav({ to: "/list/$id", params: { id: to }, search: true } as never)} /></div>;
}

// ---------- packs ----------
type AllPacks = { packs: StaffPack[]; tiers: Tiers };
/** the pencil on a tier's colored bar; its blurred shadow keeps it visible on light colors */
export function TierTool({ tier, list }: { tier: Tier; list: Mode }) {
  const [open, setOpen] = useState(false), [data, near] = useNear<AllPacks>("adGetPacks");
  return (
    <>
      <div className="h-8 w-8 relative inline-block transition-transform align-middle">
        <div className="absolute text-black blur-sm z-0" aria-hidden="true"><Pencil className="h-8 w-8" /></div>
        <div className="relative z-10"><Tool icon={Pencil} label={"Edit " + tier.name} className="absolute top-0 left-0 h-8 w-8 hover:text-secondary-light transition-colors cursor-pointer" onNear={near} onOpen={() => { near(); setOpen(true); }} /></div>
      </div>
      {data && <EditTier key={tier.id + tier.name + tier.color + tier.placement} open={open} onOpenChange={setOpen} tier={tier} list={list} tiers={data.tiers} />}
    </>
  );
}
export function NewTierTool({ list }: { list: Mode }) {
  const [open, setOpen] = useState(false);
  return <><Button type="button" onClick={() => setOpen(true)}><Plus className="mr-2" />Create pack tier</Button><NewTier key={list} open={open} onOpenChange={setOpen} list={list} /></>;
}
export function PackTool({ name, tier, list }: { name: string; tier: Pick<Tier, "id" | "name" | "color">; list: Mode }) {
  const [open, setOpen] = useState(false), [data, near] = useNear<AllPacks>("adGetPacks"), pack = data?.packs.find((p) => p.name === name);
  return <><Tool icon={Pencil} label="Edit pack" className={cn("h-8 w-8", HOVER)} onNear={near} onOpen={() => { near(); setOpen(true); }} />{pack && <PackSheet key={JSON.stringify(pack)} open={open} onOpenChange={setOpen} pack={pack} tiers={data!.tiers} tier={tier} list={list} />}</>;
}

// ---------- clans ----------
const useClan = (tag: string): [Clan | undefined, () => void] => { const [data, near] = useNear<{ clans: Clan[] }>("adGetClans"); return [data?.clans.find((c) => c.tag.toLowerCase() === tag.toLowerCase()), near]; };
export function ClanTool({ tag }: { tag: string }) {
  const [open, setOpen] = useState(false), [clan, near] = useClan(tag), nav = useNavigate();
  return (
    <>
      <Tool icon={Pencil} label="Edit clan" className="size-7 text-secondary-foreground hover:text-secondary-light cursor-pointer transition-colors" onNear={near} onOpen={() => { near(); setOpen(true); }} />
      <EditClan onPage clan={clan} open={open && !!clan} onOpenChange={setOpen} onSaved={(now) => { if (now !== tag) nav({ to: "/profile/clan/$tag", params: { tag: now }, search: true, replace: true } as never); }} onDeleted={() => nav({ to: "/staff/clans" })} />
    </>
  );
}
export function MemberTool({ tag, name, onOpen }: { tag: string; name: string; onOpen: () => void }) {
  const [, near] = useClan(tag);
  return <Tool icon={Pencil} label={"Edit " + name} className="h-5 w-5 ml-2 text-secondary-foreground hover:text-secondary-light cursor-pointer transition-colors" onNear={near} onOpen={onOpen} />;
}
/** the pencil's window: outside of the member's link, or a click in the window would open the profile */
export function MemberWindow({ tag, name, onClose }: { tag: string; /** whose window is open */ name: string | null; onClose: () => void }) {
  const last = useRef(name || ""), clan = useStaff<{ clans: Clan[] }>("adGetClans").data?.clans.find((c) => c.tag.toLowerCase() === tag.toLowerCase());
  if (name) last.current = name;
  const member = clan?.members.find((m) => m.name.toLowerCase() === last.current.toLowerCase());
  return clan && member ? <EditMember onPage key={member.name} open={!!name} onOpenChange={(o) => { if (!o) onClose(); }} clan={clan} member={member} /> : null;
}
export function AddMemberTool({ tag }: { tag: string }) {
  const [open, setOpen] = useState(false), [clan, near] = useClan(tag);
  return (
    <>
      <button type="button" onPointerEnter={near} onClick={() => { near(); setOpen(true); }} className="self-center w-fit p-2 rounded-md my-1 mb-4 flex gap-x-2 items-center transition-colors cursor-pointer bg-background-lighttransparent hover:bg-secondary-light outline-dotted outline-neutral-700">
        <Plus className="self-center" /><p className="text-start">Add member...</p>
      </button>
      {clan && <AddMember onPage open={open} onOpenChange={setOpen} clan={clan} />}
    </>
  );
}

// ---------- players ----------
/** the row of icons under a player's name */
export function UserTools({ name }: { name: string }) {
  const may = usePageScope(), [open, setOpen] = useState<"" | "info" | "edit" | "bans">(""), nav = useNavigate(), stats = may("submission_see_other_reviewer_statistics") && may("submission_see_statistics"), icon = "h-7 w-7 text-secondary-foreground hover:text-secondary-light cursor-pointer transition-colors";
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 mb-2">
      {may("user_modify") && <><Tip text="User information"><Tool icon={Info} label="User information" className={icon} onOpen={() => setOpen("info")} /></Tip><Tip text="Edit user"><Tool icon={Pencil} label="Edit user" className={icon} onOpen={() => setOpen("edit")} /></Tip></>}
      {may("user_ban") && <Tip text="Ban user"><Tool icon={Gavel} label="Ban user" className={icon} onOpen={() => setOpen("bans")} /></Tip>}
      {stats && <Tip text="Reviewer statistics"><Link to="/staff/stats/$id" params={{ id: name }} search={keepList} aria-label="Reviewer statistics"><ChartColumn className={icon} /></Link></Tip>}
      {open === "info" && <Information name={name} onClose={() => setOpen("")} />}
      <EditUser onPage name={open === "edit" ? name : null} onClose={() => setOpen("")} onRenamed={(now) => nav({ to: "/profile/user/$name", params: { name: now }, search: true, replace: true } as never)} />
      {open === "bans" && <Bans name={name} onClose={() => setOpen("")} />}
    </div>
  );
}
/** in a player's Badges window: give or take back the chosen badge */
export function BadgeTools({ name, badge, busy, onDone }: { name: string; badge: Badge; busy?: boolean; onDone: () => void }) {
  const grant = useStaffSave<Record<string, unknown>>("adBadgeSave", { loading: "Granting badge...", error: "Failed to grant badge: ", success: "Granted badge successfully." }, onDone), revoke = useStaffSave<Record<string, unknown>>("adBadgeDel", { loading: "Revoking badge...", error: "Failed to revoke badge: ", success: "Revoked badge successfully." }, onDone), off = busy || grant.isPending || revoke.isPending;
  const v = { name, code: badge.code.split(":")[0], tier: badge.tier };
  return (
    <div className="flex gap-2 ">
      <Button type="button" disabled={off} variant="confirm" onClick={() => grant.mutate({ ...v, keep: true })}>Grant badge</Button>
      <Button type="button" disabled={off} variant="destructive" onClick={() => revoke.mutate({ ...v, given: true })}>Revoke badge</Button>
    </div>
  );
}

// ---------- the Bounty Board ----------
type AllBounties = { bounties: StaffBounty[] };
export function PostBountyTool({ list }: { list: Mode }) {
  const [open, setOpen] = useState(false);
  return <><Button type="button" onClick={() => setOpen(true)}><Plus className="mr-2" />Post bounty</Button><BountySheet key={list} open={open} onOpenChange={setOpen} list={list} /></>;
}
export function EditBountyTool({ id, list }: { id: string; list: Mode }) {
  const [open, setOpen] = useState(false), b = useStaff<AllBounties>("adGetBounties").data?.bounties.find((x) => x.id === id), nav = useNavigate();
  return <><Tool icon={Pencil} label="Edit bounty" className={cn("size-8", HOVER)} onOpen={() => setOpen(true)} />{b && <BountySheet key={JSON.stringify(b)} open={open} onOpenChange={setOpen} bounty={b} list={list} onDeleted={() => nav({ to: "/games/bounty-board", search: true, replace: true } as never)} />}</>;
}
export function SyncBountyTool({ id }: { id: string }) {
  const sync = useStaffSave<{ id: string }>("adBountySync", { loading: "Syncing bounty completions...", error: "Failed to sync completions: ", success: "Bounty completions synced successfully" });
  return <Button type="button" disabled={sync.isPending} className="flex items-center gap-2 w-fit" onClick={() => sync.mutate({ id })}><RefreshCcw /> Sync completions</Button>;
}
/** a goal that only the staff see */
export function HiddenGoal({ id }: { id: string }) {
  const b = useStaff<AllBounties>("adGetBounties").data?.bounties.find((x) => x.id === id);
  return b?.target ? <BountyGoal goal={b.target} n={b.completions} /> : null;
}
export const BountyGoal = ({ goal, n }: { goal: number; n: number }) => <><p>This bounty will be closed after {goal} people have completed it.</p><ProgressBar height={20} value={n} max={goal} text={n + "/" + goal + " completions"} /></>;
