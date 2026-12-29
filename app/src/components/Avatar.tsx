// AREDL's UserProfilePicture: the round picture with the player's featured badge on its corner.
// Hovering the badge shows its card (title, what it's for), like AREDL's tooltip.
import { cn } from "../lib/cn";
import { Tooltip } from "radix-ui";

const BADGE_TIP = "z-50 rounded-md border px-2 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 bg-background-light max-w-lg overflow-visible";
import { get, type Badge } from "../lib/api";
import { BadgeIcon, BadgeInfo } from "./Badge";
import { AVATAR_DEFAULT, avatarUrl } from "../lib/avatar";
import { useQuery } from "@tanstack/react-query";

/** Discord avatar decorations of players who linked Discord ({ lowercase name: picture }), loaded once for the whole site. */
export function useDecoration(name: string): string | null {
  const q = useQuery({
    queryKey: ["decorations"],
    queryFn: () => fetch("/api/v2/decorations").then((r) => (r.ok ? r.json() : {})) as Promise<Record<string, string>>,
    staleTime: 5 * 60 * 1000,
  });
  return (q.data && q.data[String(name).toLowerCase()]) || null;
}

export function Avatar({ name, src, badge, className, smallBadge, onBadgeClick, editEmpty }: { name: string; src?: string; badge?: Badge | null; className?: string; smallBadge?: boolean; onBadgeClick?: () => void; editEmpty?: boolean }) {
  const deco = useDecoration(name);
  return (
    <div className={cn("relative inline-block shrink-0 overflow-visible", className)}>
      <img alt="Avatar" className="size-9 rounded-full w-full h-full" referrerPolicy="no-referrer" src={src ?? avatarUrl(name)} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = AVATAR_DEFAULT; }} />
      {deco && <img alt="Discord Avatar Decoration" className="pointer-events-none absolute left-1/2 top-1/2 z-10 size-[120%] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain" src={deco} />}
      {badge && (
        // AREDL: a Radix tooltip to the right of the badge with its picture, name and what it's for
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <button
              type="button"
              aria-label={badge.title}
              onClick={(e) => { if (onBadgeClick) { e.preventDefault(); e.stopPropagation(); onBadgeClick(); } }}
              className={cn("absolute z-20 rounded-full object-cover p-0 border-0 bg-transparent", smallBadge ? "-bottom-2/10 -right-2/10 size-3/5" : "-bottom-3/10 -right-3/10 size-4/5", onBadgeClick && "cursor-pointer hover:scale-110 transition-transform")}
            >
              <BadgeIcon badge={badge} className="h-full w-full" />
            </button>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content side="right" sideOffset={4} className={BADGE_TIP}>
              <BadgeInfo badge={badge} showStatus={false} />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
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

/** The same picture for lists whose data doesn't say which badge a player picked: AREDL shows it there too */
export function PickedAvatar(p: { name: string; className?: string; smallBadge?: boolean }) {
  const q = useQuery({ queryKey: ["v2", "picked badges"], queryFn: () => get<Record<string, Badge>>("/featured"), staleTime: 60_000 });
  return <Avatar {...p} badge={q.data?.[p.name.toLowerCase()] ?? null} />;
}
