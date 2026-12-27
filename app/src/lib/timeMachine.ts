import type { Change, Level } from "./api";

// AREDL's time machine: the list as it stood at a past date. Start from today's order and undo every
// changelog entry made after that day (newest first): a placement is taken back out, a raise or lowering
// goes back to where it came from, and a removed level is put back.
const day = (d: string | null) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(d || ""); return m ? Date.UTC(+m[3], +m[1] - 1, +m[2]) : NaN; };
export function earliest(changes: Change[]) { const t = changes.map((c) => day(c.date)).filter((x) => !Number.isNaN(x)); return t.length ? new Date(Math.min(...t)) : null; }
export function listAt(levels: Level[], changes: Change[], at: Date): Level[] {
  const target = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
  const first = earliest(changes);
  if (first && target < first.getTime()) return []; // before the list existed there were no levels
  const out: Level[] = [];
  for (const plat of [false, true]) {
    const arr: Level[] = levels.filter((l) => !!l.platformer === plat && l.position).sort((a, b) => (a.position || 0) - (b.position || 0));
    const byId = new Map(levels.map((l) => [String(l.id), l]));
    for (const c of changes) {
      if (!!c.platformer !== plat || !(day(c.date) > target)) continue;
      const id = String(c.level.id), i = arr.findIndex((l) => String(l.id) === id);
      const ins = (pos: number | null, l: Level) => arr.splice(Math.max(0, Math.min(arr.length, (pos || arr.length + 1) - 1)), 0, l);
      if (c.kind === "placed" || c.kind === "unlegacy") { if (i >= 0) arr.splice(i, 1); }
      else if (c.kind === "removed" || c.kind === "legacy") { if (i < 0) ins(c.from, byId.get(id) || ({ id: c.level.id ?? id, name: c.level.name || "?", position: null, points: 0, pending: false, platformer: plat, level_id: null, verifier: null, publisher: null, creators: [], tags: [], song: { name: null, newgrounds_id: null, url: null }, thumbnail: null, url: "" } as Level)); }
      else if (i >= 0) { const [l] = arr.splice(i, 1); ins(c.from, l); }
    }
    arr.forEach((l, k) => out.push({ ...l, position: k + 1, legacy: false }));
    // levels that were already on the legacy list that day
    for (const l of levels) if (!!l.platformer === plat && l.legacy && !arr.includes(l) && changes.some((c) => c.kind === "legacy" && String(c.level.id) === String(l.id) && day(c.date) <= target)) out.push(l);
  }
  return out;
}
