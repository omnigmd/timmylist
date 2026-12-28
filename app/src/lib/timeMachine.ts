import type { Change, Level } from "./api";

// AREDL's time machine: the list as it stood at a past date. The changelog is replayed from its first day, which first
// needs some tidying: entries are put in date order, a level is recognised by its ID or its name (IDs changed when a
// level was re-uploaded), and entries logged twice (a second placement, or the removal of a duplicate) are skipped.
const DAY = 86400000;
const day = (d: string | null) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(d || ""); return m ? Date.UTC(+m[3], +m[1] - 1, +m[2]) : NaN; };
const low = (s: string | null | undefined) => (s || "").trim().toLowerCase();
export function earliest(changes: Change[]) { const t = changes.map((c) => day(c.date)).filter((x) => !Number.isNaN(x)); return t.length ? new Date(Math.min(...t)) : null; }

/** the day platformer levels were added to the website */
export const PLATFORMER_SINCE = new Date(Date.UTC(2026, 11, 13));

export type Step = { c: Change; key: string; t: number; before: string[]; after: string[] };
/** Every change of one list (classic or platformer), oldest first, with the order of the list before and after it. */
export function timeline(levels: Level[], changes: Change[], platformer: boolean) {
  const mine = levels.filter((l) => !!l.platformer === platformer);
  const byId = new Map(mine.map((l) => [String(l.id), low(l.name)])), level = new Map(mine.map((l) => [low(l.name), l] as const).reverse());
  const today = mine.filter((l) => l.position).sort((a, b) => a.position! - b.position!).map((l) => low(l.name));
  const renamed = new Map<string, string>();
  for (const c of changes) { const k = byId.get(String(c.level.id)); if (k) renamed.set(low(c.level.name), k); }
  const keyOf = (c: Change) => { const n = low(c.level.name); return byId.get(String(c.level.id)) || (level.has(n) ? n : renamed.get(n) || n); };
  // the API lists the newest first; entries of one day keep the order they were made in
  const all = changes.map((c, i) => ({ c, i, t: day(c.date), key: keyOf(c) })).filter((x) => !!x.c.platformer === platformer && !Number.isNaN(x.t)).sort((a, b) => a.t - b.t || b.i - a.i);
  const isIn = (x: { c: Change }) => x.c.kind === "placed" || x.c.kind === "unlegacy", isOut = (x: { c: Change }) => x.c.kind === "removed" || x.c.kind === "legacy";
  const on = new Set<string>();
  const seq = all.filter((x, i) => {
    if (isOut(x) && today.includes(x.key) && !all.slice(i + 1).some((y) => y.key === x.key && isIn(y))) return false;
    if (isIn(x)) { if (on.has(x.key)) return false; on.add(x.key); }
    if (isOut(x)) on.delete(x.key);
    return true;
  });
  // the first day fills the whole list at once, so those placements go in from the top
  const t0 = seq[0]?.t, opening = seq.filter((x) => x.t === t0 && isIn(x)).sort((a, b) => (a.c.to || 1e9) - (b.c.to || 1e9));
  const steps: Step[] = [];
  // a level with no placement in the changelog has been there from the start
  let order = today.filter((k) => !all.some((x) => x.key === k && isIn(x)));
  for (const x of [...opening, ...seq.filter((y) => !opening.includes(y))]) {
    const before = order; order = order.slice();
    const i = order.indexOf(x.key); if (i >= 0) order.splice(i, 1);
    if (!isOut(x) && (i >= 0 || isIn(x))) order.splice(Math.max(0, Math.min(order.length, (x.c.to || order.length + 1) - 1)), 0, x.key);
    steps.push({ c: x.c, key: x.key, t: x.t, before, after: order });
  }
  return { steps, today, level };
}

export function listAt(levels: Level[], changes: Change[], at: Date): Level[] {
  const target = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
  const out: Level[] = [];
  for (const plat of [false, true]) {
    const { steps, today, level } = timeline(levels, changes, plat);
    if (steps.length && target < steps[0].t) continue; // before the list existed there were no levels
    const past = steps.filter((s) => s.t < target + DAY), last = past[past.length - 1];
    const order = !last || past.length === steps.length ? today : last.after;
    const nameOf = new Map(past.map((s) => [s.key, s.c.level.name || "?"]));
    order.forEach((k, i) => {
      const l = level.get(k) || ({ id: past.find((s) => s.key === k)?.c.level.id ?? k, name: nameOf.get(k) || k, points: 0, platformer: plat, level_id: null, verifier: null, publisher: null, creators: [], tags: [], song: { name: null, newgrounds_id: null, url: null }, thumbnail: null, url: "" } as unknown as Level);
      out.push({ ...l, position: i + 1, legacy: false, pending: false, upcoming: false });
    });
    // levels that were already on the legacy list that day
    for (const l of levels) if (!!l.platformer === plat && l.legacy && !order.includes(low(l.name)) && past.some((s) => s.c.kind === "legacy" && s.key === low(l.name))) out.push(l);
  }
  return out;
}
