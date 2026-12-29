import { get, type Badge, type Level } from "./api";
import { relative } from "./time";

export type Bounty = { id: string; kind: "bounty" | "weekly" | "monthly" | "event"; difficulty: "easy" | "medium" | "hard"; level: Level; goal: number; /** false: only the staff see the goal */ is_target_public?: boolean; reward: string | null; ends_at: string | null; added_at: string | null; posted_by: string | null; completions: { name: string; featured_badge?: Badge | null; country: string; achieved_at: string | null; video_url: string | null }[] };

/** the bounties on one list; like AREDL, ?list=platformer has the ones on platformer levels */
export const bountiesOn = async (list?: string) => (await get<Bounty[]>("/bounties").catch(() => [] as Bounty[])).filter((b) => !!b.level.platformer === (list === "platformer"));

export const KIND = { bounty: "Bounty", weekly: "Weekly", monthly: "Monthly", event: "Event" } as const;
export const isLive = (b: Bounty) => !b.ends_at || new Date(b.ends_at).getTime() > Date.now();
export const endsIn = (iso: string) => "Ends " + relative(new Date(iso).getTime());
/** "#5", or "Legacy" / "Pending" for a level without a place */
export const placeOf = (l: Level) => (l.position ? "#" + l.position : l.legacy ? "Legacy" : "Pending");

const ORDER = { event: 0, weekly: 1, monthly: 2, bounty: 3 };
/** AREDL's order: running ones first (event, weekly, monthly, bounty, then the newest), ended ones by when they ended */
export const byDefault = (a: Bounty, b: Bounty) => Number(isLive(b)) - Number(isLive(a))
  || (isLive(a) ? ORDER[a.kind] - ORDER[b.kind] || (b.added_at || "").localeCompare(a.added_at || "") : (b.ends_at || "").localeCompare(a.ends_at || ""));
