// The Timmylist public API (v2), modeled on AREDL's public API (api.aredl.net/v2/api).
// Read-only, no key needed, CORS open. Everything comes from the same list the site shows
// (index.html's list plus what the admins saved online), cached for 90 seconds by loadModel.
//   GET /api/v2                      -> index of endpoints
//   GET /api/v2/health               -> { status, online, levels, records }
//   GET /api/v2/levels               -> every level (main list then pending)
//   GET /api/v2/levels/{id}          -> one level with its verification and records  (id = level ID or position, e.g. "#3")
//   GET /api/v2/levels/{id}/records  -> the records on one level
//   GET /api/v2/leaderboard          -> players ranked by points (?page, ?per_page, ?name_filter, ?country)
//   GET /api/v2/users/{name}         -> one player's profile, completed levels and ranks
//   GET /api/v2/countries            -> countries ranked by points
//   GET /api/v2/packs                -> packs with their levels and bonus points
//   GET /api/v2/clans                -> clans with members and points
//   GET /api/v2/openapi.json         -> OpenAPI 3.1 description
//   GET /api/v2/docs                 -> the documentation page
import { loadModel, loadPts, ptsOf, lower, ytId, countryName, SITE } from "../../_lib/data.js";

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
  const packOut = M.packs.map((pk) => { const ls = pk.levels.map(lv).filter(Boolean); const total = ls.reduce((a, l) => a + pts(l), 0); return { name: pk.name, tier: pk.tier, levels: ls, points: r2(total / 2) }; });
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
  return { M, tbl, lv, pts, stats, board, packOut, cc, clanOf };
}

function levelBrief(X, l) {
  return { id: l.id, position: l.rank > 0 ? l.rank : null, name: l.name, points: X.pts(l), pending: !!l.unverified || !(l.rank > 0), level_id: /^\d+$/.test(str(l.id)) && +l.id > 0 ? +l.id : null,
    verifier: l.verifier || null, publisher: l.publisher || null, creators: list(l.creators).map(nameOf).filter(Boolean), tags: list(l.tags).map(String),
    song: songOf(l), thumbnail: img(l), url: SITE + "/#/level/" + encodeURIComponent(l.id) };
}
function recordOut(X, r) {
  const L = X.lv(r.lvl), k = lower(r.user), cl = X.clanOf(k);
  return { level: L ? { id: L.id, position: L.rank > 0 ? L.rank : null, name: L.name } : null, submitted_by: { name: r.user, country: X.cc(k), clan_tag: cl ? cl.tag || null : null },
    video_url: /^https?:\/\//.test(str(r.video)) ? r.video : null, youtube_id: ytId(r.video) || null, is_verification: !!(L && lower(L.verifier) === k), achieved_at: +r.at > 0 ? new Date(+r.at).toISOString() : null };
}
function userOut(X, s, full) {
  const cl = X.clanOf(s.key), c = X.cc(s.key);
  const o = { name: s.name, rank: s.rank || null, country: c, country_name: countryName(X.M, c), clan: cl ? { tag: cl.tag || null, name: cl.name || null } : null,
    total_points: s.total_points, level_points: s.level_points, pack_points: s.pack_points, extremes: s.main, verifications: s.verified,
    hardest: s.hardest ? { id: s.hardest.id, position: s.hardest.rank, name: s.hardest.name } : null, url: SITE + "/#/player/" + encodeURIComponent(s.name) };
  if (full) {
    o.records = s.records.map((r) => recordOut(X, r)).sort((a, b) => (a.level && a.level.position || 1e9) - (b.level && b.level.position || 1e9));
    o.packs = s.packs.map((p) => ({ name: p.name, tier: p.tier, points: p.points }));
    o.created = X.M.LEVELS.filter((l) => l.rank > 0 && (lower(l.publisher) === s.key || list(l.creators).some((c) => lower(nameOf(c)) === s.key))).map((l) => ({ id: l.id, position: l.rank, name: l.name }));
  }
  return o;
}
function paginate(arr, q) {
  const per = Math.max(1, Math.min(200, parseInt(q.get("per_page") || "50", 10) || 50)), pages = Math.max(1, Math.ceil(arr.length / per));
  const page = Math.max(1, Math.min(pages, parseInt(q.get("page") || "1", 10) || 1));
  return { data: arr.slice((page - 1) * per, page * per), page, per_page: per, pages, total: arr.length };
}
function findLevel(X, raw) {
  const s = decodeURIComponent(raw).trim();
  if (/^#\d+$/.test(s)) return X.M.LEVELS.find((l) => l.rank === +s.slice(1)) || null;
  return X.lv(s) || X.M.LEVELS.find((l) => lower(l.name) === lower(s)) || null;
}

const ENDPOINTS = [
  ["GET", "/api/v2/health", "Status of the API and how much data it has."],
  ["GET", "/api/v2/levels", "Every level: main list in order, then pending levels. ?pending=false hides pending levels."],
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
  const paths = {};
  const p = (name, desc, extra) => Object.assign({ name, in: "query", required: false, description: desc, schema: { type: "string" } }, extra || {});
  for (const [m, path, desc] of ENDPOINTS) {
    const params = [];
    for (const v of (path.match(/\{(\w+)\}/g) || [])) params.push({ name: v.slice(1, -1), in: "path", required: true, schema: { type: "string" } });
    if (path.endsWith("/leaderboard")) params.push(p("page", "Page number (1 or more)"), p("per_page", "Rows per page (1 to 200, default 50)"), p("name_filter", "Only names containing this text"), p("country", "Two-letter country code"));
    if (path.endsWith("/levels")) params.push(p("pending", "false to leave out pending levels"));
    paths[path.replace("/api/v2", "")] = { [m.toLowerCase()]: { summary: desc, parameters: params, responses: { 200: { description: "OK", content: { "application/json": {} } }, 404: { description: "Not found" } } } };
  }
  return { openapi: "3.1.0", info: { title: "Timmylist API", version: VERSION, description: "Public, read-only API for the Timmylist. No key needed. Please cache what you can." }, servers: [{ url: SITE + "/api/v2" }], paths };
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
      if (!parts[1]) { let ls = M.LEVELS; if (q.get("pending") === "false") ls = ls.filter((l) => l.rank > 0); return json(ls.map((l) => levelBrief(X, l))); }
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
      const pg = paginate(b.map((s) => userOut(X, s, false)), q); return json(pg);
    }
    case "users": {
      if (!parts[1]) return err(400, "Add a player name, e.g. /api/v2/users/omni");
      const k = lower(decodeURIComponent(parts[1])).trim(), s = X.stats.get(k);
      if (!s) { const known = M.LEVELS.some((l) => lower(l.verifier) === k || lower(l.publisher) === k) || !!M.players[k]; if (!known) return err(404, "Player not found."); return json({ name: decodeURIComponent(parts[1]), rank: null, total_points: 0, records: [], country: X.cc(k) }); }
      return json(userOut(X, s, true));
    }
    case "countries": {
      const by = new Map(); for (const s of X.board) { const c = X.cc(s.key); const o = by.get(c) || { country: c, country_name: countryName(M, c), total_points: 0, players: 0, extremes: 0 }; o.total_points = r2(o.total_points + s.total_points); o.players++; o.extremes += s.main; by.set(c, o); }
      const out = [...by.values()].sort((a, b) => b.total_points - a.total_points); out.forEach((o, i) => { o.rank = i + 1; }); return json(out);
    }
    case "packs": return json(X.packOut.map((p) => ({ name: p.name, tier: p.tier, points: p.points, levels: p.levels.map((l) => ({ id: l.id, position: l.rank > 0 ? l.rank : null, name: l.name, points: X.pts(l) })) })));
    case "clans": return json(M.clans.map((c) => { const mem = (c.members || []).map((m) => { const s = X.stats.get(lower(m)); return { name: s ? s.name : m, total_points: s ? s.total_points : 0 }; }); return { tag: c.tag || null, name: c.name || null, description: c.desc || c.description || null, leader: c.leader || null, members: mem, total_points: r2(mem.reduce((a, m) => a + m.total_points, 0)) }; }).sort((a, b) => b.total_points - a.total_points));
    default: return err(404, "Unknown endpoint. See " + SITE + "/api/v2/docs");
  }
}
