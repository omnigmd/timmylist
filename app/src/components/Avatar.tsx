// AREDL's UserProfilePicture: the round picture with the player's featured badge on its corner.
// Hovering the badge shows its card (title, what it's for), like AREDL's tooltip.
import { useState } from "react";
import clsx from "clsx";
import type { Badge } from "../lib/api";
import { AVATAR_DEFAULT, avatarUrl } from "../lib/avatar";

export function BadgeCard({ badge, showStatus = true, selected, onClick }: { badge: Badge; showStatus?: boolean; selected?: boolean; onClick?: () => void }) {
  const unlocked = !!badge.unlocked;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} className={clsx("flex text-left p-2 rounded-xl w-full", onClick && "hover:bg-background-dark cursor-pointer transition-colors", showStatus && !unlocked && "text-secondary-light")}>
      <div className="relative size-14 shrink-0">
        <img src={badge.icon} alt={badge.title} className={clsx("absolute top-0 left-0 size-14 overflow-hidden transition-transform", showStatus && !unlocked && "grayscale brightness-50", selected && "scale-120")} />
      </div>
      <div className="ml-2">
        <p className="text-sm font-medium">{badge.title}</p>
        <p className="text-xs">{badge.description}</p>
        {showStatus && <p className="text-xs italic text-secondary-light">{unlocked ? (badge.unlocked_at ? "Unlocked on " + new Date(badge.unlocked_at).toLocaleDateString("en-US") : "Unlocked") : "Locked"}</p>}
      </div>
    </Tag>
  );
}

export function Avatar({ name, badge, className, smallBadge, onBadgeClick, editEmpty }: { name: string; badge?: Badge | null; className?: string; smallBadge?: boolean; onBadgeClick?: () => void; editEmpty?: boolean }) {
  const [tip, setTip] = useState(false);
  return (
    <div className={clsx("relative inline-block shrink-0 overflow-visible", className)}>
      <img className="size-9 rounded-full w-full h-full object-cover" src={avatarUrl(name)} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = AVATAR_DEFAULT; }} alt="Avatar" />
      {badge && (
        <button
          type="button"
          aria-label={badge.title}
          onMouseEnter={() => setTip(true)}
          onMouseLeave={() => setTip(false)}
          onFocus={() => setTip(true)}
          onBlur={() => setTip(false)}
          onClick={(e) => { if (onBadgeClick) { e.preventDefault(); e.stopPropagation(); onBadgeClick(); } }}
          className={clsx("absolute z-20 rounded-full object-cover p-0 border-0 bg-transparent", smallBadge ? "-bottom-2/10 -right-2/10 size-3/5" : "-bottom-3/10 -right-3/10 size-4/5", onBadgeClick && "cursor-pointer hover:scale-110 transition-transform")}
        >
          <img src={badge.icon} alt="" className="block h-full w-full" />
          {tip && (
            <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 z-50 w-80 rounded-md border bg-background-light shadow-lg text-left pointer-events-none [&_span]:text-inherit" role="tooltip">
              <BadgeCard badge={badge} showStatus={false} />
            </span>
          )}
        </button>
      )}
      {!badge && editEmpty && (
        // AREDL: on your own profile with no featured badge, an edit button sits where the badge goes
        <button type="button" aria-label="No badge selected" data-state="closed" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onBadgeClick?.(); }} className="absolute z-20 rounded-full object-cover p-0 border-0 bg-transparent -bottom-2/10 -right-2/10 size-3/5 cursor-pointer hover:scale-110 transition-transform">
          <img src="/assets/badge-icons/edit.webp" alt="" className="h-full w-full object-cover" />
        </button>
      )}
    </div>
  );
}
