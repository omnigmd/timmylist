// Where the levels stood at any time, replayed from the changelog the way the site's time machine does it (app/src/lib/timeMachine.ts).
// AREDL's badges need it: a level counts with the position it had when you completed it, or with the one it has now if that is higher.
import { isPlat, lower } from "./data.js";

const key = (s) => lower(s).trim(), day = (d) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(d || "")); return m ? Date.UTC(+m[3], +m[1] - 1, +m[2]) : NaN; };
const isIn = (c) => c.k === "placed" || c.k === "unlegacy", isOut = (c) => c.k === "removed" || c.k === "legacy";

/** [{ t: day, key: the level, c: the entry, after: the list after it }], oldest first */
function steps(levels, changelog, plat) {
  const mine = levels.filter((l) => isPlat(l) === plat), byId = new Map(mine.map((l) => [String(l.id), key(l.name)])), known = new Set(byId.values()), renamed = new Map();
  const today = mine.filter((l) => l.rank > 0).sort((a, b) => a.rank - b.rank).map((l) => key(l.name));
  for (const c of changelog) { const k = byId.get(String(c.id)); if (k) renamed.set(key(c.n), k); }
  const keyOf = (c) => byId.get(String(c.id)) || (known.has(key(c.n)) ? key(c.n) : renamed.get(key(c.n)) || key(c.n)), modes = new Map(levels.map((l) => [String(l.id), isPlat(l)]));
  const all = changelog.map((c, i) => ({ c, i, t: day(c.d), key: keyOf(c) })).filter((x) => !!(x.c.plat || modes.get(String(x.c.id))) === plat && !Number.isNaN(x.t)).sort((a, b) => a.t - b.t || a.i - b.i);
  const on = new Set(), seq = all.filter((x, i) => { // entries that were logged twice don't count
    if (isOut(x.c) && today.includes(x.key) && !all.slice(i + 1).some((y) => y.key === x.key && isIn(y.c))) return false;
    if (isIn(x.c)) { if (on.has(x.key)) return false; on.add(x.key); }
    if (isOut(x.c)) on.delete(x.key);
    return true;
  });
  // the first day fills the whole list at once; a level without a placement has been there from the start
  const opening = seq.filter((x) => x.t === seq[0].t && isIn(x.c)).sort((a, b) => (a.c.to || 1e9) - (b.c.to || 1e9)), out = [];
  let order = today.filter((k) => !all.some((x) => x.key === k && isIn(x.c)));
  for (const x of [...opening, ...seq.filter((y) => !opening.includes(y))]) {
    order = order.slice(); const i = order.indexOf(x.key); if (i >= 0) order.splice(i, 1);
    if (!isOut(x.c) && (i >= 0 || isIn(x.c))) order.splice(Math.max(0, Math.min(order.length, (x.c.to || order.length + 1) - 1)), 0, x.key);
    out.push({ t: x.t, key: x.key, c: x.c, after: order });
  }
  if (out.length) out[out.length - 1].after = today;
  return out;
}

/** (level, time) => the position it had then; for a level that wasn't placed yet the first one it got; 0 when there is none (it was in the legacy list) */
export function positions(levels, changelog) {
  const made = {}, memo = new Map(), of = (plat) => (made[plat] = made[plat] || steps(levels, changelog, plat));
  return (l, at) => {
    if (!(at > 0)) return 0;
    const id = l.id + "@" + Math.floor(at / 864e5); if (memo.has(id)) return memo.get(id);
    const S = of(isPlat(l)), k = key(l.name); if (!S.length) return l.rank || 0;
    const past = S.filter((s) => s.t <= at), last = past[past.length - 1], now = last ? last.after.indexOf(k) + 1 : 0;
    const gone = past.some((s) => s.key === k && isIn(s.c)) || !S.some((s) => s.key === k && isIn(s.c)), next = now || gone ? null : S.slice(past.length).find((s) => s.after.includes(k));
    const p = now || (next ? next.after.indexOf(k) + 1 : 0); memo.set(id, p); return p;
  };
}
