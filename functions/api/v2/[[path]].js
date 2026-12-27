// The Timmylist public API (v2), modeled on AREDL's public API (api.aredl.net/v2/api).
// Read-only, no key needed, CORS open. Everything comes from the same list the site shows
// (index.html's list plus what the admins saved online), cached for 90 seconds by loadModel.
//   GET /api/v2                      -> index of endpoints
//   GET /api/v2/health               -> { status, online, levels, records }
//   GET /api/v2/levels               -> every level (main list, then legacy, then pending)
//   GET /api/v2/levels/{id}          -> one level with its verification and records  (id = level ID or position, e.g. "#3")
//   GET /api/v2/levels/{id}/records  -> the records on one level
//   GET /api/v2/leaderboard          -> players ranked by points (?page, ?per_page, ?name_filter, ?country)
//   GET /api/v2/users/{name}         -> one player's profile, completed levels and ranks
//   GET /api/v2/countries            -> countries ranked by points
//   GET /api/v2/tags                 -> the level tags (?list=classic|platformer): name, description, category
//   GET /api/v2/packs                -> packs with their levels and bonus points
//   GET /api/v2/clans                -> clans with members and points
//   GET /api/v2/openapi.json         -> OpenAPI 3.1 description
//   GET /api/v2/docs                 -> the documentation page
import { loadModel, loadPts, ptsOf, lower, ytId, countryName, SITE } from "../../_lib/data.js";
import { common as badgeCommon, compute as badgeCompute, featured as badgeFeatured, allBadges } from "../../_lib/badges.js";
import { onRequestPost as social } from "../social.js";
import { TAGS } from "../../_lib/tags.js";

// Enjoyment votes and the badge each player picked live behind /api/social; ask it directly (cached for 5 minutes).
let SOC = { t: 0, votes: {}, picked: {} };
async function socialData(env, origin) {
  if (SOC.t > Date.now()) return SOC;
  const ask = async (a) => {
    try {
      const r = await social({ request: new Request(origin + "/api/social", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "api-v2" }, body: JSON.stringify({ a }) }), env });
      return r.ok ? await r.json() : {};
    } catch (e) { return {}; }
  };
  const [v, b] = await Promise.all([ask("votes"), ask("badgeAll")]);
  SOC = { t: Date.now() + 300000, votes: (v && v.c) || {}, picked: (b && b.map) || {} };
  return SOC;
}
async function badges(X, env, origin) {
  if (X._bg) return X._bg;
  const soc = await socialData(env, origin).catch(() => ({ votes: {}, picked: {} }));
  const g = badgeCommon({ levels: X.M.LEVELS, records: X.M.BASE, packs: X.M.packs, board: X.board.map((s) => ({ name: s.name, rank: s.rank })), team: X.M.team, grants: X.M.grants, bounties: X.M.bounties, votes: soc.votes });
  const memo = new Map();
  const of = (name) => { const k = lower(name); if (!memo.has(k)) memo.set(k, badgeCompute(g, name)); return memo.get(k); };
  X._bg = { of, featured: (name) => badgeFeatured(of(name), soc.picked[lower(name)] || ""), all: (name) => allBadges(of(name)) };
  return X._bg;
}

const VERSION = "2.0.0";
const r2 = (x) => Math.round(x * 100) / 100;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS", "Access-Control-Allow-Headers": "*", "Access-Control-Max-Age": "86400" };

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data, null, 2), { status, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=30, s-maxage=60" }, CORS, extra) });
}
function err(status, message) { return json({ status, message }, status, { "Cache-Control": "no-store" }); }

const str = (v) => (v == null ? "" : String(v));
function list(v) { if (Array.isArray(v)) return v; if (typeof v === "string" && v.trim().startsWith("[")) { try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch (e) { return []; } } return []; }
const nameOf = (c) => (typeof c === "string" ? c : c && (c.name || c.user)) || "";
function songOf(l) { const m = /(\d{3,})/.exec(str(l.song)); return { name: str(l.song) || null, newgrounds_id: m && /newgrounds/i.test(str(l.song) + str(l.songUrl)) ? +m[1] : null, url: /^https?:\/\//.test(str(l.songUrl)) ? l.songUrl : null }; }
function img(l) { const s = str(l.img); return !s ? null : /^https?:\/\//.test(s) ? s : s.startsWith("/") ? SITE + s : null; }

async function model(env, origin) {
  const M = await loadModel(env, origin), tbl = await loadPts(env, origin);
  const lv = (id) => M.lvById.get(id) || M.lvById.get(+id) || M.lvById.get(String(id)) || null;
  const pts = (l) => (l && l.rank > 0 ? r2(ptsOf(tbl, l.rank) / 10) : 0); // the site shows AREDL's table in tenths (#1 = 500.0)
  // player stats, same maths as the site's leaderboard (points + half of each finished pack's points)
  const stats = new Map();
  for (const r of M.BASE) {
    const L = lv(r.lvl); if (!L) continue;
    const k = lower(r.user); let s = stats.get(k);
    if (!s) { s = { key: k, name: r.user, level_points: 0, done: new Set(), records: [] }; stats.set(k, s); }
    if (s.done.has(L.id)) continue;
    s.done.add(L.id); s.records.push(r);
    if (L.rank > 0) s.level_points += pts(L);
  }
  const packOut = M.packs.map((pk) => { const ls = pk.levels.map(lv).filter(Boolean); const total = ls.reduce((a, l) => a + pts(l), 0); return { name: pk.name, tier: pk.tier, color: pk.color || null, levels: ls, points: r2(total / 2) }; });
  for (const s of stats.values()) {
    s.level_points = r2(s.level_points);
    s.verified = M.LEVELS.filter((l) => lower(l.verifier) === s.key).length;
    s.packs = packOut.filter((p) => p.levels.length && p.levels.every((l) => s.done.has(l.id)));
    s.pack_points = r2(s.packs.reduce((a, p) => a + p.points, 0));
    s.total_points = r2(s.level_points + s.pack_points);
    s.hardest = M.LEVELS.filter((l) => l.rank > 0 && s.done.has(l.id)).sort((a, b) => a.rank - b.rank)[0] || null;
    s.main = M.LEVELS.filter((l) => l.rank > 0 && s.done.has(l.id)).length;
  }
  const board = [...stats.values()].filter((s) => s.main > 0).sort((a, b) => b.total_points - a.total_points || b.level_points - a.level_points || a.name.localeCompare(b.name));
  let prev = null, rk = 0; board.forEach((s, i) => { if (!prev || s.total_points !== prev.total_points) rk = i + 1; s.rank = rk; prev = s; });
  const cc = (k) => { const p = M.players[k] || {}; return p.cc || "us"; };
  const clanOf = (k) => M.clans.find((c) => (c.members || []).some((m) => lower(m) === k)) || null;
  const vids = new Map();
  for (const r of M.BASE) { const L = lv(r.lvl), y = ytId(r.video); if (!L || !y) continue; const isVer = lower(r.user) === lower(L.verifier); if (!vids.has(L.id) || isVer) { if (!vids.has(L.id) || !vids.get(L.id).v) vids.set(L.id, { y, v: isVer }); } }
  const vid = (l) => (vids.get(l.id) || {}).y || (ytId(l.video || l.verification || "") || null);
  return { M, tbl, lv, pts, stats, board, packOut, cc, clanOf, vid };
}

function levelBrief(X, l) {
  return { id: l.id, position: l.rank > 0 ? l.rank : null, name: l.name, points: X.pts(l), pending: !l.legacy && (!!l.unverified || !(l.rank > 0)), legacy: !!l.legacy, upcoming: !!l.upcoming, platformer: /plat/i.test(str(l.mode || "")), level_id: /^\d+$/.test(str(l.id)) && +l.id > 0 ? +l.id : null,
    verifier: l.verifier || null, publisher: l.publisher || null, creators: list(l.creators).map(nameOf).filter(Boolean), tags: list(l.tags).map(String),
    song: songOf(l), thumbnail: img(l), youtube_id: X.vid(l), url: SITE + "/list/" + encodeURIComponent(l.id),
    nlw_tier: NLW_TIERS.find((t) => t.toLowerCase() === str(l.nlw).trim().toLowerCase()) || null,
    edel_enjoyment: l.edel === "" || l.edel == null || !isFinite(+l.edel) ? null : Math.round(+l.edel * 100) / 100,
    is_edel_pending: !!l.edelp, // the EDEL rating has few enjoyments yet (AREDL's "Unreliable Rating")
    gddl_tier: l.gddl === "" || l.gddl == null || !isFinite(+l.gddl) ? null : +l.gddl,
    records_count: recCount(X, l.id), custom_copies: copiesOf(l), created_at: +l.created > 0 ? new Date(+l.created).toISOString() : null };
}
// AREDL's NLW tiers, hardest first
const NLW_TIERS = ["Merciless", "Excruciating", "Inexorable", "Catastrophic", "Terrifying", "Relentless", "Remorseless", "Extreme", "Insane", "Very Hard", "Hard", "Medium", "Easy", "Beginner", "Fuck"];
function recCount(X, id) {
  if (!X._rc) { X._rc = new Map(); for (const r of X.M.BASE) X._rc.set(r.lvl, (X._rc.get(r.lvl) || 0) + 1); }
  return X._rc.get(id) || 0;
}
function copiesOf(l) {
  return list(l.copies).map((c) => (typeof c === "object" && c ? { id: /^\d+$/.test(str(c.id)) ? +c.id : str(c.id) || null, type: str(c.t) || null, notes: str(c.n) || null } : /^\d+$/.test(str(c)) ? { id: +c, type: null, notes: null } : null)).filter((c) => c && c.id);
}
function recordOut(X, r) {
  const L = X.lv(r.lvl), k = lower(r.user), cl = X.clanOf(k);
  return { level: L ? { id: L.id, position: L.rank > 0 ? L.rank : null, name: L.name } : null, submitted_by: { name: r.user, country: X.cc(k), clan_tag: cl ? cl.tag || null : null },
    video_url: /^https?:\/\//.test(str(r.video)) ? r.video : null, youtube_id: ytId(r.video) || null, is_verification: !!(L && lower(L.verifier) === k), achieved_at: +r.at > 0 ? new Date(+r.at).toISOString() : null };
}
// AREDL's field: the Discord avatar decoration asset (picture: https://cdn.discordapp.com/avatar-decoration-presets/<asset>.png), or null
const decoOf = (M, key) => { const m = /avatar-decoration-presets\/([A-Za-z0-9_-]+)\.png/.exec(String((M.decos || {})[lower(key)] || "")); return m ? m[1] : null; };
function userOut(X, s, full) {
  const cl = X.clanOf(s.key), c = X.cc(s.key);
  const o = { name: s.name, rank: s.rank || null, country: c, country_name: countryName(X.M, c), clan: cl ? { tag: cl.tag || null, name: cl.name || null } : null,
    total_points: s.total_points, level_points: s.level_points, pack_points: s.pack_points, extremes: s.main, verifications: s.verified,
    hardest: s.hardest ? { id: s.hardest.id, position: s.hardest.rank, name: s.hardest.name } : null, url: SITE + "/profile/user/" + encodeURIComponent(s.name),
    discord_avatar_decoration: decoOf(X.M, s.key) };
  if (full) {
    o.records = s.records.map((r) => recordOut(X, r)).sort((a, b) => (a.level && a.level.position || 1e9) - (b.level && b.level.position || 1e9));
    o.packs = s.packs.map((p) => ({ name: p.name, tier: p.tier, points: p.points }));
    o.created = X.M.LEVELS.filter((l) => l.rank > 0 && (lower(l.publisher) === s.key || list(l.creators).some((c) => lower(nameOf(c)) === s.key))).map((l) => ({ id: l.id, position: l.rank, name: l.name }));
  }
  return o;
}
// A country's or clan's page: its players, every level they beat (first one to beat it, and when) and the levels they made.
// AREDL's country / clan rankings: by points, by levels completed, and by the hardest level completed.
function groupRanks(X, groups, key) {
  const rows = groups.map((g) => {
    const ks = new Set(g.members.map((m) => m.key)), done = new Set();
    for (const r of X.M.BASE) if (ks.has(lower(r.user))) { const L = X.lv(r.lvl); if (L) done.add(L); }
    const hard = Math.min(1e9, ...[...done].map((L) => (L.rank > 0 ? L.rank : 1e9)));
    return { k: g.k, pts: g.members.reduce((a, m) => a + m.total_points, 0), lp: g.members.reduce((a, m) => a + (m.level_points || 0), 0), n: done.size, hard };
  });
  const rank = (f, desc) => { const o = rows.slice().sort((a, b) => (desc ? f(b) - f(a) : f(a) - f(b))); const me = rows.find((r) => r.k === key); return me ? o.indexOf(me) + 1 : null; };
  return { points: rank((r) => r.pts, true), count: rank((r) => r.n, true), hardest: rank((r) => r.hard, false), level_points: r2(rows.find((r) => r.k === key)?.lp || 0) };
}
// the leaderboard columns of a country or clan: how many different levels its players beat, the hardest one, points without packs
function groupCols(X, members) {
  const ks = new Set(members.map((m) => m.key)), done = new Set();
  for (const r of X.M.BASE) if (ks.has(lower(r.user))) { const L = X.lv(r.lvl); if (L && L.rank > 0) done.add(L); }
  const top = [...done].sort((a, b) => a.rank - b.rank)[0];
  return { extremes: done.size, hardest: top ? { id: top.id, position: top.rank, name: top.name } : null, level_points: r2(members.reduce((a, m) => a + (m.level_points || 0), 0)) };
}
function groupOut(X, members, B) {
  const ks = new Set(members.map((m) => m.key)), done = new Map();
  for (const r of X.M.BASE) {
    if (!ks.has(lower(r.user))) continue; const L = X.lv(r.lvl); if (!L) continue;
    const at = +r.at || 0, cur = done.get(L.id);
    if (!cur || (at && (!cur.at || at < cur.at))) done.set(L.id, { L, user: r.user, at, video: /^https?:\/\//.test(str(r.video)) ? r.video : null });
  }
  const completed = [...done.values()].sort((a, b) => (a.L.rank || 1e9) - (b.L.rank || 1e9)).map((d) => ({ level: { id: d.L.id, position: d.L.rank > 0 ? d.L.rank : null, name: d.L.name, points: X.pts(d.L) }, first_by: d.user, achieved_at: d.at > 0 ? new Date(d.at).toISOString() : null, verifier: d.L.verifier || null, video_url: d.video }));
  const created = X.M.LEVELS.filter((l) => [l.publisher, ...list(l.creators).map(nameOf)].some((n) => ks.has(lower(n)))).map((l) => ({ id: l.id, position: l.rank > 0 ? l.rank : null, name: l.name, points: X.pts(l) }));
  const players = members.slice().sort((a, b) => b.total_points - a.total_points).map((m) => Object.assign(userOut(X, m, false), { featured_badge: B.featured(m.name) }));
  return { members: players, completed, created };
}
function paginate(arr, q) {
  const per = Math.max(1, Math.min(200, parseInt(q.get("per_page") || "50", 10) || 50)), pages = Math.max(1, Math.ceil(arr.length / per));
  const page = Math.max(1, Math.min(pages, parseInt(q.get("page") || "1", 10) || 1));
  return { data: arr.slice((page - 1) * per, page * per), page, per_page: per, pages, total: arr.length };
}
function findLevel(X, raw) {
  const s = decodeURIComponent(raw).trim();
  if (/^#\d+$/.test(s)) return X.M.LEVELS.find((l) => l.rank === +s.slice(1)) || null;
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
  ["GET", "/api/v2/countries", "Countries ranked by the points of their players."],
  ["GET", "/api/v2/packs", "Packs with their tier, levels and bonus points."],
  ["GET", "/api/v2/clans", "Clans with their members and total points."],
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
    Health: S({ status: t("ok when the API works"), version: t("API version"), online_data: b("true when the list saved by the admins was read"), levels: i("Number of levels"), records: i("Number of records"), players: i("Players on the leaderboard"), time: t("Server time (ISO 8601)") }),
    LevelRef: S({ id: { type: ["integer", "string"], description: "Level ID" }, position: nul(i("Position on the list, null for pending levels")), name: t("Level name") }),
    Song: S({ name: nul(t("Song as written on the site")), newgrounds_id: nul(i("Newgrounds song ID")), url: nul(t("Link to the song")) }),
    Level: S({ id: { type: ["integer", "string"], description: "Level ID" }, position: nul(i("Position on the list, null for pending levels")), name: t("Level name"), points: n("List points (#1 = 500.0)"), pending: b("true for levels in the Pending list"), legacy: b("true for levels in the Legacy list"), upcoming: b("true for pending levels that are still being made and have no level ID"), platformer: b("true for platformer levels"), level_id: nul(i("In-game level ID")), verifier: nul(t("Verifier")), publisher: nul(t("Publisher")), creators: arr(t("Creator")), tags: arr(t("Tag")), song: ref("Song"), thumbnail: nul(t("Thumbnail image URL")), url: t("Link to the level on the site") }),
    Record: S({ level: nul(ref("LevelRef")), submitted_by: S({ name: t("Player name"), country: t("Two-letter country code"), clan_tag: nul(t("Clan tag")) }), video_url: nul(t("Completion video")), youtube_id: nul(t("YouTube video ID")), is_verification: b("true when this is the verification"), achieved_at: nul(t("When it was added (ISO 8601), null for old records")) }),
    LevelDetails: { allOf: [ref("Level"), S({ description: nul(t("Level description")), verification: nul(ref("Record")), records_count: i("Records including the verification"), records: arr(ref("Record")), packs: arr(S({ name: t("Pack name"), tier: t("Pack tier") })) })] },
    LeaderboardEntry: S({ name: t("Player name"), discord_avatar_decoration: nul(t("Discord avatar decoration asset of the player (from their linked Discord account, kept current through AREDL). Picture: https://cdn.discordapp.com/avatar-decoration-presets/<asset>.png")), rank: nul(i("Rank (tied players share a rank)")), country: t("Two-letter country code"), country_name: t("Country name"), clan: nul(S({ tag: nul(t("Clan tag")), name: nul(t("Clan name")) })), total_points: n("Level points plus pack points"), level_points: n("Points from completed levels"), pack_points: n("Half of the points of every finished pack"), extremes: i("Main list levels completed"), verifications: i("Levels verified"), hardest: nul(ref("LevelRef")), url: t("Profile link") }),
    Profile: { allOf: [ref("LeaderboardEntry"), S({ records: arr(ref("Record")), packs: arr(S({ name: t("Pack name"), tier: t("Pack tier"), points: n("Pack points") })), created: arr(ref("LevelRef")) })] },
    LeaderboardPage: S({ data: arr(ref("LeaderboardEntry")), page: i("Current page"), per_page: i("Rows per page"), pages: i("Number of pages"), total: i("Rows in total") }),
    Country: S({ rank: i("Rank"), country: t("Two-letter country code"), country_name: t("Country name"), total_points: n("Total points of its players"), players: i("Players"), extremes: i("Levels completed by its players") }),
    Pack: S({ name: t("Pack name"), tier: t("iron, silver (Gold), cobalt (Ruby), sapphire, pearl or diamond"), points: n("Bonus points for finishing it"), levels: arr(Object.assign({}, ref("LevelRef"))), victors: arr(S({ name: t("Player"), country: t("Two-letter country code"), finished_at: nul(t("When the last level of the pack was added (ISO 8601)")) })) }),
    Clan: S({ tag: nul(t("Clan tag")), name: nul(t("Clan name")), description: nul(t("Description")), leader: nul(t("Leader")), members: arr(S({ name: t("Player"), total_points: n("Their points") })), total_points: n("Total points of the members") }),
    Index: S({ name: t("API name"), version: t("Version"), docs: t("Documentation link"), endpoints: arr(S({ method: t("HTTP method"), path: t("Path"), description: t("What it does") })) })
  };
  const ok = (k, desc) => ({ 200: { description: desc || "Success", content: { "application/json": { schema: k } } } });
  const nf = { 404: { description: "Not found", content: { "application/json": { schema: ref("Error") } } } };
  const q = (name, desc, type) => ({ name, in: "query", required: false, description: desc, schema: { type: type || "string" } });
  const pth = (name, desc) => ({ name, in: "path", required: true, description: desc, schema: { type: "string" } });
  const op = (tag, summary, description, responses, parameters) => ({ get: { tags: [tag], summary, description, operationId: summary.replace(/\W+/g, "-").toLowerCase(), parameters: parameters || [], responses } });
  const paths = {
    "/": op("Overview", "API index", "Lists every endpoint of the API.", ok(ref("Index"))),
    "/health": op("Overview", "Health check", "Whether the API is up and how much data it has.", ok(ref("Health"))),
    "/levels": op("List - Levels", "List all levels", "Every level: the main list in order, then legacy, then pending levels.", ok(arr(ref("Level"))), [q("legacy", "false leaves out legacy levels", "boolean"), q("pending", "false leaves out pending levels", "boolean")]),
    "/levels/{id}": op("List - Levels", "Get level details", "One level with its verification, every record and the packs it is in.", Object.assign(ok(ref("LevelDetails")), nf), [pth("id", "The level ID (149250574), its position (#3, written %233) or its exact name")]),
    "/levels/{id}/records": op("List - Records", "List records", "The records on one level, the verification included.", Object.assign(ok(arr(ref("Record"))), nf), [pth("id", "The level ID, its position (#3) or its exact name")]),
    "/leaderboard": op("List", "Leaderboard", "Players ranked by total points (level points plus pack points).", ok(ref("LeaderboardPage")), [q("page", "Page number, from 1", "integer"), q("per_page", "Rows per page, 1 to 200 (default 50)", "integer"), q("name_filter", "Only names containing this text"), q("country", "Two-letter country code, e.g. us")]),
    "/countries": op("List", "Leaderboard - Countries", "Countries ranked by the total points of their players.", ok(arr(ref("Country")))),
    "/clans": op("List", "Leaderboard - Clans", "Clans with their members and total points.", ok(arr(ref("Clan")))),
    "/users/{name}/badges": op("List", "Achievements", "Every AREDL badge for one player, locked or unlocked, with the date it was unlocked and what earned it.", Object.assign(ok({ type: "object" }), nf), [pth("name", "Player name (not case sensitive)")]),
    "/users/{name}": op("List", "Profile", "One player: rank, points, country, clan, completed levels, created levels and finished packs.", Object.assign(ok(ref("Profile")), nf), [pth("name", "Player name (not case sensitive)")]),
    "/changelog": op("List", "Changelog", "Every placement, raise, lowering and removal on the list, newest first.", ok(arr(S({ date: nul(t("Date as M/D/YYYY")), kind: nul(t("placed, raised, lowered or removed")), level: S({ id: nul(i("Level ID")), name: nul(t("Level name")) }), from: nul(i("Old position")), to: nul(i("New position")), above: nul(S({ id: i("Level ID"), name: t("Level name") })), below: nul(S({ id: i("Level ID"), name: t("Level name") })), platformer: b("true when the level is a platformer level") })))),
    "/team": op("List", "List editors", "The list team, grouped by role.", ok(arr(S({ role: t("Role, e.g. Owner, Leaders, Verifiers"), members: arr(t("Player name")) })))),
    "/tags": op("List", "Tags", "The tags levels can have, with their description and category (?list=classic or platformer).", ok({ type: "array", items: { type: "object", properties: { id: { type: "string" }, list_id: { type: "string" }, name: { type: "string" }, description: { type: "string" }, category: { type: "string" } } } })),
    "/decorations": op("List", "Avatar decorations", "Discord avatar decorations of players who linked their Discord account, keyed by lowercase player name.", ok({ type: "object", additionalProperties: t("Decoration picture URL") })),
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
    "| **List - Pack Tiers** | Endpoints to fetch the Timmylist packs and their tiers |", "",
    "## Usage",
    "The API is public and read-only: no account or key is needed, and it can be called from any website. Data refreshes about every 90 seconds, so please cache what you can and link back to " + SITE + " when you show it. Points use the same table as the site (#1 = 500.0), and a player's total adds half of the points of every pack they finished, like the leaderboard.", ""
  ].join("\n");
  return { openapi: "3.1.0", info: { title: "Timmylist API", version: VERSION, description, license: { name: "MIT", identifier: "MIT" } }, servers: [{ url: SITE + "/api/v2", description: "Timmylist" }],
    tags: [{ name: "Overview", description: "The API index and a health check" }, { name: "List", description: "Leaderboards and player profiles. For levels data, refer to [List - Levels.](#get-/levels)" }, { name: "List - Levels", description: "Endpoints for fetching levels on the Timmylist" }, { name: "List - Records", description: "Endpoints for fetching records" }, { name: "List - Pack Tiers", description: "Endpoints to fetch the Timmylist packs" }],
    paths, components: { schemas } };
}

export async function onRequest(ctx) {
  const req = ctx.request, url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "GET" && req.method !== "HEAD") return err(405, "Only GET is supported.");
  const parts = url.pathname.replace(/^\/api\/v2\/?/, "").split("/").filter(Boolean), q = url.searchParams;
  if (parts[0] === "docs") return ctx.env.ASSETS.fetch(new Request(url.origin + "/api-docs.html"));
  if (parts[0] === "openapi.json") return json(openapi());
  if (!parts.length) return json({ name: "Timmylist API", version: VERSION, docs: SITE + "/api/v2/docs", endpoints: ENDPOINTS.map(([m, path, d]) => ({ method: m, path, description: d })) });
  let X;
  try { X = await model(ctx.env, url.origin); } catch (e) { return err(503, "The list couldn't be loaded right now. Try again in a minute."); }
  const M = X.M;
  switch (parts[0]) {
    case "health": return json({ status: "ok", version: VERSION, online_data: !!M.online, levels: M.LEVELS.length, records: M.BASE.length, players: X.board.length, time: new Date().toISOString() });
    case "levels": {
      if (!parts[1]) { const main = M.LEVELS.filter((l) => l.rank > 0), leg = M.LEVELS.filter((l) => l.legacy), pend = M.LEVELS.filter((l) => !(l.rank > 0) && !l.legacy).concat(M.SOON); let ls = main; if (q.get("legacy") !== "false") ls = ls.concat(leg); if (q.get("pending") !== "false") ls = ls.concat(pend); return json(ls.map((l) => levelBrief(X, l))); }
      const L = findLevel(X, parts[1]); if (!L) return err(404, "Level not found.");
      const recs = M.BASE.filter((r) => r.lvl === L.id).map((r) => recordOut(X, r));
      if (parts[2] === "records") return json(recs);
      if (parts[2]) return err(404, "Unknown endpoint.");
      const ver = recs.find((r) => r.is_verification) || null;
      return json(Object.assign(levelBrief(X, L), { description: L.desc || null, verification: ver, records_count: recs.length, records: recs.filter((r) => !r.is_verification),
        packs: X.packOut.filter((p) => p.levels.some((l) => l.id === L.id)).map((p) => ({ name: p.name, tier: p.tier })) }));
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
      const B = await badges(X, ctx.env, url.origin);
      if (parts[2] === "badges") { if (!s && !M.LEVELS.some((l) => lower(l.verifier) === k)) return err(404, "Player not found."); return json(Object.assign({ name: s ? s.name : decodeURIComponent(parts[1]), featured_badge: B.featured(k) }, B.all(k))); }
      if (!s) { const known = M.LEVELS.some((l) => lower(l.verifier) === k || lower(l.publisher) === k) || !!M.players[k]; if (!known) return err(404, "Player not found."); return json({ name: decodeURIComponent(parts[1]), discord_avatar_decoration: decoOf(M, k), rank: null, total_points: 0, level_points: 0, pack_points: 0, extremes: 0, verifications: 0, hardest: null, clan: null, records: [], packs: [], created: [], country: X.cc(k), country_name: countryName(M, X.cc(k)), featured_badge: B.featured(k) }); }
      return json(Object.assign(userOut(X, s, true), { featured_badge: B.featured(s.name) }));
    }
    case "countries": {
      const by = new Map(); for (const s of X.board) { const c = X.cc(s.key); const o = by.get(c) || { country: c, country_name: countryName(M, c), total_points: 0, players: 0, extremes: 0 }; o.total_points = r2(o.total_points + s.total_points); o.players++; o.extremes += s.main; by.set(c, o); }
      const out = [...by.values()].sort((a, b) => b.total_points - a.total_points); out.forEach((o, i) => { o.rank = i + 1; Object.assign(o, groupCols(X, X.board.filter((st) => X.cc(st.key) === o.country))); });
      if (parts[1]) {
        const c = lower(decodeURIComponent(parts[1])), o = out.find((x) => x.country === c);
        if (!o) return err(404, "No players from that country yet.");
        const B = await badges(X, ctx.env, url.origin);
        const groups = out.map((x) => ({ k: x.country, members: X.board.filter((st) => X.cc(st.key) === x.country) }));
        return json(Object.assign({}, o, groupOut(X, X.board.filter((st) => X.cc(st.key) === c), B), { ranks: groupRanks(X, groups, c) }));
      }
      return json(out);
    }
    case "packs": return json(X.packOut.map((p) => ({ name: p.name, tier: p.tier, color: p.color, points: p.points, levels: p.levels.map((l) => ({ id: l.id, position: l.rank > 0 ? l.rank : null, name: l.name, points: X.pts(l) })),
      victors: [...X.stats.values()].filter((st) => st.packs.includes(p)).map((st) => { const at = Math.max(0, ...st.records.filter((r) => p.levels.some((l) => l.id === X.lv(r.lvl)?.id)).map((r) => +r.at || 0)); return { name: st.name, country: X.cc(st.key), finished_at: at > 0 ? new Date(at).toISOString() : null }; }).sort((a, b) => (a.finished_at || "~").localeCompare(b.finished_at || "~")) })));
    case "changelog": return json(M.changelog.map((c) => ({ date: c.d || null, kind: c.k || null, level: { id: c.id ?? null, name: c.n || null }, from: c.from ?? null, to: c.to ?? null, above: c.above ? { id: c.above.id, name: c.above.n } : null, below: c.below ? { id: c.below.id, name: c.below.n } : null, platformer: !!(c.plat || (M.lvById.get(c.id) && /plat/i.test(String(M.lvById.get(c.id).mode || "")))) })).reverse());
    case "team": return json((M.team || []).filter((t) => t && t.role).map((t) => ({ role: String(t.role), members: (t.names || []).filter(Boolean).map(String) })));
    case "tags": {
      // AREDL's level tags for one list (?list=classic or platformer): name, description and category, in AREDL's order
      const pl = String(url.searchParams.get("list") || parts[1] || "").toLowerCase() === "platformer";
      const out = (pl ? TAGS.platformer : TAGS.classic).map((t) => ({ id: t.name, list_id: pl ? "platformer" : "classic", name: t.name, description: t.description, category: t.category }));
      return new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
    }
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
      const out = (M.bounties || []).map((b) => { const L = X.lv(b.lvl); if (!L) return null;
        const who = M.BASE.filter((r) => X.lv(r.lvl) === L && lower(r.user) !== lower(L.verifier));
        return { id: String(b.id || ""), kind: ["bounty", "weekly", "monthly", "event"].includes(b.kind) ? b.kind : "bounty", difficulty: ["easy", "medium", "hard"].includes(b.diff) ? b.diff : "medium",
          level: levelBrief(X, L), goal: +b.goal || 0, reward: b.reward ? String(b.reward) : null, ends_at: +b.until > 0 ? new Date(+b.until).toISOString() : null, added_at: +b.ts > 0 ? new Date(+b.ts).toISOString() : null, posted_by: b.by ? String(b.by) : null,
          completions: who.map((r) => ({ name: r.user, featured_badge: B.featured(r.user), country: X.cc(lower(r.user)), achieved_at: +r.at > 0 ? new Date(+r.at).toISOString() : null, video_url: /^https?:\/\//.test(str(r.video)) ? r.video : null })) };
      }).filter(Boolean);
      return json(out);
    }
    case "clans": if (parts[1]) {
      const t = lower(decodeURIComponent(parts[1])), c = M.clans.find((x) => lower(x.tag) === t || lower(x.name) === t);
      if (!c) return err(404, "Clan not found.");
      const B = await badges(X, ctx.env, url.origin), mem = (c.members || []).map((m) => X.stats.get(lower(typeof m === "string" ? m : m && m.name))).filter(Boolean);
      const g = groupOut(X, mem, B);
      const groups = M.clans.map((x) => ({ k: x, members: (x.members || []).map((m) => X.stats.get(lower(typeof m === "string" ? m : m && m.name))).filter(Boolean) }));
      g.ranks = groupRanks(X, groups, c);
      return json(Object.assign({ tag: c.tag || null, name: c.name || null, description: c.desc || c.description || null, leader: c.leader || null, total_points: r2(mem.reduce((a, m) => a + m.total_points, 0)) }, g));
    } else return json(M.clans.map((c) => { const mem = (c.members || []).map((m) => { const s = X.stats.get(lower(m)); return { name: s ? s.name : m, total_points: s ? s.total_points : 0 }; }); return { tag: c.tag || null, name: c.name || null, description: c.desc || c.description || null, leader: c.leader || null, ...groupCols(X, (c.members || []).map((m) => X.stats.get(lower(typeof m === "string" ? m : m && m.name))).filter(Boolean)), members: mem, total_points: r2(mem.reduce((a, m) => a + m.total_points, 0)) }; }).sort((a, b) => b.total_points - a.total_points));
    default: return err(404, "Unknown endpoint. See " + SITE + "/api/v2/docs");
  }
}

// the Discord bot (/api/discord) reads the same numbers
export { model, levelBrief, userOut, findLevel };
