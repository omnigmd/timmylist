// AREDL's Tags component and everything it is used for on the staff pages (levels, users, clans, roles, permissions, statuses,
// time zones ...): small labels side by side, which can be links, have an x to take them out and a pencil or plus to edit them.
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { CirclePlus, Pencil, X } from "lucide-react";
import { cn } from "../../lib/cn";
import { levelPrefix } from "../../lib/api";
import { keepList } from "../../lib/url";
import { Tip } from "../SettingsDialog";
import type { ClanRef, LevelTag, Role, StaffLevel, StaffUser, SubStatus, Zone } from "../../lib/staff";

export type ChipProps<T> = {
  items?: T[] | null; /** one label instead of a list (its edit button is a pencil instead of a plus) */ item?: T | null;
  link?: (x: T) => LinkProps | null; onClick?: (x: T) => void; onRemove?: (x: T) => void; onEdit?: () => void;
  className?: string | ((x: T) => string); style?: CSSProperties | ((x: T) => CSSProperties);
  disableClick?: boolean; placeholder?: ReactNode; editable?: boolean; highContrast?: boolean;
};
const EDIT = "h-5 w-5 cursor-pointer text-secondary-foreground hover:text-secondary-light transition-colors";

export function Chips<T>({ items, item, idOf, text, hint, link, onClick, onRemove, onEdit, className, style, disableClick, placeholder, editable = false, highContrast = false }: ChipProps<T> & { idOf: (x: T) => string | number; text: (x: T) => ReactNode; /** what its tooltip says */ hint?: (x: T) => string }) {
  const chip = (x: T) => {
    const to = link?.(x), says = hint?.(x);
    const box = (
      <div
        className={cn("group rounded-sm px-1 text-secondary-light bg-background-light", highContrast && "text-white border-secondary-light", (onClick || link) && !disableClick && "cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors", onRemove && "flex gap-1 items-center", typeof className === "function" ? className(x) : className)}
        style={typeof style === "function" ? style(x) : style}
        {...(onClick ? { role: "button", tabIndex: 0, onClick: (e: React.MouseEvent) => { if (!disableClick) { e.stopPropagation(); onClick(x); } }, onKeyDown: (e: React.KeyboardEvent) => { if (!disableClick && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); onClick(x); } } } : {})}
      >
        {onRemove && <X role="button" aria-label="Remove" className="h-4 w-4 rounded-full p-px hover:text-black hover:bg-secondary-foreground transition-colors cursor-pointer" onClick={(e) => { e.stopPropagation(); onRemove(x); }} />}
        <p>{text(x)}</p>
      </div>
    );
    const whole = to && !disableClick && !onRemove ? <Link preload="intent" preloadDelay={400} {...to}>{box}</Link> : box;
    return <Fragment key={idOf(x)}>{says ? <Tip text={says}>{whole}</Tip> : whole}</Fragment>;
  };
  return (
    <div className={cn("inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp] ")}>
      {item == null ? (items?.length ? items.map(chip) : <p className={cn("text-secondary-foreground")}>{placeholder ?? "None"}</p>) : chip(item)}
      {editable && onEdit && (items ? <CirclePlus role="button" aria-label="Add" onClick={onEdit} className={EDIT} /> : item ? <Pencil role="button" aria-label="Edit" onClick={onEdit} className={EDIT} /> : null)}
    </div>
  );
}

export const STATUS = {
  Pending: "bg-pending-transparent text-pending-light border-pending ",
  Claimed: "bg-claimed-transparent text-claimed-light border-claimed",
  Confirm: "bg-confirm-transparent text-confirm-light border-confirm",
  Destructive: "bg-destructive-transparent text-destructive-light border-destructive",
  Purple: "bg-purple-transparent text-purple-light border-purple",
  Gray: "bg-gray-500/20 text-gray-500 border-gray-500",
  Cyan: "bg-cyan-transparent text-cyan-light border-cyan",
};
/** "UnderReview" -> "Under Review", "user_ban" -> "User Ban" */
export const words = (s: string) => s.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/(^|\s)([a-z])/g, (_, a, b) => a + b.toUpperCase());

/** names of players: "omni", or "omni (Peedinmynockets)" with showFullName when their account has another name */
export const UserTags = ({ showFullName, ...p }: ChipProps<StaffUser> & { showFullName?: boolean }) => (
  <Chips idOf={(u) => u.name} text={(u) => (showFullName && u.username && u.username !== u.name ? u.name + " (" + u.username + ")" : u.name || "Unknown User")} link={(u) => ({ to: "/profile/user/$name", params: { name: u.name }, search: keepList })} {...p} />
);
export const ClanTags = ({ showFullName, ...p }: ChipProps<ClanRef> & { showFullName?: boolean }) => (
  <Chips idOf={(c) => c.id} text={(c) => (c?.tag ? "[" + c.tag + "]" + (showFullName ? " " + c.name : "") : "Unknown Clan")} link={(c) => ({ to: "/profile/clan/$tag", params: { tag: c.tag }, search: keepList })} {...p} />
);
export const LevelTags = ({ showPosition, ...p }: ChipProps<StaffLevel> & { showPosition?: boolean }) => (
  <Chips idOf={(l) => l.id} text={(l) => (showPosition || !l.position ? levelPrefix(l) + l.name : l.name)} link={(l) => (l.gone ? null : { to: "/list/$id", params: { id: String(l.id) }, search: (l.platformer ? { list: "platformer" } : {}) as never })} {...p} />
);
const SUB: Record<string, string> = { Pending: STATUS.Pending, Claimed: STATUS.Claimed, UnderConsideration: STATUS.Claimed, CopyReview: STATUS.Cyan, Denied: STATUS.Destructive, Accepted: STATUS.Confirm, UnderReview: STATUS.Purple };
export const StatusTag = ({ className, ...p }: ChipProps<SubStatus>) => <Chips idOf={(s) => s} text={words} className={(s) => cn("px-2 py-1 font-medium", SUB[s] || STATUS.Gray, className as string)} {...p} />;
const SHIFT: Record<string, string> = { Running: STATUS.Pending, Completed: STATUS.Confirm, Expired: STATUS.Destructive, Excused: STATUS.Claimed };
export const ShiftTag = ({ className, ...p }: ChipProps<string>) => <Chips idOf={(s) => s} text={words} className={(s) => cn("px-2 py-1 font-medium", SHIFT[s] || STATUS.Gray, className as string)} {...p} />;
export const ACCOUNT = ["NONE", "SEMI-UNRANKED", "UNRANKED", "BANNED", "REDACTED", "DELETED"];
const ACC = [STATUS.Confirm, STATUS.Claimed, STATUS.Claimed, STATUS.Destructive, STATUS.Gray, STATUS.Destructive];
export const AccountTag = ({ className, ...p }: ChipProps<number>) => <Chips idOf={(s) => s} text={(s) => ACCOUNT[s] || "UNKNOWN"} className={(s) => cn("px-2 py-1 font-medium", ACC[s] || STATUS.Gray, className as string)} {...p} />;
export const CopyTag = ({ className, ...p }: ChipProps<string>) => <Chips idOf={(s) => s} text={words} className={(s) => cn("px-2 py-1 font-medium uppercase", s === "Allowed" ? STATUS.Confirm : s === "Banned" ? STATUS.Destructive : STATUS.Gray, className as string)} {...p} />;
export const RoleTags = (p: ChipProps<Role>) => <Chips idOf={(r) => r.id} text={(r) => r.name} {...p} />;
export const PermissionTags = (p: ChipProps<string>) => <Chips idOf={(x) => x} text={words} {...p} />;
/** AREDL's level tags, with their description when you point at them */
export const LevelTagTags = ({ className, ...p }: ChipProps<LevelTag>) => (
  <Chips idOf={(t) => t.name} text={(t) => t.name} hint={(t) => t.description || "No description has been assigned to this tag yet."} {...p} className={cn("border border-secondary-light text-secondary-foreground clamp-[text-sm-lg-clamp] lg:text-md rounded-lg px-2 py-0.5", className as string)} />
);
export const ZoneTags = (p: ChipProps<Zone>) => <Chips idOf={(z) => z.name} text={(z) => z.alternativeName + " (" + z.name + ")"} {...p} />;
