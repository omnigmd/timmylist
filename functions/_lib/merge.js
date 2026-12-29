// Merge requests: one player's name (the "secondary user", usually a placeholder) is folded into an account (the
// "primary user"). Same rules as AREDL: the primary user is kept, the secondary user's data moves over, and where both
// have the same thing the primary user's stays.
import { ptsOf } from "./data.js";
const low = (s) => String(s == null ? "" : s).trim().toLowerCase();
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const nm = (c) => (typeof c === "string" ? c : (c && (c.name || c.user)) || "");
const arr = (v) => (Array.isArray(v) ? v : []);
const okV = (u) => /^https?:\/\//.test(u || "");
const isPlat = (l) => /plat/i.test(String(l.mode || ""));

// What AREDL's review screen shows for a player: points, ranks, and the levels they verified, published or created.
export function mergeSummary(M, tbl, name) {
  const k = low(name), cl = arr(M.clans).find((c) => arr(c.members).some((m) => low(nm(m)) === k));
  const tag = (l) => ({ id: l.id, name: l.name });
  const side = (plat) => {
    const by = new Map(), mine = M.LEVELS.filter((l) => isPlat(l) === plat);
    for (const r of M.ALL || M.BASE) {
      const l = M.lvById.get(r.lvl); if (!l || isPlat(l) !== plat) continue;
      const u = low(r.user); if (u !== k && M.bans && M.bans[u]) continue; // other banned players don't take a rank
      let s = by.get(u); if (!s) by.set(u, s = { u, d: new Set(), lp: 0 });
      if (s.d.has(l.id)) continue; s.d.add(l.id); if (l.rank > 0) s.lp += ptsOf(tbl, l.rank) / 10;
    }
    for (const s of by.values()) {
      s.pp = 0;
      for (const p of M.packs) { const ls = p.levels.map((i) => M.lvById.get(i)).filter(Boolean); if (ls.length && ls.every((l) => s.d.has(l.id))) s.pp += ls.reduce((a, l) => a + (l.rank > 0 ? ptsOf(tbl, l.rank) / 10 : 0), 0) / 2; }
      s.t = r2(s.lp + s.pp); s.n = s.d.size;
    }
    const me = by.get(k), all = [...by.values()], place = (f) => (me ? all.filter((s) => f(s) > f(me)).length + 1 : null);
    return { points: me ? me.t : 0, rank: place((s) => s.t), levelPoints: me ? r2(me.lp) : 0, levelRank: place((s) => r2(s.lp)), count: me ? me.n : 0, countRank: place((s) => s.n),
      verified: mine.filter((l) => low(l.verifier) === k).map(tag), published: mine.filter((l) => low(l.publisher) === k).map(tag), created: mine.filter((l) => arr(l.creators).some((c) => low(nm(c)) === k)).map(tag) };
  };
  return { name, cc: (M.players[k] || {}).cc || "", clan: cl ? String(cl.tag || "") : "", classic: side(false), platformer: side(true) };
}

// Everything that has to be written to fold `from` into `to`: a list of [document, [[field path, value], ...]].
// rename: the same move for changing a player's name; `to` is then a name nobody has (or the same name in other capitals).
// (undefined as a value removes the field.) Nothing is read or written here, so it can be tested on its own.
export function planMerge({ M, docs, from, to, by, now, newId, rename }) {
  const f = low(from), t = low(to), W = [], moved = { records: 0, levels: 0 };
  const same = f === t; // only the capitals change
  if (!f || !t || (same && !(rename && from !== to))) return { writes: W, moved };
  // records: the same add / remove entries the staff panel saves
  const mine = new Map((same ? [] : M.ALL || M.BASE).filter((r) => low(r.user) === t).map((r) => [r.lvl, r]));
  for (const r of (M.ALL || M.BASE).filter((x) => low(x.user) === f)) {
    const have = mine.get(r.lvl);
    if (!have || (!okV(have.video) && okV(r.video))) {
      const e = [[["lvl"], r.lvl], [["user"], to], [["video"], okV(r.video) ? r.video : ""], [["ts"], now + 1], [["by"], by], [["mg"], from], ...(r.dev === "Mobile" ? [[["dev"], "Mobile"]] : []), ...(+r.ct > 0 ? [[["ct"], +r.ct]] : []), ...(r.cv === false ? [[["cv"], false]] : []), ...(r.hv ? [[["hv"], true]] : [])];
      if (!have) e.push(+r.at > 0 ? [["at"], +r.at] : [["nd"], true]); // nd: the date isn't known, don't use today's
      W.push(["approved/" + newId(), e]); mine.set(r.lvl, r);
    }
    W.push(["approved/" + newId(), [[["rm"], true], [["lvl"], r.lvl], [["user"], r.user], [["ts"], now], [["by"], by], [["mg"], to]]]);
    moved.records++;
  }
  // levels they verified, published or created
  const L = [];
  for (const l of M.LEVELS) {
    const p = {};
    if (low(l.verifier) === f) p.verifier = to;
    if (low(l.publisher) === f) p.publisher = to;
    if (arr(l.creators).some((c) => low(nm(c)) === f)) {
      const has = !same && l.creators.some((c) => low(nm(c)) === t);
      p.creators = l.creators.filter((c) => !(has && low(nm(c)) === f)).map((c) => (low(nm(c)) !== f ? c : typeof c === "string" ? to : Object.assign({}, c, c.name != null ? { name: to } : { user: to })));
    }
    if (!Object.keys(p).length) continue; moved.levels++;
    const k = String(l._k), at = docs.levels && docs.levels.added && docs.levels.added[k] ? "added" : "patch";
    for (const x of Object.keys(p)) L.push([[at, k, x], p[x]]);
  }
  if (L.length) W.push(["approved/cfg_levels", [[["cfg"], "levels"], ...L, [["ts"], now]]]);
  // a placeholder made by the staff: the new name keeps it, a merge ends it
  if (M.people && M.people[f]) W.push(["approved/cfg_people", [...(rename ? [[["names", t], Object.assign({}, M.people[f], { n: to })]] : []), ...(same ? [] : [[["names", f], undefined]]), [["ts"], now]]]);
  // upcoming levels
  const soon = arr(docs.soon && docs.soon.soon);
  if (soon.some((x) => x && low(x.by) === f)) W.push(["approved/cfg_soon", [[["soon"], soon.map((x) => (x && low(x.by) === f ? Object.assign({}, x, { by: to }) : x))], [["ts"], now]]]);
  // country and flag, unless the account has its own
  const pl = (docs.players && docs.players.players) || {};
  if (pl[f] && !same) W.push(["approved/cfg_players", [...(pl[t] ? [] : [[["players", t], pl[f]]]), [["players", f], undefined], [["ts"], now]]]);
  // badges given by the staff: the higher one stays
  const g = (docs.badges && docs.badges.grants) || {};
  if (g[f] && !same) {
    const e = [];
    for (const k of Object.keys(g[f])) { const o = (g[t] || {})[k]; if (!o || (+g[f][k].i || 0) > (+o.i || 0)) e.push([["grants", t, k], g[f][k]]); }
    W.push(["approved/cfg_badges", [...e, [["grants", f], undefined], [["ts"], now]]]);
  }
  // clans: the account takes the place, unless it is already in a clan
  const cl = arr(docs.clans && docs.clans.clans).filter((c) => c && typeof c === "object");
  const has = (c, n) => arr(c.members).some((m) => low(nm(m)) === n) || low(c.leader) === n || arr(c.vice).some((m) => low(nm(m)) === n);
  const asked = (c) => !!rename && arr(c.inv).some((m) => low(nm(m)) === f); // invitations follow a rename
  if (cl.some((c) => has(c, f) || asked(c))) {
    const taken = !same && cl.some((c) => has(c, t));
    const out = cl.map((x) => {
      let c = x;
      if (asked(c)) {
        c = Object.assign({}, c, { inv: c.inv.map((m) => (low(nm(m)) === f ? to : m)) });
        if (!same) for (const k of ["invt", "invb"]) if (c[k] && c[k][f] != null) { c[k] = Object.assign({}, c[k], { [t]: c[k][f] }); delete c[k][f]; }
      }
      if (!has(c, f)) return c;
      const n = Object.assign({}, c), sw = (list) => arr(list).filter((m) => !(taken && low(nm(m)) === f)).map((m) => (low(nm(m)) !== f ? m : typeof m === "string" ? to : Object.assign({}, m, { name: to })));
      n.members = sw(c.members); if (c.vice) n.vice = sw(c.vice);
      if (low(c.leader) === f) { n.leader = !taken || has(c, t) ? to : nm(arr(n.vice)[0]) || nm(n.members[0]) || c.leader; n.vice = arr(n.vice).filter((m) => low(nm(m)) !== low(n.leader)); }
      if (!same && c.joined && c.joined[f]) { n.joined = Object.assign({}, c.joined); if (!taken) n.joined[t] = c.joined[f]; delete n.joined[f]; }
      return n;
    });
    W.push(["approved/cfg_clans", [[["clans"], out], [["ts"], now]]]);
  }
  // the staff list on the home page
  const team = arr(docs.team && docs.team.team);
  if (team.some((r) => arr(r && r.names).some((n) => low(n) === f))) W.push(["approved/cfg_team", [[["team"], team.map((r) => Object.assign({}, r, { names: arr(r.names).map((n) => (low(n) === f ? to : n)).filter((n, i, a) => a.findIndex((x) => low(x) === low(n)) === i) }))], [["ts"], now]]]);
  // submissions still waiting under the old name
  for (const p of arr(docs.pending)) if (low(p.user) === f) W.push(["pending/" + p._id, [[["user"], to]]]);
  return { writes: W, moved };
}
