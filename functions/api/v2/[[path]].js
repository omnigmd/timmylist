// The Timmylist public API (v2), modeled on AREDL's public API (api.aredl.net/v2/api).
// Read-only, no key needed, CORS open. Everything comes from the same list the site shows
// (the list the site ships with plus what staff saved online), looked at again once a minute (_lib/store.js).
//   GET /api/v2                      -> index of endpoints
//   GET /api/v2/health               -> { status, online, levels, records }
//   GET /api/v2/levels               -> every level (main list, then legacy, then pending)
//   GET /api/v2/levels/{id}          -> one level with its verification and records  (id = level ID or position, e.g. "#3")
//   GET /api/v2/levels/{id}/records  -> the records on one level
//   GET /api/v2/leaderboard          -> players ranked by points (?page, ?per_page, ?name_filter, ?country, ?list=platformer)
//   GET /api/v2/users/{name}         -> one player's profile, completed levels and ranks
//   GET /api/v2/countries            -> countries ranked by points
//   GET /api/v2/tags                 -> the level tags (?list=classic|platformer): name, description, category
//   GET /api/v2/packs                -> packs with their levels and bonus points
//   GET /api/v2/clans                -> clans with members and points
//   GET /api/v2/openapi.json         -> OpenAPI 3.1 description
//   GET /api/v2/docs                 -> the documentation page
import { loadModel, wantSince, loadPts, ptsOf, lower, ytId, countryName, isPlat, SITE } from "../../_lib/data.js";
import { common as badgeCommon, compute as badgeCompute, featured as badgeFeatured, allBadges } from "../../_lib/badges.js";
import { onRequestPost as social } from "../social.js";
import { TAGS } from "../../_lib/tags.js";
import { tierIn } from "../../_lib/tiers.js";
import { bountyState } from "../../_lib/bounties.js";
import { positions } from "../../_lib/history.js";

// The badge each player picked lives behind /api/social; ask it directly (it reads the database once every 5 minutes).
let SOC = { t: 0, at: 0, picked: {} };
async function socialData(env, origin) {
  if (SOC.t > Date.now()) return SOC;
  const at = Date.now(), since = SOC.since || 0;
  const ask = async (a) => {
    try {
      const r = await social({ request: new Request(origin + "/api/social", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "api-v2" }, body: JSON.stringify({ a, since }) }), env });
      return r.ok ? await r.json() : {};
    } catch (e) { return {}; }
  };
  const b = await ask("badgeAll");
  SOC = { t: Date.now() + 30000, at, picked: (b && b.map) || SOC.picked }; // the last answer when it can't be read right now
  return SOC;
}
// Settings > Leaderboard status. AREDL's account_status: 0 normal, 1 unranked but still counting for the country and clan
// ("SEMI-UNRANKED"), 2 unranked, 3 banned from the list
let UNR = { t: 0, full: new Set(), part: new Set() };
async function unranked(env, origin) {
  if (UNR.t > Date.now()) return UNR;
  try {
    const r = await social({ request: new Request(origin + "/api/social", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "api-v2" }, body: JSON.stringify({ a: "unranked" }) }), env });
    const j = r.ok ? await r.json() : null, low = (a) => new Set((Array.isArray(a) ? a : []).map((n) => lower(n)));
    if (j && j.ok !== false) UNR = { t: Date.now() + 20000, full: low(j.names), part: low(j.part) }; else UNR.t = Date.now() + 5000;
  } catch (e) { UNR.t = Date.now() + 5000; }
  return UNR;
}
async function badges(X, env, origin) {
  if (X._bg) return X._bg;
  const soc = await socialData(env, origin).catch(() => ({ picked: {} }));
  const g = badgeCommon({ levels: X.M.LEVELS, records: X.M.BASE, packs: X.M.packs, board: (X.want === "classic" ? X : await model(env, origin)).board.map((s) => ({ name: s.name, rank: s.rank })), team: X.M.team, grants: X.M.grants, posAt: positions(X.M.LEVELS, X.M.changelog),
    bounties: (X.M.bounties || []).flatMap((b) => { const s = bountyState(X.M, b); return s ? [{ kind: b.kind, done: new Map(s.done.map((r) => [lower(r.user), +r.at || 0])) }] : []; }) });
  const memo = new Map();
  const of = (name) => { const k = lower(name); if (!memo.has(k)) memo.set(k, badgeCompute(g, name)); return memo.get(k); };
  const featured = (name) => { const p = soc.picked[lower(name)]; return p ? badgeFeatured(of(name), p) : null; };
  X._bg = { of, featured, all: (name) => allBadges(of(name)), picked: () => Object.fromEntries(Object.keys(soc.picked).flatMap((k) => { const b = featured(k); return b ? [[k, b]] : []; })) };
  return X._bg;
}

const VERSION = "2.0.0";
const r2 = (x) => Math.round(x * 100) / 100;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type, *", "Access-Control-Max-Age": "86400" };

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data, null, 2), { status, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=30, s-maxage=60" }, CORS, extra) });
}
function err(status, message) { return json({ status, message }, status, { "Cache-Control": "no-store" }); }

const str = (v) => (v == null ? "" : String(v));
function list(v) { if (Array.isArray(v)) return v; if (typeof v === "string" && v.trim().startsWith("[")) { try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch (e) { return []; } } return []; }
const nameOf = (c) => (typeof c === "string" ? c : c && (c.name || c.user)) || "";
function songOf(l) { const m = /newgrounds\.com\/audio\/listen\/(\d+)/i.exec(str(l.songUrl)) || (/newgrounds/i.test(str(l.song) + str(l.songUrl)) && /(\d{3,})/.exec(str(l.song))) || null; return { name: str(l.song) || null, newgrounds_id: m ? +m[1] : null, url: /^https?:\/\//.test(str(l.songUrl)) ? l.songUrl : null }; }
function img(l) { const s = str(l.img); return !s ? null : /^https?:\/\//.test(s) ? s : s.startsWith("/") ? SITE + s : null; }

// list: "classic" (the default), "platformer" or "all". Like AREDL, each list has its own points, ranks, packs and leaderboards.
async function model(env, origin, want = "classic") {
  const [M, tbl, unr] = await Promise.all([loadModel(env, origin), loadPts(env, origin), unranked(env, origin)]);
  const status = (k) => (M.bans[k] ? 3 : unr.part.has(k) ? 1 : unr.full.has(k) ? 2 : 0);
  const lv = (id) => M.lvById.get(id) || M.lvById.get(+id) || M.lvById.get(String(id)) || null;
  const inList = (l) => want === "all" || isPlat(l) === (want === "platformer");
  const pts = (l) => (l && l.rank > 0 ? r2(ptsOf(tbl, l.rank) / 10) : 0); // the site shows AREDL's table in tenths (#1 = 500.0)
  // player stats, same maths as the site's leaderboard (points + half of each finished pack's points)
  const stats = new Map();
  for (const r of M.BASE) {
    const L = lv(r.lvl); if (!L || !inList(L)) continue;
    const k = lower(r.user); if (M.bans[k]) continue; let s = stats.get(k);
    if (!s) { s = { key: k, name: r.user, level_points: 0, done: new Set(), records: [] }; stats.set(k, s); }
    if (s.done.has(L.id)) continue;
    s.done.add(L.id); s.records.push(r);
    if (L.rank > 0) s.level_points += pts(L);
  }
  // AREDL: a pack lists its levels by position, and is worth half of their points, rounded to a tenth
  const order = (l) => (l.rank > 0 ? l.rank : (l.legacy ? 1e6 : 2e6) + M.LEVELS.indexOf(l)); // the main list, then legacy, then pending levels
  const packOut = M.packs.map((pk) => { const ls = pk.levels.map(lv).filter((l) => l && inList(l)).sort((a, b) => order(a) - order(b)); if (!ls.length) return null; const total = ls.reduce((a, l) => a + pts(l), 0); const plat = isPlat(ls[0]), T = tierIn(M.tiers[plat ? "platformer" : "classic"], pk.tier);
    return { name: pk.name, tier: T.id, tier_name: T.name, tier_color: T.color, tier_placement: T.placement, color: pk.color || null, description: pk.desc || null, levels: ls, platformer: plat, points: Math.round(r2(total * 10) / 2) / 10 }; }).filter(Boolean);
  for (const s of stats.values()) {
    s.level_points = r2(s.level_points);
    s.verified = M.LEVELS.filter((l) => inList(l) && lower(l.verifier) === s.key).length;
    s.packs = packOut.filter((p) => p.levels.length && p.levels.every((l) => s.done.has(l.id)));
    s.pack_points = r2(s.packs.reduce((a, p) => a + p.points, 0));
    s.total_points = r2(s.level_points + s.pack_points);
    s.hardest = M.LEVELS.filter((l) => l.rank > 0 && s.done.has(l.id)).sort((a, b) => a.rank - b.rank)[0] || null;
    s.main = M.LEVELS.filter((l) => l.rank > 0 && s.done.has(l.id)).length;
  }
  const board = [...stats.values()].filter((s) => s.main > 0 && !status(s.key)).sort((a, b) => b.total_points - a.total_points || b.level_points - a.level_points || a.name.localeCompare(b.name));
  let prev = null, rk = 0; board.forEach((s, i) => { if (!prev || s.total_points !== prev.total_points) rk = i + 1; s.rank = rk; prev = s; });
  const cc = (k) => { const p = M.players[k] || {}; return p.cc || "us"; };
  const clanOf = (k) => M.clans.find((c) => (c.members || []).some((m) => lower(m) === k)) || null;
  // the video a level is shown with: its verification, or another completion while that has none
  const plays = (u) => /^https?:\/\/(?:(?:www|m|clips)\.)?(?:youtube\.com|youtu\.be|medal\.tv|twitch\.tv)\//.test(str(u)), vids = new Map();
  for (const r of M.BASE) { const L = lv(r.lvl); if (!L || !plays(r.video)) continue; const v = lower(r.user) === lower(L.verifier), old = vids.get(L.id); if (!old || (v && !old.v)) vids.set(L.id, { u: r.video, v }); }
  const vid = (l) => { const r = vids.get(l.id); return (r && r.v ? r.u : [l.video, l.verification].find(plays)) || (r ? r.u : null); };
  // everyone whose completions count for their country and clan
  const counted = [...stats.values()].filter((s) => s.main > 0 && status(s.key) < 2);
  return { want, M, tbl, lv, pts, stats, board, counted, status, inList, order, packOut, cc, clanOf, vid };
}

function levelBrief(X, l) {
  return { id: l.id, position: l.rank > 0 ? l.rank : null, name: l.name, points: X.pts(l), pending: !l.legacy && (!!l.unverified || !(l.rank > 0)), legacy: !!l.legacy, upcoming: !!l.upcoming, platformer: isPlat(l), level_id: /^\d+$/.test(str(l.id)) && +l.id > 0 ? +l.id : null,
    verifier: l.verifier || null, publisher: l.publisher || null, creators: list(l.creators).map(nameOf).filter(Boolean), tags: list(l.tags).map(String),
    song: songOf(l), thumbnail: img(l), video_url: X.vid(l), youtube_id: ytId(X.vid(l)) || null, url: SITE + "/list/" + encodeURIComponent(l.id),
    nlw_tier: NLW_TIERS.find((t) => t.toLowerCase() === str(l.nlw).trim().toLowerCase()) || null,
    nlw_tier_estimate: NLW_ESTIMATES.find((t) => t.toLowerCase() === str(l.nlwe).trim().toLowerCase()) || null, requires_raw_footage: !!l.rawreq,
    edel_enjoyment: l.edel === "" || l.edel == null || !isFinite(+l.edel) ? null : Math.round(+l.edel * 100) / 100,
    is_edel_pending: !!l.edelp, // the EDEL rating has few enjoyments yet (AREDL's "Unreliable Rating")
    gddl_tier: l.gddl === "" || l.gddl == null || !isFinite(+l.gddl) ? null : +l.gddl,
    records_count: recCount(X, l.id), custom_copies: copiesOf(l), created_at: +l.created > 0 ? new Date(+l.created).toISOString() : null };
}
// AREDL's NLW tiers, hardest first
const NLW_TIERS = ["Merciless", "Excruciating", "Inexorable", "Catastrophic", "Terrifying", "Relentless", "Remorseless", "Extreme", "Insane", "Very Hard", "Hard", "Medium", "Easy", "Beginner", "Fuck"];
const NLW_ESTIMATES = ["Top 75", "Top 150", ...NLW_TIERS, "2P", "Unknown"]; // where a pending level is expected to land
function recCount(X, id) {
  if (!X._rc) { X._rc = new Map(); for (const r of X.M.BASE) X._rc.set(r.lvl, (X._rc.get(r.lvl) || 0) + 1); }
  return X._rc.get(id) || 0;
}
// AREDL's custom copies: ID, type, notes, whether the copy is allowed or banned, and whether the window lists it
function copiesOf(l) {
  return list(l.copies).map((c) => (typeof c === "object" && c ? { id: /^\d+$/.test(str(c.id)) ? +c.id : str(c.id) || null, type: str(c.t) || null, notes: str(c.n) || null, status: c.b ? "Banned" : "Allowed", published: !c.h } : /^\d+$/.test(str(c)) ? { id: +c, type: null, notes: null, status: "Allowed", published: true } : null)).filter((c) => c && c.id).sort((a, b) => a.id - b.id);
}
function recordOut(X, r) {
  const L = X.lv(r.lvl), k = lower(r.user), cl = X.clanOf(k);
  return { level: L ? { id: L.id, position: L.rank > 0 ? L.rank : null, name: L.name } : null, submitted_by: { name: r.user, country: X.cc(k), clan_tag: cl ? cl.tag || null : null },
    video_url: /^https?:\/\//.test(str(r.video)) ? r.video : null, youtube_id: ytId(r.video) || null, is_verification: !!(L && lower(L.verifier) === k), achieved_at: +r.at > 0 ? new Date(+r.at).toISOString() : null,
    mobile: r.dev === "Mobile", completion_time: +r.ct > 0 ? +r.ct : null, completion_time_verified: r.cv !== false };
}
// who made a level: its creators, or (when none are stated) the player who published it
const makers = (l) => { const c = list(l.creators).map(nameOf).filter(Boolean); return c.length ? c : l.publisher ? [l.publisher] : []; };
const createdBy = (X, k) => X.M.LEVELS.map((l) => ({ l, published: lower(l.publisher) === k, created: makers(l).some((c) => lower(c) === k) })).filter((m) => (m.published || m.created) && X.inList(m.l)).sort((a, b) => madeOrder(X, a.l, b.l)).map(({ l, created, published }) => ({ id: l.id, position: l.rank > 0 ? l.rank : null, name: l.name, created, published }));
// AREDL's order for created levels: placed ones by position, then the others by name
function madeOrder(X, a, b) { const pa = a.rank > 0 || !!a.legacy, pb = b.rank > 0 || !!b.legacy; return pa !== pb ? (pa ? -1 : 1) : pa ? X.order(a) - X.order(b) : lower(a.name).localeCompare(lower(b.name)); }
// AREDL's eight ranks of a player: on the whole list and among players from the same country (ties share a place). Nobody who is
// unranked or banned has any.
function userRanks(X, s) {
  if (!s.rank) return null;
  const c = X.cc(s.key), hard = (b) => (b.hardest ? b.hardest.rank : 1e9), at = (pool, f) => pool.filter((b) => f(b) < f(s)).length + 1;
  const of = (pool, p) => ({ [p + "rank"]: at(pool, (b) => -b.total_points), [p + "raw_rank"]: at(pool, (b) => -b.level_points), [p + "extremes_rank"]: at(pool, (b) => -b.main), [p + "hardest_rank"]: at(pool, hard) });
  return Object.assign(of(X.board, ""), of(X.board.filter((b) => X.cc(b.key) === c), "country_"));
}
// AREDL's field: the Discord avatar decoration asset (picture: https://cdn.discordapp.com/avatar-decoration-presets/<asset>.png), or null
const decoOf = (M, key) => { const m = /avatar-decoration-presets\/([A-Za-z0-9_-]+)\.png/.exec(String((M.decos || {})[lower(key)] || "")); return m ? m[1] : null; };
function userOut(X, s, full) {
  const cl = X.clanOf(s.key), c = X.cc(s.key);
  const o = { name: s.name, account_status: X.status(s.key), rank: s.rank || null, country: c, country_name: countryName(X.M, c), clan: cl ? { tag: cl.tag || null, name: cl.name || null } : null,
    total_points: s.total_points, level_points: s.level_points, pack_points: s.pack_points, extremes: s.main, verifications: s.verified,
    hardest: s.hardest ? { id: s.hardest.id, position: s.hardest.rank, name: s.hardest.name } : null, url: SITE + "/profile/user/" + encodeURIComponent(s.name),
    discord_avatar_decoration: decoOf(X.M, s.key) };
  if (full) {
    o.ranks = userRanks(X, s);
    o.records = s.records.slice().sort((a, b) => X.order(X.lv(a.lvl)) - X.order(X.lv(b.lvl))).map((r) => recordOut(X, r));
    o.packs = s.packs.map((p) => ({ name: p.name, tier: p.tier, points: p.points }));
    o.created = createdBy(X, s.key);
  }
  return o;
}
// Countries and clans count every level their players beat once, like AREDL (however many of them beat it), without packs.
// Unranked players count when they chose "User profile only"; banned ones never do.
function groupDone(X, members) {
  const done = new Map(); // level -> the players who beat it
  for (const m of members) { if (X.status(m.key) > 1) continue; for (const r of m.records) { const L = X.lv(r.lvl); if (!L || !(L.rank > 0)) continue; if (!done.has(L)) done.set(L, []); done.get(L).push(m); } }
  return done;
}
const groupPoints = (X, done) => r2([...done.keys()].reduce((a, L) => a + X.pts(L), 0));
// AREDL's country / clan rankings: by points, by levels completed, and by the hardest level completed (ties share a place).
function groupRanks(X, groups, key) {
  const rows = groups.map((g) => { const d = groupDone(X, g.members); return { k: g.k, pts: groupPoints(X, d), n: d.size, hard: Math.min(1e9, ...[...d.keys()].map((L) => L.rank)) }; });
  const me = rows.find((r) => r.k === key), rank = (f) => (me && me.n ? rows.filter((r) => f(r) < f(me)).length + 1 : null);
  return { points: rank((r) => -r.pts), count: rank((r) => -r.n), hardest: rank((r) => r.hard), level_points: me ? me.pts : 0 };
}
// the leaderboard columns of a country or clan: how many different levels its players beat, the hardest one, and the points
function groupCols(X, members) {
  const done = groupDone(X, members), top = [...done.keys()].sort((a, b) => a.rank - b.rank)[0], pts = groupPoints(X, done);
  return { extremes: done.size, hardest: top ? { id: top.id, position: top.rank, name: top.name } : null, level_points: pts, total_points: pts };
}
// A clan's members with their role (AREDL: 2 leader, 1 vice-leader, 0 member) and the points they bring in: a level's points
// are split between everyone in the clan who beat it.
const nameIn = (m) => (typeof m === "string" ? m : m && m.name) || "";
function clanMembers(X, c) {
  const vice = new Set((Array.isArray(c.vice) ? c.vice : []).map((n) => lower(n))), out = [], seen = new Set();
  for (const raw of c.members || []) {
    const n = nameIn(raw), k = lower(n); if (!k || seen.has(k)) continue; seen.add(k);
    const s = X.stats.get(k) || { key: k, name: n, level_points: 0, pack_points: 0, total_points: 0, records: [], done: new Set(), packs: [], main: 0, verified: 0, hardest: null, rank: null };
    out.push(Object.assign({}, s, { role: lower(c.leader) === k ? 2 : vice.has(k) ? 1 : 0, contributed_points: 0 }));
  }
  for (const [L, who] of groupDone(X, out)) for (const m of who) m.contributed_points += X.pts(L) / who.length;
  for (const m of out) m.contributed_points = r2(m.contributed_points);
  return out.sort((a, b) => b.role - a.role || b.contributed_points - a.contributed_points || a.name.localeCompare(b.name));
}
// A country's or clan's page: its players, every level they beat (first one to beat it, and when) and the levels they made.
function groupOut(X, members, B, home) {
  const ks = new Set(members.map((m) => m.key)), from = home ? (k) => !!k && X.cc(k) === home : (k) => ks.has(k), on = new Set(members.filter((m) => X.status(m.key) < 2).map((m) => m.key)), done = new Map();
  for (const r of X.M.BASE) {
    if (!on.has(lower(r.user))) continue; const L = X.lv(r.lvl); if (!L || !X.inList(L)) continue;
    // AREDL shows the group's first record. A verification without a known date came before everybody else's.
    const at = +r.at || 0, ver = lower(L.verifier) === lower(r.user), when = at || (ver ? -1 : Infinity), cur = done.get(L.id);
    if (!cur || when < cur.when) done.set(L.id, { L, user: r.user, at, ver, when, video: /^https?:\/\//.test(str(r.video)) ? r.video : null, dev: r.dev, ct: +r.ct || 0 });
  }
  const completed = [...done.values()].sort((a, b) => X.order(a.L) - X.order(b.L)).map((d) => ({ level: { id: d.L.id, position: d.L.rank > 0 ? d.L.rank : null, name: d.L.name, points: X.pts(d.L) }, first_by: d.user, is_verification: d.ver, achieved_at: d.at > 0 ? new Date(d.at).toISOString() : null, verifier: d.L.verifier || null, video_url: d.video, mobile: d.dev === "Mobile", completion_time: d.ct > 0 ? d.ct : null }));
  // the levels its players made, with those players; a country also lists what its players published (AREDL's clans don't)
  const created = X.M.LEVELS.map((l) => ({ l, publisher: home && from(lower(l.publisher)) ? l.publisher : null, creators: makers(l).filter((n) => from(lower(n))) })).filter((m) => (m.publisher || m.creators.length) && X.inList(m.l)).sort((a, b) => madeOrder(X, a.l, b.l)).map(({ l, publisher, creators }) => ({ id: l.id, position: l.rank > 0 ? l.rank : null, name: l.name, points: X.pts(l), publisher, creators }));
  const players = (members.some((m) => "role" in m) ? members : members.slice().sort((a, b) => b.total_points - a.total_points)).map((m) => Object.assign(userOut(X, m, false), { featured_badge: B.featured(m.name) }, "role" in m ? { role: m.role, contributed_points: m.contributed_points } : null));
  return { members: players, completed, created };
}
// One line of the changelog. Like on AREDL, two levels next to each other that changed places are "swapped", with the one that
// is above now first; every other move is raised or lowered.
function change(M, c) {
  const who = (x) => (x ? { id: x.id ?? null, name: x.n || null } : null);
  const o = { date: c.d || null, kind: c.k || null, level: who(c), from: c.from ?? null, to: c.to ?? null, above: who(c.above), below: who(c.below), other: null, platformer: !!(c.plat || isPlat(M.lvById.get(c.id))) };
  const swap = (up, down, to) => ({ ...o, kind: "swapped", level: who(up), other: who(down), from: null, to, above: null, below: null });
  if (c.k === "raised" && c.from - c.to === 1 && c.above) return swap(c, c.above, c.to);
  if (c.k === "lowered" && c.to - c.from === 1 && c.below) return swap(c.below, c, c.to - 1);
  return o;
}
function paginate(arr, q) {
  const per = Math.max(1, Math.min(200, parseInt(q.get("per_page") || "50", 10) || 50)), pages = Math.max(1, Math.ceil(arr.length / per));
  const page = Math.max(1, Math.min(pages, parseInt(q.get("page") || "1", 10) || 1));
  return { data: arr.slice((page - 1) * per, page * per), page, per_page: per, pages, total: arr.length };
}
function findLevel(X, raw) {
  const s = decodeURIComponent(raw).trim();
  if (/^#\d+$/.test(s)) return X.M.LEVELS.find((l) => l.rank === +s.slice(1) && !isPlat(l)) || null;
  return X.lv(s) || X.M.LEVELS.find((l) => lower(l.name) === lower(s)) || X.M.SOON.find((l) => String(l.id) === s || lower(l.name) === lower(s)) || null;
}

const ENDPOINTS = [
  ["GET", "/api/v2/health", "Status of the API and how much data it has."],
  ["GET", "/api/v2/users/{name}/badges", "A player's achievements (AREDL's badges): every badge, locked or unlocked, in AREDL's three sections."],
  ["GET", "/api/v2/bounties", "The Bounty Board: bounties, weekly, monthly and event levels, with who completed them."],
  ["GET", "/api/v2/levels", "Every level: main list in order, then legacy, then pending levels. ?legacy=false and ?pending=false hide those."],
  ["GET", "/api/v2/levels/{id}", "One level, with its verification and all records. {id} is the level ID, the position (#3) or the exact name."],
  ["GET", "/api/v2/levels/{id}/records", "The records on one level."],
  ["GET", "/api/v2/leaderboard", "Players ranked by points. ?page, ?per_page (max 200), ?name_filter, ?country (two letters, e.g. us)."],
  ["GET", "/api/v2/users/{name}", "One player: points, ranks, clan, completed levels, created levels and finished packs."],
  ["GET", "/api/v2/users/@me", "Your own profile, settings and bans. Needs an API key (Settings > Developer Settings) as a bearer token."],
  ["GET", "/api/v2/submissions/@me", "Your record submissions, newest first, with their status and the reviewer's notes. Needs an API key."],
  ["GET", "/api/v2/notifications/@me", "Your notifications, newest first. Needs an API key."],
  ["GET", "/api/v2/countries", "Countries ranked by the points of the levels their players completed (?list=platformer)."],
  ["GET", "/api/v2/packs", "Packs with their tier, levels and bonus points."],
  ["GET", "/api/v2/clans", "Clans with their members and the points of every level they completed, each level counted once."],
  ["GET", "/api/v2/openapi.json", "OpenAPI 3.1 description of this API."]
];

function openapi() {
  // Same layout as AREDL's api docs (RapiDoc reading an OpenAPI file): an overview written in markdown,
  // tags for each group of endpoints, short names in the side bar and full response schemas.
  const S = (props, req) => ({ type: "object", properties: props, required: req || Object.keys(props) });
  const n = (d) => ({ type: "number", description: d }), i = (d) => ({ type: "integer", description: d }), t = (d) => ({ type: "string", description: d });
  const nul = (x) => Object.assign({}, x, { type: [x.type, "null"] }), b = (d) => ({ type: "boolean", description: d }), ref = (k) => ({ $ref: "#/components/schemas/" + k }), arr = (x) => ({ type: "array", items: x });
  const schemas = {
    Error: S({ status: i("HTTP status code"), message: t("What went wrong") }),
    Health: S({ status: t("ok when the API works"), version: t("API version"), online_data: b("true when the list saved by the staff was read"), up_to_date: b("false while the database can't be read and the last saved copy is shown"), checked_at: nul(t("When the list was last checked for changes (ISO 8601)")), levels: i("Number of levels"), records: i("Number of records"), players: i("Players on the leaderboard"), time: t("Server time (ISO 8601)") }),
    LevelRef: S({ id: { type: ["integer", "string"], description: "Level ID" }, position: nul(i("Position on the list, null for pending levels")), name: t("Level name") }),
    Song: S({ name: nul(t("Song as written on the site")), newgrounds_id: nul(i("Newgrounds song ID")), url: nul(t("Link to the song")) }),
    Level: S({ id: { type: ["integer", "string"], description: "Level ID" }, position: nul(i("Position on the list, null for pending levels")), name: t("Level name"), points: n("List points (#1 = 500.0)"), pending: b("true for levels in the Pending list"), legacy: b("true for levels in the Legacy list"), upcoming: b("true for pending levels that are still being made and have no level ID"), platformer: b("true for platformer levels"), level_id: nul(i("In-game level ID")), verifier: nul(t("Verifier")), publisher: nul(t("Publisher")), creators: arr(t("Creator")), tags: arr(t("Tag")), song: ref("Song"), thumbnail: nul(t("Thumbnail image URL")), video_url: nul(t("Video of the level: its verification, or another completion while that has no video")), youtube_id: nul(t("YouTube video ID of that video")), url: t("Link to the level on the site"), nlw_tier: nul(t("NLW tier")), nlw_tier_estimate: nul(t("Estimated placement of a pending level: Top 75, Top 150, an NLW tier, 2P or Unknown")), edel_enjoyment: nul(n("EDEL enjoyment rating")), gddl_tier: nul(n("GDDL tier")), requires_raw_footage: b("true when records on this pending level need raw footage"), custom_copies: arr(S({ id: i("Level ID of the copy"), type: nul(t("LDM, BugFix, GlobedCopy, StartPos or Other")), notes: nul(t("Notes")), status: t("Allowed or Banned"), published: b("false when the copy is left out of the Custom Copies window") })) }),
    Record: S({ level: nul(ref("LevelRef")), submitted_by: S({ name: t("Player name"), country: t("Two-letter country code"), clan_tag: nul(t("Clan tag")) }), video_url: nul(t("Completion video")), youtube_id: nul(t("YouTube video ID")), is_verification: b("true when this is the verification"), achieved_at: nul(t("When it was added (ISO 8601), null for old records")), mobile: b("true when it was beaten on a phone or tablet"), completion_time: nul(i("Platformer completion time in milliseconds")), completion_time_verified: b("false when the staff couldn't check the time; such records are listed below the others") }),
    LevelDetails: { allOf: [ref("Level"), S({ description: nul(t("Level description")), verification: nul(ref("Record")), records_count: i("Records including the verification"), records: arr(ref("Record")), packs: arr(S({ name: t("Pack name"), tier: t("Pack tier") })) })] },
    LeaderboardEntry: S({ name: t("Player name"), account_status: i("0 normal, 1 unranked but counting for the country and clan, 2 unranked, 3 banned"), discord_avatar_decoration: nul(t("Discord avatar decoration asset of the player (from their linked Discord account, kept current through AREDL). Picture: https://cdn.discordapp.com/avatar-decoration-presets/<asset>.png")), rank: nul(i("Rank (tied players share a rank)")), country: t("Two-letter country code"), country_name: t("Country name"), clan: nul(S({ tag: nul(t("Clan tag")), name: nul(t("Clan name")) })), total_points: n("Level points plus pack points"), level_points: n("Points from completed levels"), pack_points: n("Half of the points of every finished pack"), extremes: i("Main list levels completed"), verifications: i("Levels verified"), hardest: nul(ref("LevelRef")), url: t("Profile link") }),
    Profile: { allOf: [ref("LeaderboardEntry"), S({ ranks: { type: ["object", "null"], description: "rank (with packs), raw_rank (points only), extremes_rank and hardest_rank, and the same four among players of the country (country_rank ...). null when unranked", additionalProperties: i("Place, ties share one") }, records: arr(ref("Record")), packs: arr(S({ name: t("Pack name"), tier: t("Pack tier"), points: n("Pack points") })), created: arr({ allOf: [ref("LevelRef"), S({ created: b("true when the player is one of its creators"), published: b("true when the player published it") })] }) })] },
    LeaderboardPage: S({ data: arr(ref("LeaderboardEntry")), page: i("Current page"), per_page: i("Rows per page"), pages: i("Number of pages"), total: i("Rows in total") }),
    Country: S({ rank: i("Rank"), country: t("Two-letter country code"), country_name: t("Country name"), level_points: n("Points of every level its players completed, each level once"), total_points: n("Same as level_points"), players: i("Players"), extremes: i("Different levels completed by its players"), hardest: nul(ref("LevelRef")) }),
    Pack: S({ name: t("Pack name"), tier: t("ID of its tier: iron, silver (Gold), cobalt (Ruby), sapphire, pearl, diamond, or one the staff added"), tier_name: t("Name of the tier"), tier_color: t("CSS background of the tier"), tier_placement: i("Order of the tier among the tiers of its list"), points: n("Bonus points for finishing it"), levels: arr(Object.assign({}, ref("LevelRef"))), victors: arr(S({ name: t("Player"), country: t("Two-letter country code"), finished_at: nul(t("When the last level of the pack was added (ISO 8601)")) })) }),
    Clan: S({ tag: nul(t("Clan tag")), name: nul(t("Clan name")), description: nul(t("Description")), leader: nul(t("Leader")), members: arr(S({ name: t("Player"), role: i("2 leader, 1 vice-leader, 0 member"), total_points: n("Their own points"), contributed_points: n("Their share of the clan's points") })), level_points: n("Points of every level its members completed, each level once"), total_points: n("Same as level_points"), extremes: i("Different levels completed by its members"), hardest: nul(ref("LevelRef")) }),
    Submission: S({ id: t("Submission ID"), status: t("Pending, Claimed, UnderConsideration, UnderReview, Accepted or Denied"), level: nul(ref("LevelRef")), video_url: nul(t("Completion video")), raw_url: nul(t("Raw footage")), mobile: b("true when it was beaten on a phone or tablet"), mod_menu: nul(t("Mod menu")), custom_copy_id: nul(i("ID of the copy used")), completion_time: nul(i("Platformer completion time in milliseconds")), user_notes: nul(t("Your notes")), reviewer_notes: nul(t("Notes from the reviewer")), created_at: nul(t("When it was sent (ISO 8601)")), updated_at: nul(t("When it last changed (ISO 8601)")) }),
    Index: S({ name: t("API name"), version: t("Version"), docs: t("Documentation link"), endpoints: arr(S({ method: t("HTTP method"), path: t("Path"), description: t("What it does") })) })
  };
  const ok = (k, desc) => ({ 200: { description: desc || "Success", content: { "application/json": { schema: k } } } });
  const nf = { 404: { description: "Not found", content: { "application/json": { schema: ref("Error") } } } };
  const q = (name, desc, type) => ({ name, in: "query", required: false, description: desc, schema: { type: type || "string" } });
  const pth = (name, desc) => ({ name, in: "path", required: true, description: desc, schema: { type: "string" } });
  const op = (tag, summary, description, responses, parameters) => ({ get: { tags: [tag], summary, description, operationId: summary.replace(/\W+/g, "-").toLowerCase(), parameters: parameters || [], responses } });
  const me = (summary, description, responses) => { const o = op("Authenticated", summary, description, Object.assign(responses, { 401: { description: "No API key, or one that is invalid, expired or revoked", content: { "application/json": { schema: ref("Error") } } } })); o.get.security = [{ ApiKey: [] }]; return o; };
  const paths = {
    "/": op("Overview", "API index", "Lists every endpoint of the API.", ok(ref("Index"))),
    "/health": op("Overview", "Health check", "Whether the API is up and how much data it has.", ok(ref("Health"))),
    "/levels": op("List - Levels", "List all levels", "Every level: the main list in order, then legacy, then pending levels.", ok(arr(ref("Level"))), [q("legacy", "false leaves out legacy levels", "boolean"), q("pending", "false leaves out pending levels", "boolean")]),
    "/levels/{id}": op("List - Levels", "Get level details", "One level with its verification, every record and the packs it is in.", Object.assign(ok(ref("LevelDetails")), nf), [pth("id", "The level ID (149250574), its position (#3, written %233) or its exact name")]),
    "/levels/{id}/records": op("List - Records", "List records", "The records on one level, the verification included.", Object.assign(ok(arr(ref("Record"))), nf), [pth("id", "The level ID, its position (#3) or its exact name")]),
    "/leaderboard": op("List", "Leaderboard", "Players ranked by total points (level points plus pack points).", ok(ref("LeaderboardPage")), [q("page", "Page number, from 1", "integer"), q("per_page", "Rows per page, 1 to 200 (default 50)", "integer"), q("name_filter", "Only names containing this text"), q("country", "Two-letter country code, e.g. us"), q("list", "classic (default) or platformer")]),
    "/countries": op("List", "Leaderboard - Countries", "Countries ranked by the points of every level their players completed, each level counted once.", ok(arr(ref("Country"))), [q("list", "classic (default) or platformer")]),
    "/clans": op("List", "Leaderboard - Clans", "Clans with their members and the points of every level they completed, each level counted once.", ok(arr(ref("Clan"))), [q("list", "classic (default) or platformer")]),
    "/users/{name}/badges": op("List", "Achievements", "Every AREDL badge for one player, locked or unlocked, with the date it was unlocked and what earned it.", Object.assign(ok({ type: "object" }), nf), [pth("name", "Player name (not case sensitive)")]),
    "/users/{name}": op("List", "Profile", "One player: rank, points, country, clan, completed levels, created levels and finished packs.", Object.assign(ok(ref("Profile")), nf), [pth("name", "Player name (not case sensitive)"), q("list", "classic (default), platformer or all")]),
    "/users/@me": me("Get your profile", "Your own profile, your settings and your bans.", ok({ allOf: [ref("Profile"), S({ settings: S({ clan_notifications: i("0 none, 1 only first clan completions, 2 all") }), bans: arr(S({ banned_at: nul(t("When")), reason: nul(t("Reason")), expires_at: nul(t("null for a permanent ban")), ended_at: nul(t("null while it is active")) })) })] })),
    "/submissions/@me": me("Get your submissions", "Your record submissions, newest first.", ok(arr(ref("Submission")))),
    "/notifications/@me": me("Get your notifications", "Your notifications, newest first.", ok(arr(S({ id: t("Notification"), type: t("Success, Failure or Info"), kind: t("What it is about"), level: nul(S({ id: { type: ["integer", "string"] }, name: nul(t("Level name")) })), player: nul(t("Player it is about")), clan: nul(t("Clan it is about")), created_at: nul(t("When (ISO 8601)")) })))),
    "/changelog": op("List", "Changelog", "Every change to the list, newest first. When two levels next to each other changed places, `level` is the one above now, `other` the one below it and `to` the position of the upper one.", ok(arr(S({ date: nul(t("Date as M/D/YYYY")), kind: nul(t("placed, pending, raised, lowered, swapped, legacy, unlegacy or removed")), level: S({ id: nul(i("Level ID")), name: nul(t("Level name")) }), from: nul(i("Old position")), to: nul(i("New position")), above: nul(S({ id: i("Level ID"), name: t("Level name") })), below: nul(S({ id: i("Level ID"), name: t("Level name") })), other: nul(S({ id: i("Level ID"), name: t("Level name") })), platformer: b("true when the level is a platformer level") })))),
    "/team": op("List", "List editors", "The list team, grouped by role.", ok(arr(S({ role: t("Role, e.g. Owner, Leaders, Verifiers"), members: arr(t("Player name")) })))),
    "/tags": op("List", "Tags", "The tags levels can have, with their description and category (?list=classic or platformer).", ok({ type: "array", items: { type: "object", properties: { id: { type: "string" }, list_id: { type: "string" }, name: { type: "string" }, description: { type: "string" }, category: { type: "string" } } } })),
    "/decorations": op("List", "Avatar decorations", "Discord avatar decorations of players who linked their Discord account, keyed by lowercase player name.", ok({ type: "object", additionalProperties: t("Decoration picture URL") })),
    "/featured": op("List", "Featured badges", "The badge each player picked for their profile picture, keyed by lowercase player name. Players who didn't pick one aren't in it.", ok({ type: "object", additionalProperties: { type: "object" } })),
    "/packs": op("List - Pack Tiers", "Get packs", "Every pack with its tier, levels and bonus points.", ok(arr(ref("Pack"))))
  };
  const description = [
    "", "# Welcome to the Timmylist API v2 Documentation!", "",
    "## Useful Links",
    "**Base URL**: " + SITE + "/api/v2  ",
    "**Public Website**: " + SITE + "  ",
    "**OpenAPI file**: " + SITE + "/api/v2/openapi.json  ", "",
    "## Endpoints", "You can find below each category of endpoints and their description:", "",
    "| Category | Description |", "|---|---|",
    "| **Overview** | The API index and a health check |",
    "| **List** | Leaderboards (players, countries, clans) and player profiles, worked out from the list |",
    "| **List - Levels** | Endpoints for fetching the list and levels data on the Timmylist |",
    "| **List - Records** | Endpoints for fetching the records of a level |",
    "| **List - Pack Tiers** | Endpoints to fetch the Timmylist packs and their tiers |",
    "| **Authenticated** | Your own profile, submissions and notifications |", "",
    "## Authentication",
    "Most of the API needs no account. The **Authenticated** endpoints need your API key in the header, as a bearer token: `Authorization: Bearer <your key>`. You can create one on the [settings page](" + SITE + "/settings), under Developer Settings. A key can only read your own data, and \"Log out all sessions and revoke all API Keys\" on the same page makes every key stop working.", "",
    "## Usage",
    "The API is read-only and can be called from any website. Data refreshes about once a minute, so please cache what you can and link back to " + SITE + " when you show it. Points use the same table as the site (#1 = 500.0), and a player's total adds half of the points of every pack they finished, like the leaderboard.", ""
  ].join("\n");
  return { openapi: "3.1.0", info: { title: "Timmylist API", version: VERSION, description, license: { name: "MIT", identifier: "MIT" } }, servers: [{ url: SITE + "/api/v2", description: "Timmylist" }],
    tags: [{ name: "Overview", description: "The API index and a health check" }, { name: "List", description: "Leaderboards and player profiles. For levels data, refer to [List - Levels.](#get-/levels)" }, { name: "List - Levels", description: "Endpoints for fetching levels on the Timmylist" }, { name: "List - Records", description: "Endpoints for fetching records" }, { name: "List - Pack Tiers", description: "Endpoints to fetch the Timmylist packs" }, { name: "Authenticated", description: "Your own profile, submissions and notifications. These need an API key." }],
    paths, components: { schemas, securitySchemes: { ApiKey: { type: "http", scheme: "bearer", description: "An API key from Settings > Developer Settings" } } } };
}

export async function onRequest(ctx) {
  // ?since=<time>: the page that just saved something asks for the list from after that; such an answer isn't kept anywhere
  const since = Number(new URL(ctx.request.url).searchParams.get("since")) || 0; if (!since) return answer(ctx);
  if (SOC.at <= since + 1000) Object.assign(SOC, { t: 0, since }); // a badge picked just now
  await wantSince(since); const r = await answer(ctx), h = new Headers(r.headers); h.set("Cache-Control", "no-store"); return new Response(r.body, { status: r.status, headers: h });
}
async function answer(ctx) {
  const req = ctx.request, url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "GET" && req.method !== "HEAD") return err(405, "Only GET is supported.");
  const parts = url.pathname.replace(/^\/api\/v2\/?/, "").split("/").filter(Boolean), q = url.searchParams;
  if (parts[0] === "docs") return ctx.env.ASSETS.fetch(new Request(url.origin + "/api-docs.html"));
  if (parts[0] === "openapi.json") return json(openapi());
  if (!parts.length) return json({ name: "Timmylist API", version: VERSION, docs: SITE + "/api/v2/docs", endpoints: ENDPOINTS.map(([m, path, d]) => ({ method: m, path, description: d })) });
  // your own things, with an API key from Settings > Developer Settings (or the access token of the site) as a bearer token
  const mine = { "users/@me": 1, "submissions/@me": 1, "notifications/@me": 1 }[parts.join("/")];
  let own = null;
  if (mine) {
    const bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim(), key = /^tml_/.test(bearer) ? bearer : null;
    if (!bearer) return err(401, "Put your API key in the Authorization header: \"Bearer <key>\".");
    if (!key && bearer.split(".").length !== 3) return err(401, "This API key is invalid, expired or revoked.");
    const r = await social({ request: new Request(url.origin + "/api/social", { method: "POST", headers: Object.assign({ "content-type": "application/json" }, key ? {} : { authorization: "Bearer " + bearer }), body: JSON.stringify({ a: parts[0] === "users" ? "mySet" : parts[0] === "submissions" ? "myRecords" : "bell" }) }), env: ctx.env, waitUntil: ctx.waitUntil && ((p) => ctx.waitUntil(p)), apiKey: key || undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) return err(r.status >= 400 ? r.status : 401, j.message || (r.status === 401 ? "This access token is invalid or expired." : "That didn't work. Try again later."));
    own = j;
  }
  const priv = { "Cache-Control": "private, no-store" };
  if (mine && parts[0] === "notifications") return json(own.items.map((n) => ({ id: n.id, type: n.type, kind: n.kind, level: n.lvl ? { id: n.lvl, name: n.ln || null } : null, player: n.who || null, clan: n.clan || null, created_at: n.at ? new Date(n.at).toISOString() : null })), 200, priv);
  let X;
  // levels, packs, bounties and badges look at both lists; the rest at the one asked for (?list=platformer)
  const which = ["platformer", "all"].includes(q.get("list")) ? q.get("list") : /^(levels|packs|bounties)$/.test(parts[0]) || parts[2] === "badges" ? "all" : "classic";
  try { X = await model(ctx.env, url.origin, which); } catch (e) { return err(503, "The list couldn't be loaded right now. Try again in a minute."); }
  const M = X.M, iso = (t) => (+t > 0 ? new Date(+t).toISOString() : null);
  if (mine && parts[0] === "submissions") {
    const S = { pending: "Pending", claimed: "Claimed", consider: "UnderConsideration", review: "UnderReview", accepted: "Accepted", declined: "Denied" };
    return json(own.items.map((s) => { const L = X.lv(s.lvl); return { id: s.id, status: S[(s.s === "pending" && s.qs) || s.s] || "Pending", level: { id: s.lvl, position: L && L.rank > 0 ? L.rank : null, name: (L && L.name) || s.ln || null }, video_url: s.v || null, raw_url: s.raw || null, mobile: s.dev === "Mobile", mod_menu: s.mod || null, custom_copy_id: s.cid ? +s.cid : null, completion_time: +s.ct > 0 ? +s.ct : null, user_notes: s.n || null, reviewer_notes: s.r || null, created_at: iso(s.sts || s.ts), updated_at: iso(Math.max(+s.ts || 0, +s.ed || 0)) }; }), 200, priv);
  }
  if (mine) parts[1] = encodeURIComponent(own.name);
  const extra = mine ? { settings: { clan_notifications: own.cn }, bans: own.bans.map((b) => ({ banned_at: iso(b.t), reason: b.why || null, expires_at: iso(b.until), ended_at: iso(b.end) })) } : null;
  switch (parts[0]) {
    case "health": return json({ status: "ok", version: VERSION, online_data: !!M.online, up_to_date: !!M.loaded, checked_at: iso(M.seen), levels: M.LEVELS.length, records: M.BASE.length, players: X.board.length, time: new Date().toISOString() }, 200, { "Cache-Control": "no-store" });
    case "levels": {
      if (!parts[1]) { const main = M.LEVELS.filter((l) => l.rank > 0), leg = M.LEVELS.filter((l) => l.legacy), pend = M.LEVELS.filter((l) => !(l.rank > 0) && !l.legacy).concat(M.SOON); let ls = main; if (q.get("legacy") !== "false") ls = ls.concat(leg); if (q.get("pending") !== "false") ls = ls.concat(pend); return json(ls.map((l) => levelBrief(X, l))); }
      const L = findLevel(X, parts[1]); if (!L) return err(404, "Level not found.");
      // AREDL's order: oldest record first; on a platformer level the fastest time first
      const recs = M.BASE.filter((r) => r.lvl === L.id).sort((a, b) => (isPlat(L) ? (a.cv === false) - (b.cv === false) || (+a.ct || 9e15) - (+b.ct || 9e15) : 0) || (+a.at || 0) - (+b.at || 0)).map((r) => recordOut(X, r));
      if (parts[2] === "records") return json(recs);
      if (parts[2]) return err(404, "Unknown endpoint.");
      const ver = recs.find((r) => r.is_verification) || null;
      return json(Object.assign(levelBrief(X, L), { description: L.desc || null, verification: ver, records_count: recs.length, records: recs.filter((r) => !r.is_verification),
        packs: X.packOut.filter((p) => p.levels.some((l) => l.id === L.id)).map((p) => ({ name: p.name, tier: p.tier, tier_color: p.tier_color })) }));
    }
    case "leaderboard": {
      let b = X.board; const nf = lower(q.get("name_filter") || "").trim(), c = lower(q.get("country") || "").trim();
      if (nf) b = b.filter((s) => s.key.includes(nf)); if (c) b = b.filter((s) => X.cc(s.key) === c);
      const B = await badges(X, ctx.env, url.origin);
      const pg = paginate(b.map((s) => Object.assign(userOut(X, s, false), { featured_badge: B.featured(s.name) })), q); return json(pg);
    }
    case "users": {
      if (!parts[1]) return err(400, "Add a player name, e.g. /api/v2/users/omni");
      const k = lower(decodeURIComponent(parts[1])).trim(), s = X.stats.get(k);
      const B = await badges(X, ctx.env, url.origin), raw = decodeURIComponent(parts[1]).trim();
      // the name of somebody who has nothing on this list: named anywhere else on the Timmylist, or somebody with an account who hasn't done anything yet. All of them have a (still empty) page, like on AREDL
      const empty = async () => {
        const said = [...M.BASE.map((r) => r.user), ...M.LEVELS.flatMap((l) => [l.verifier, l.publisher, ...list(l.creators).map(nameOf)]), ...((X.clanOf(k) || {}).members || []).map(nameIn), ...Object.values(M.people || {}).map((p) => p.n)].find((n) => lower(n) === k);
        if (said || M.players[k] || M.bans[k] || mine) return said || (M.bans[k] || {}).name || raw;
        const a = await social({ request: new Request(url.origin + "/api/social", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": req.headers.get("cf-connecting-ip") || "" }, body: JSON.stringify({ a: "profGet", u: k, named: 1 }) }), env: ctx.env }).then((x) => x.json()).catch(() => null);
        return a && a.ok && !a.ph && lower(a.name) === k ? a.name : null;
      };
      const name = s ? s.name : await empty(); if (!name) return err(404, "Player not found.");
      if (parts[2] === "badges") return json(Object.assign({ name, featured_badge: B.featured(k) }, B.all(k)));
      if (!s) {
        return json({ ...extra, name, account_status: X.status(k), discord_avatar_decoration: decoOf(M, k), rank: null, total_points: 0, level_points: 0, pack_points: 0, extremes: 0, verifications: 0, hardest: null, clan: ((c) => (c ? { tag: c.tag || null, name: c.name || null } : null))(X.clanOf(k)), ranks: null, records: [], packs: [], created: createdBy(X, k), country: X.cc(k), country_name: countryName(M, X.cc(k)), featured_badge: B.featured(k) }, 200, mine ? priv : {}); }
      return json(Object.assign(userOut(X, s, true), { featured_badge: B.featured(s.name) }, extra), 200, mine ? priv : {});
    }
    case "countries": {
      const by = new Map(); for (const s of X.counted) { const c = X.cc(s.key); if (!by.has(c)) by.set(c, []); by.get(c).push(s); }
      const out = [...by].map(([c, ms]) => Object.assign({ rank: 0, country: c, country_name: countryName(M, c), players: ms.length }, groupCols(X, ms))).sort((a, b) => b.level_points - a.level_points || a.country_name.localeCompare(b.country_name));
      out.forEach((o) => { o.rank = out.filter((x) => x.level_points > o.level_points).length + 1; });
      if (parts[1]) {
        // like AREDL, every country has a page, also when nobody from there is on the list
        const c = lower(decodeURIComponent(parts[1])), cn = /^[a-z]{2}$/.test(c) ? countryName(M, c) : "";
        const o = out.find((x) => x.country === c) || (cn && cn !== c.toUpperCase() && cn !== "Unknown Region" ? Object.assign({ rank: null, country: c, country_name: cn, players: 0 }, groupCols(X, [])) : null);
        if (!o) return err(404, "Country not found");
        const B = await badges(X, ctx.env, url.origin);
        return json(Object.assign({}, o, groupOut(X, by.get(c) || [], B, c), { ranks: groupRanks(X, [...by].map(([k, members]) => ({ k, members })), c) }));
      }
      return json(out);
    }
    case "packs": return json(X.packOut.map((p) => ({ name: p.name, tier: p.tier, tier_name: p.tier_name, tier_color: p.tier_color, tier_placement: p.tier_placement, color: p.color, description: p.description, platformer: p.platformer, points: p.points, levels: p.levels.map((l) => ({ id: l.id, position: l.rank > 0 ? l.rank : null, name: l.name, points: X.pts(l) })),
      victors: [...X.stats.values()].filter((st) => st.packs.includes(p)).map((st) => { const at = Math.max(0, ...st.records.filter((r) => p.levels.some((l) => l.id === X.lv(r.lvl)?.id)).map((r) => +r.at || 0)); return { name: st.name, country: X.cc(st.key), finished_at: at > 0 ? new Date(at).toISOString() : null }; }).sort((a, b) => (a.finished_at || "~").localeCompare(b.finished_at || "~")) })));
    case "changelog": return json(M.changelog.map((c) => change(M, c)).reverse());
    case "team": return json((M.team || []).filter((t) => t && t.role).map((t) => ({ role: String(t.role), members: (t.names || []).filter(Boolean).map(String) })));
    case "tags": {
      // AREDL's level tags for one list (?list=classic or platformer): name, description and category, in AREDL's order
      const pl = String(url.searchParams.get("list") || parts[1] || "").toLowerCase() === "platformer";
      const own = M.tags !== TAGS, out = (pl ? M.tags.platformer : M.tags.classic).map((t) => ({ id: t.name, list_id: pl ? "platformer" : "classic", name: t.name, description: t.description, category: t.category }));
      return new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + (own ? 60 : 3600), "access-control-allow-origin": "*" } });
    }
    case "featured": return json((await badges(X, ctx.env, url.origin)).picked()); // the badge each player picked for their picture: { player name (lowercase): badge }
    case "decorations":
      // Discord avatar decorations of players who linked Discord: { player name (lowercase): picture URL }
      return new Response(JSON.stringify(M.decos || {}), { headers: { "content-type": "application/json", "cache-control": "public, max-age=60", "access-control-allow-origin": "*" } });
    case "avatars": {
      // A player's profile picture as an image (the site keeps them as data: URLs); the default one if there is none.
      const key = lower(decodeURIComponent(parts[1] || "")), av = Object.keys(M.avatars || {}).find((n) => lower(n) === key);
      const v = av ? String(M.avatars[av] || "") : "", m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(v);
      if (m) { const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)); return new Response(bin, { headers: { "content-type": m[1], "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } }); }
      if (/^https:\/\//.test(v)) return new Response(null, { status: 302, headers: { location: v, "cache-control": "public, max-age=300" } });
      return new Response(null, { status: 302, headers: { location: "/assets/avatar_default.svg", "cache-control": "public, max-age=300" } });
    }
    case "bounties": {
      // The Bounty Board: bounties, weekly, monthly and event levels posted by the list team.
      const B = await badges(X, ctx.env, url.origin);
      const iso = (at) => (+at > 0 ? new Date(+at).toISOString() : null), out = (M.bounties || []).map((b) => { const s = bountyState(M, b); if (!s) return null;
        return { id: String(b.id || ""), kind: ["bounty", "weekly", "monthly", "event"].includes(b.kind) ? b.kind : "bounty", difficulty: ["easy", "medium", "hard"].includes(b.diff) ? b.diff : "medium",
          level: levelBrief(X, s.level), goal: b.hg ? 0 : +b.goal || 0, is_target_public: !b.hg, reward: b.reward ? String(b.reward) : null, ends_at: iso(s.end), added_at: iso(b.ts), posted_by: b.by ? String(b.by) : null,
          completions: s.done.map((r) => ({ name: r.user, featured_badge: B.featured(r.user), country: X.cc(lower(r.user)), achieved_at: iso(r.at), video_url: /^https?:\/\//.test(str(r.video)) ? r.video : null })) };
      }).filter(Boolean);
      return json(out);
    }
    case "clans": if (parts[1]) {
      const t = lower(decodeURIComponent(parts[1])), c = M.clans.find((x) => lower(x.tag) === t || lower(x.name) === t);
      if (!c) return err(404, "Clan not found.");
      const B = await badges(X, ctx.env, url.origin), g = groupOut(X, clanMembers(X, c), B);
      g.ranks = groupRanks(X, M.clans.map((x) => ({ k: x, members: clanMembers(X, x) })), c);
      return json(Object.assign({ tag: c.tag || null, name: c.name || null, description: c.desc || c.description || null, leader: c.leader || null, total_points: g.ranks.level_points }, g));
    } else return json(M.clans.map((c) => { const mem = clanMembers(X, c); return { tag: c.tag || null, name: c.name || null, description: c.desc || c.description || null, leader: c.leader || null, ...groupCols(X, mem), members: mem.map((m) => ({ name: m.name, role: m.role, total_points: m.total_points, contributed_points: m.contributed_points })) }; }).sort((a, b) => b.level_points - a.level_points));
    default: return err(404, "Unknown endpoint. See " + SITE + "/api/v2/docs");
  }
}

// the Discord bot (/api/discord) reads the same numbers
export { model, levelBrief, userOut, findLevel };
