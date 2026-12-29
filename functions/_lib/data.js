// The list everything on the server works with. It is rebuilt from the starting list that ships inside classic.html, plus
// everything staff saved online (the "approved" collection in Firestore: edited/added/removed levels, packs, clans, players,
// accepted records), read through store.js. When there is nothing to read at all, the copy in snapshot.js is shown.
import { readDb, readSince, shared, docObj, timed } from "./store.js";
import { SNAPSHOT } from "./snapshot.js";
import { COUNTRIES, OTHERS } from "./countries.js";
import { TAGS } from "./tags.js";
import { tiersOn } from "./tiers.js";
export const SITE = "https://www.timmylist.org";
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const lower = (s) => String(s == null ? "" : s).toLowerCase();
export const ytId = (u) => { const m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/.exec(String(u || "")); return m ? m[1] : ""; };

// ---- the page that ships with the site (index.html) ----
// The React site (v3) keeps the old single page at /classic and the list data inside it, so try that first.
async function classicHtml(env, origin) {
  for (const path of ["/classic", "/"]) {
    try {
      const r = await env.ASSETS.fetch(new Request(origin + path, { headers: { accept: "text/html" } }));
      if (!r.ok) continue;
      const t = await r.text();
      if (t.indexOf('<script id="state"') >= 0) return t;
    } catch (e) { /* try the next one */ }
  }
  throw new Error("no state");
}
let PAGE = { t: 0, v: null };
export async function loadPage(env, origin) {
  if (PAGE.v && PAGE.t > Date.now()) return PAGE.v;
  const html = await classicHtml(env, origin);
  const SO = '<script id="state" type="application/json">', a = html.indexOf(SO);
  if (a < 0) throw new Error("no state");
  const state = JSON.parse(html.slice(a + SO.length, html.indexOf("</script>", a)));
  const us = (/var US_FLAG="(data:image\/png;base64,[A-Za-z0-9+\/=]+)"/.exec(html) || [])[1] || "";
  let links = {}; try { links = JSON.parse((/var LINKS=(\{[^}]*\});/.exec(html) || [])[1] || "{}"); } catch (e) { /* none */ }
  const names = {};
  const cm = /"((?:[a-z]{2}:[^|"]+\|)+[a-z]{2}:[^|"]+)"\.split\("\|"\)/.exec(html);
  if (cm) for (const x of cm[1].split("|")) { const i = x.indexOf(":"); names[x.slice(0, i)] = x.slice(i + 1); }
  let pid = "", key = "";
  try { const c = await (await env.ASSETS.fetch(new Request(origin + "/firebase-config.js"))).text(); pid = (/projectId["']?\s*:\s*["']([^"']+)/.exec(c) || [])[1] || ""; key = (/apiKey["']?\s*:\s*["']([^"']+)/.exec(c) || [])[1] || ""; } catch (e) { /* offline copy only */ }
  const v = { state, us, links, names, pid, key };
  PAGE = { t: Date.now() + (pid ? 6 * 3600e3 : 30e3), v }; // the file only changes with an update of the site, and that starts new workers
  return v;
}

const fsBase = (p) => "https://firestore.googleapis.com/v1/projects/" + p.pid + "/databases/(default)/documents/";
const keyQ = (p) => (p.key ? "key=" + encodeURIComponent(p.key) : "");
// Linked Discord accounts: account id -> decoration picture (AREDL shows Discord's avatar decoration over the profile picture).
// The decoration is looked up on AREDL's public API by Discord ID (AREDL updates it on every login there);
// the copy saved when the player linked Discord on Timmylist is used when AREDL has none.
const DECO_URL = (asset) => "https://cdn.discordapp.com/avatar-decoration-presets/" + asset + ".png";
/** what AREDL has: Discord ID -> asset or "". Asked for once every half an hour, for everyone. */
const aredlDecos = (ids) => shared("decos", 30 * 60e3, async (old) => {
  const out = {};
  await Promise.all(ids.slice(0, 30).map(async (did) => {
    out[did] = (old && old[did]) || ""; // the last answer, when asking fails
    try {
      const r = await timed("https://api.aredl.net/v2/api/users/" + did, 2500);
      if (r.ok) { const j = await r.json(); out[did] = /^[A-Za-z0-9_-]{1,64}$/.test(String(j.discord_avatar_decoration || "")) ? String(j.discord_avatar_decoration) : ""; }
      else if (r.status === 404) out[did] = "";
    } catch (e) { /* the last answer */ }
  }));
  return out;
}).catch(() => ({}));
function decosOf(accounts, aredl) {
  const out = {};
  for (const id of Object.keys(accounts)) {
    const o = accounts[id], own = /^(https:\/\/cdn\.discordapp\.com\/avatar-decoration-presets\/[A-Za-z0-9_-]+\.png)/.exec(String(o.deco || ""));
    const theirs = aredl[String(o.id || "")];
    if (theirs) out[id] = DECO_URL(theirs); else if (own) out[id] = own[1];
  }
  return out;
}

const DEFAULT_PACKS = [
  { name: "Top 3 Pack", tier: "sapphire", levels: [149250574, 148610891, 150579680] },
  { name: "Hard Pack", tier: "cobalt", levels: [151371019, 148056777, -9] },
  { name: "Classic Pack", tier: "silver", levels: [145410317, 147791692, 145410325, -8] },
  { name: "Starter Pack", tier: "iron", levels: [145429777, 147389028, 148612833] },
];
const DEFAULT_CLANS = [{ tag: "TML", name: "Timmylist Team", members: ["zZephyrGMD", "omni"] }];

/** is this level on the platformer list? */
export const isPlat = (l) => /plat/i.test(String((l && l.mode) || ""));
let MODEL = { t: 0, v: null, id: "", until: 0 };
/** somebody who just saved something wants to see it: the next loadModel gives the list from after `since`, when a worker here has it */
export async function wantSince(since) { if (since > 0 && since < Date.now() + 5000 && MODEL.v && MODEL.v.seen < since && (await readSince(since).catch(() => false))) MODEL.t = 0; }
export async function loadModel(env, origin, fresh) {
  if (!fresh && MODEL.v && MODEL.t > Date.now()) return MODEL.v;
  const pg = await loadPage(env, origin), db = pg.pid ? await readDb(pg, fresh) : null;
  const aredl = db ? await aredlDecos([...new Set(Object.values(db.docs.discord).map((o) => String(o.id || "")).filter((x) => /^\d{5,25}$/.test(x)))]) : {};
  const id = (db ? db.ver : "snapshot") + JSON.stringify(aredl), t = db ? Math.max(db.next, Date.now() + 1000) : Date.now() + 20e3;
  // the same saved things as the last time give the same list
  if (!(MODEL.v && MODEL.id === id && MODEL.until > Date.now())) {
    try { MODEL = Object.assign(build(pg, db && db.docs, aredl), { id }); }
    catch (e) { if (!MODEL.v) MODEL = Object.assign(build(pg, null, {}), { id }); } // something saved can't be read: keep the last list
  }
  MODEL.t = t;
  // loaded: the saved records were read just now, so BASE is complete and up to date (merging and renaming players needs that)
  Object.assign(MODEL.v, { loaded: !!db && db.good, seen: db ? db.seen : 0 });
  return MODEL.v;
}
/** the list out of the documents in the database (by collection and ID), or the snapshot without them */
function build(pg, docs, aredl) {
  const st = JSON.parse(JSON.stringify(docs ? pg.state : Object.assign({}, SNAPSHOT, { avatars: pg.state.avatars })));
  let LEVELS = (st.levels || []).map((l) => Object.assign({ _k: l.id }, l));
  let ALL = null, BASE = (Array.isArray(st.records) ? st.records : []).map((r) => Object.assign({}, r));
  let changelog = Array.isArray(st.changelog) ? st.changelog.slice() : [], team = Array.isArray(st.team) ? st.team : [], avatars = Object.assign({}, st.avatars || {}), grants = {}, bounties = [];
  let soon = Array.isArray(st.soon) ? st.soon : [];
  let packs = Array.isArray(st.packs) ? st.packs : null, tiers = null, clans = Array.isArray(st.clans) ? st.clans : null, players = st.players || {};
  let tags = TAGS, addedKeys = new Set(), people = {}, removed = [], levelsTs = 0;
  const IDMAP = {}; // IDs levels had before
  let online = false, teamTs = 0, bans = {}, until = Date.now() + 3600e3;
  const decos = {};
  if (docs) {
    const ds = Object.values(docs.approved).map((o) => Object.assign({}, o)).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    const cfg = {}; for (const o of ds) if (o.cfg && o.cfg !== "img") cfg[o.cfg] = JSON.parse(JSON.stringify(o).replace(/"Omnicost"/g, '"omni"')); // v482: Omnicost is now omni
    const mapId = (x) => (Object.prototype.hasOwnProperty.call(IDMAP, x) ? IDMAP[x] : x);
    const byKey = (k) => LEVELS.find((l) => String(l._k) === String(k)) || null;
    const lv = (id) => LEVELS.find((l) => l.id === id) || null;
    if (cfg.levels) {
      const c = cfg.levels, gone = [], info = c.gone || {}, idNow = (k) => (c.idmap || {})[k] || +k; addedKeys = new Set(Object.keys(c.added || {}).map(String)); levelsTs = +c.ts || 0;
      for (const k of c.removed || []) { const l = byKey(k); if (l) { gone.push(l.id); LEVELS.splice(LEVELS.indexOf(l), 1); removed.push(Object.assign({}, l, (c.patch || {})[k], { _k: +k, id: idNow(k) })); } }
      for (const k of Object.keys(info)) if (info[k] && info[k].lv) removed.push(Object.assign({}, info[k].lv, { _k: +k, id: idNow(k) })); // removed by staff, kept so they can be put back
      removed = removed.map((l) => Object.assign(l, { goneAt: +(info[l._k] || {}).at || 0, goneBy: String((info[l._k] || {}).by || "") }));
      for (const k of Object.keys(c.added || {})) { if (byKey(k)) continue; const o = Object.assign({}, c.added[k]); o._k = +k; o.id = +k; o.creators = o.creators || []; LEVELS.push(o); }
      for (const k of Object.keys(c.patch || {})) { const l = byKey(k); if (l) for (const f of Object.keys(c.patch[k])) l[f] = c.patch[k][f]; }
      for (const k of Object.keys(c.idmap || {})) { const l = byKey(k); if (!l) continue; IDMAP[k] = c.idmap[k]; const old = l.id; if (old !== c.idmap[k]) { l.id = c.idmap[k]; for (const r of BASE) if (r.lvl === old) r.lvl = l.id; } }
      // an ID the level had in between (its ID was changed more than once): records saved with that one still belong to it
      for (const o of Object.keys(c.oldids || {})) { const l = byKey(c.oldids[o]); if (l && l.id !== +o && !lv(+o)) IDMAP[o] = l.id; }
      if (gone.length) BASE = BASE.filter((r) => gone.indexOf(r.lvl) < 0);
      // tags staff saved in the level editor (a comma string, like the classic site)
      for (const l of LEVELS) if (typeof l.tagstr === "string") l.tags = l.tagstr.split(/\s*,\s*/).filter(Boolean).slice(0, 12);
      const ord = c.order || [];
      if (ord.length) { const pos = {}; ord.forEach((k, i) => { pos[String(k)] = i; }); LEVELS = LEVELS.map((l, i) => ({ l, i, p: pos[String(l._k)] !== undefined ? pos[String(l._k)] : 1e6 + i })).sort((a, b) => a.p - b.p || a.i - b.i).map((x) => x.l); }
      if (Array.isArray(c.cl)) changelog = changelog.concat(c.cl);
      online = true;
    }
    // a picture staff uploaded in the level editor is saved online instead of in /a/: /thumbs/<level>.jpg hands it out
    for (const o of ds) if (o.cfg === "img" && o.k !== undefined) { const l = byKey(o.k); if (l) l.img = "/thumbs/" + encodeURIComponent(o.k) + ".jpg?v=" + (+o.ts || 0).toString(36); }
    if (cfg.team && Array.isArray(cfg.team.team)) { team = cfg.team.team; teamTs = +cfg.team.ts || 0; }
    if (cfg.bans && cfg.bans.names && typeof cfg.bans.names === "object") {
      // Players staff banned (Staff > Players). Someone who was put on the list team after their ban is back, so that ban is over.
      const back = new Set(team.flatMap((t) => (t && t.names) || []).map((n) => lower(n).trim()));
      for (const k of Object.keys(cfg.bans.names)) { const b = cfg.bans.names[k] || {}; if (+b.until > Date.now()) until = Math.min(until, +b.until); if (!(back.has(lower(k)) && !b.hold && +(cfg.team || {}).ts > +b.t) && !(+b.until > 0 && +b.until < Date.now())) bans[lower(k)] = { name: String(b.n || k), t: +b.t || 0 }; }
    }
    if (cfg.people && cfg.people.names && typeof cfg.people.names === "object") people = cfg.people.names; // placeholder players staff made
    if (cfg.avatars && cfg.avatars.avatars) Object.assign(avatars, cfg.avatars.avatars);
    if (cfg.tags && Array.isArray(cfg.tags.classic) && Array.isArray(cfg.tags.platformer)) tags = { classic: cfg.tags.classic, platformer: cfg.tags.platformer };
    if (cfg.badges && cfg.badges.grants && typeof cfg.badges.grants === "object") grants = cfg.badges.grants;
    if (cfg.bounties && Array.isArray(cfg.bounties.list)) bounties = cfg.bounties.list;
    if (cfg.soon && Array.isArray(cfg.soon.soon)) soon = cfg.soon.soon;
    if (cfg.packs && cfg.packs.packs) packs = cfg.packs.packs; if (cfg.packs && cfg.packs.tiers) tiers = cfg.packs.tiers;
    if (cfg.clans && cfg.clans.clans) clans = cfg.clans.clans;
    if (cfg.players && cfg.players.players) players = cfg.players.players;
    const pf = docs.profiles || {}, dd = decosOf(docs.discord || {}, aredl);
    for (const k of Object.keys(pf)) {
      const a = String(pf[k].avatar || ""); if (/^data:image\//.test(a) || /^https:\/\//.test(a)) avatars[k] = a;
      // a player's own country, unless an admin set their flag after it (same rule as the classic site, v514)
      const cc = String(pf[k].cc || "").toLowerCase(), pt = +pf[k].ts || 0, cur = (players && players[k]) || null;
      if (/^[a-z]{2}$/.test(cc) && !(cur && +cur.t > pt)) players = Object.assign({}, players, { [k]: Object.assign({}, cur || {}, { cc }) });
    }
    for (const k of Object.keys(pf)) { const u = String(pf[k].uid || ""); if (u && dd[u]) { decos[k] = dd[u]; if (k === "omnicost") decos.omni = dd[u]; } }
    for (const o of ds) {
      if (o.cfg) continue;
      if (o.user && String(o.user).toLowerCase() === "omnicost") o.user = "omni"; // v482: Omnicost is now omni
      if (typeof o.lvl === "number") o.lvl = mapId(o.lvl);
      if (o.user === "__unverified") { const L = lv(o.lvl); if (L && !cfg.levels) L.unverified = !o.rm; continue; }
      if (!lv(o.lvl) || !o.user) continue;
      const u = lower(o.user), has = BASE.some((r) => r.lvl === o.lvl && lower(r.user) === u);
      if (o.dt) { if (has && +o.at > 0) for (const r of BASE) if (r.lvl === o.lvl && lower(r.user) === u) { r.at = +o.at; r.up = +o.ts || 0; } continue; }
      if (o.rm) { if (has) BASE = BASE.filter((r) => !(r.lvl === o.lvl && lower(r.user) === u)); }
      else if (!has) BASE.push({ lvl: o.lvl, user: String(o.user).slice(0, 30), video: /^https?:\/\//.test(o.video || "") ? o.video : "", at: o.nd ? 0 : +(o.at || o.ts) || 0, dev: o.dev === "Mobile" ? "Mobile" : "", ct: +o.ct > 0 ? Math.round(+o.ct) : 0, cr: +o.ts || 0, up: +o.ts || 0, ...(+o.sa > 0 ? { sa: +o.sa } : {}), ...(o.hv ? { hv: true } : {}), ...(o.cv === false ? { cv: false } : {}) });
      else for (const r of BASE) if (r.lvl === o.lvl && lower(r.user) === u) {
        r.up = +o.ts || 0;
        if (o.nv) r.video = ""; // staff took the video out
        if (o.hv !== undefined) r.hv = !!o.hv;
        if (o.cv === false) r.cv = false; else if (o.cv) delete r.cv; // AREDL's "Completion Time Verified", on unless staff turned it off
        if (/^https?:\/\//.test(o.video || "")) r.video = o.video;
        if (o.dev) r.dev = o.dev === "Mobile" ? "Mobile" : "";
        if (+o.ct > 0) r.ct = Math.round(+o.ct); // a platformer time that was beaten
      }
    }
    // AREDL hides a banned player's records everywhere. A level they verified keeps its verification video. ALL still has them, for staff who rename or merge that player.
    ALL = BASE;
    if (ALL.some((r) => r.hv)) BASE = ALL.map((r) => (r.hv ? Object.assign({}, r, { video: "" }) : r)); // "Hide Video": only the staff see it
    if (Object.keys(bans).length) BASE = BASE.filter((r) => !bans[lower(r.user)] || lower((lv(r.lvl) || {}).verifier) === lower(r.user));
  }
  // positions: the classic and the platformer list count on their own; legacy and pending (unverified) levels have none
  let n = 0, np = 0;
  LEVELS.forEach((l) => { l.rank = l.unverified || l.legacy ? 0 : isPlat(l) ? ++np : ++n; });
  const lvById = new Map(LEVELS.map((l) => [l.id, l])), byId = lvById.get.bind(lvById), hasId = lvById.has.bind(lvById);
  lvById.get = (id) => byId(id) || (id in IDMAP ? byId(IDMAP[id]) : undefined); lvById.has = (id) => hasId(id) || (id in IDMAP && hasId(IDMAP[id])); // an ID it had before finds it too
  // Pending levels staff add under "Soon" (not finished yet, so no level ID). They are only shown in the Pending list:
  // kept apart from LEVELS so they never count for badges, verifications or the leaderboard.
  const names = new Set(LEVELS.map((l) => lower(l.name).trim())), SOON = [];
  for (const x of soon) {
    const name = String((x && x.name) || "").trim().slice(0, 60), k = lower(name); if (!name || names.has(k)) continue; names.add(k);
    let h = 7; for (const ch of k) h = (h * 31 + ch.codePointAt(0)) % 900000000;
    SOON.push({ id: -(100000000 + h), name, verifier: String(x.by || "").trim().slice(0, 40), publisher: "", creators: [], tags: [], desc: String(x.note || "").trim().slice(0, 300), nlwe: x.est || "", unverified: true, upcoming: true, rank: 0 });
  }
  const m = { bans, teamTs, decos, SOON, LEVELS, BASE, ALL: ALL || BASE, packs: (packs || DEFAULT_PACKS).map((k) => ({ name: k.name, tier: k.tier || "iron", color: /^#[0-9a-f]{6}$/i.test(k.color || "") ? k.color : null, desc: String(k.desc || "").slice(0, 300), levels: [...new Set((k.levels || []).filter((i) => lvById.has(i)).map((i) => lvById.get(i).id))] })).filter((k) => k.name && k.levels.length), clans: (clans || DEFAULT_CLANS), players, pg, online, lvById, changelog, team, avatars, grants, bounties, tags, addedKeys, people, removed, levelsTs, packsRaw: packs || DEFAULT_PACKS, soonRaw: soon, tiers: { classic: tiersOn(tiers, "classic"), platformer: tiersOn(tiers, "platformer") } };
  return { v: m, until };
}

// ---- points (same table the site uses: #1 = 5000) ----
let PTS = null;
export async function loadPts(env, origin) {
  if (PTS) return PTS;
  const html = await classicHtml(env, origin);
  const m = /var AREDL_PTS=\[([0-9.,\s]+)\]/.exec(html);
  PTS = m ? m[1].split(",").map(Number) : [];
  return PTS;
}
export const ptsOf = (tbl, rank) => (rank >= 1 && rank <= tbl.length ? tbl[rank - 1] : 0);

export const countryName = (M, cc) => COUNTRIES[lower(cc)] || OTHERS[lower(cc)] || String(cc).toUpperCase();

// ---- pictures ----
export function b64(buf) {
  const u = new Uint8Array(buf); let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
export async function fsDoc(M, path, fields) {
  const p = M.pg; if (!p.pid) return null;
  const url = fsBase(p) + path + "?" + (fields || []).map((f) => "mask.fieldPaths=" + encodeURIComponent(f)).join("&") + "&" + keyQ(p);
  try { const r = await timed(url, 2500); if (!r.ok) return null; return docObj(await r.json()); } catch (e) { return null; }
}
// a level's picture as a data: address (index.html ships "/a/xxxx.jpg" files, admin-added ones live online)
export async function levelImage(env, origin, M, l) {
  try {
    if (l.img && l.img[0] === "/" && !l.img.startsWith("/thumbs/")) {
      const r = await env.ASSETS.fetch(new Request(origin + l.img));
      if (!r.ok) return "";
      const ct = r.headers.get("content-type") || (/\.png$/i.test(l.img) ? "image/png" : "image/jpeg");
      return "data:" + ct + ";base64," + b64(await r.arrayBuffer());
    }
    if (l.img && /^data:image\/(png|jpe?g)/.test(l.img)) return l.img;
    const d = await fsDoc(M, "approved/cfg_img_" + encodeURIComponent(l._k), ["img"]);
    if (d && /^data:image\/(png|jpe?g)/.test(d.img || "")) return d.img;
  } catch (e) { /* no picture */ }
  return "";
}
// the player's avatar: their saved profile first, then the list's avatar table
export async function avatarOf(M, p, key) {
  const ids = [key]; for (const a of Object.keys(M.pg.links || {})) if (lower(M.pg.links[a]) === key) ids.push(a);
  for (const id of ids) {
    if (!/^[a-z0-9_.\- ]{1,40}$/i.test(id)) continue;
    const d = await fsDoc(M, "profiles/" + encodeURIComponent(id), ["avatar", "cc", "st"]);
    if (d && /^data:image\/(png|jpe?g)/.test(d.avatar || "")) return { avatar: d.avatar, cc: d.cc || "" };
  }
  const base = (M.pg.state.avatars || {})[key];
  if (base && /^data:image\/(png|jpe?g)/.test(base)) return { avatar: base, cc: "" };
  if (/^[a-z0-9_.\- ]{1,40}$/i.test(key)) {
    const d = await fsDoc(M, "approved/cfg_avatars", ["avatars.`" + key + "`"]);
    const a = d && d.avatars && d.avatars[key];
    if (a && /^data:image\/(png|jpe?g)/.test(a)) return { avatar: a, cc: "" };
  }
  return { avatar: "", cc: "" };
}
export async function flagImage(M, cc) {
  if (cc === "us" && M.pg.us) return M.pg.us;
  if (!/^[a-z]{2}$/.test(cc)) return "";
  try { const r = await timed("https://flagcdn.com/w80/" + cc + ".png", 1500); if (r.ok) return "data:image/png;base64," + b64(await r.arrayBuffer()); } catch (e) { /* no flag */ }
  return "";
}

// short fingerprint so the picture's address changes whenever what it shows changes
export function fingerprint(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

export const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|facebot|embedly|discord|telegram|whatsapp|skype|slack|vkshare|pinterest|linkedin|mastodon|lemmy|bluesky|bsky|iframely|curl|wget|python|node-fetch|go-http|java\/|okhttp|headless|lighthouse|google-inspectiontool|bingpreview|applebot|duckduck|yandex|baidu/i;
