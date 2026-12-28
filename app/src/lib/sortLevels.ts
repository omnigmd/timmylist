import type { Level } from "./api";
import { NLW_ESTIMATES } from "./nlw";

// AREDL's sort orders (util/levels.ts). Rank: the main list, then legacy (by its place on the Insane Demon List when it has one),
// then pending levels by their tier or estimated placement and name.
export type LevelSort = "rank" | "enjoyment" | "records" | "creation_date";
/** idl: the level's place on the Insane Demon List, -1 without one */
type Ranked = Level & { idl?: number };

const tierOrder = (l: Level) => { const i = NLW_ESTIMATES.indexOf(l.nlw_tier ?? l.nlw_tier_estimate ?? ""); return i < 0 ? NLW_ESTIMATES.length : i; };
function byRank(a: Ranked, b: Ranked) {
  const pa = !!a.position || !!a.legacy, pb = !!b.position || !!b.legacy, ia = a.idl ?? -1, ib = b.idl ?? -1;
  if (pa !== pb) return pa ? -1 : 1;
  if (!pa) return tierOrder(a) - tierOrder(b) || a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  if (a.legacy && b.legacy) return ia !== -1 && ib !== -1 ? ia - ib : ia !== -1 ? -1 : ib !== -1 ? 1 : 0;
  return (a.position ?? 1e9) - (b.position ?? 1e9);
}
function byEnjoyment(a: Level, b: Level) { const x = a.edel_enjoyment, y = b.edel_enjoyment; return !!x !== !!y ? (x ? -1 : 1) : x && y ? y - x : 0; }

export function sortLevels(a: Ranked, b: Ranked, sort: LevelSort = "rank", reverse = false): number {
  let n = 0;
  switch (sort) {
    case "rank": n = byRank(a, b); break;
    case "enjoyment": n = byEnjoyment(a, b); break;
    case "records": n = (b.records_count ?? 0) - (a.records_count ?? 0); break;
    case "creation_date": n = (b.level_id ?? 0) - (a.level_id ?? 0);
  }
  return reverse ? -n : n;
}
