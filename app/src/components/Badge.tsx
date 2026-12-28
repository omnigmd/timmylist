// AREDL's badge picture (BadgeIcon) and badge card (BadgeInfo): the picture, the title and what it's for
import { cn } from "../lib/cn";
import type { Badge } from "../lib/api";

export const unlockedOn = (b: Badge) => (b.unlocked_at ? "Unlocked on " + new Date(b.unlocked_at).toLocaleDateString() : "Unlocked");

export function BadgeIcon({ badge, title, className }: { badge: Badge; title?: string; className?: string }) {
  return (
    <svg role={title ? "img" : undefined} aria-label={title} viewBox="0 0 125 125" className={cn("block", className)}>
      <image href={badge.icon} width="125" height="125" />
    </svg>
  );
}

export function BadgeInfo({ badge, selected, onClick, showStatus = true }: { badge: Badge; selected?: boolean; onClick?: () => void; showStatus?: boolean }) {
  const locked = showStatus && !badge.unlocked;
  return (
    <button type="button" className={cn("flex text-left p-2 rounded-xl w-full", onClick && "hover:bg-background-dark cursor-pointer transition-colors", locked && "text-secondary-light")} onClick={onClick}>
      <div className="relative size-14">
        <BadgeIcon badge={badge} title={badge.title} className={cn("absolute top-0 left-0 size-14 overflow-hidden", locked && "grayscale brightness-50", selected && "scale-120")} />
      </div>
      <div className="ml-2">
        <p className="text-sm font-medium">{badge.title}</p>
        <p className="text-xs">{badge.description}</p>
        {showStatus && <p className="text-xs italic text-secondary-light">{badge.unlocked ? unlockedOn(badge) : "Locked"}</p>}
      </div>
    </button>
  );
}
