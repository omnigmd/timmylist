// Shared data for the link-preview pages (profile + level). It rebuilds the same list the site shows:
// the starting list that ships inside index.html, plus everything the admins saved online (the "approved"
// collection in Firestore: edited/added/removed levels, packs, clans, players, accepted records).
// Everything is best effort: if the online copy can't be read, the list from index.html is used on its own.
export const SITE = "https://www.timmylist.org";
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const lower = (s) => String(s == null ? "" : s).toLowerCase();
export const ytId = (u) => { const m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/.exec(String(u || "")); return m ? m[1] : ""; };

function fromFs(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromFs);
  if ("mapValue" in v) { const o = {}, f = v.mapValue.fields || {}; for (const k of Object.keys(f)) o[k] = fromFs(f[k]); return o; }
  return null;
}
const docObj = (d) => fromFs({ mapValue: { fields: (d && d.fields) || {} } }) || {};

async function timed(url, ms) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { signal: ac.signal }); } finally { clearTimeout(to); }
}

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
async function loadPage(env, origin) {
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
  PAGE = { t: Date.now() + 120000, v };
  return v;
}

const fsBase = (p) => "https://firestore.googleapis.com/v1/projects/" + p.pid + "/databases/(default)/documents/";
const keyQ = (p) => (p.key ? "key=" + encodeURIComponent(p.key) : "");
const MASK = ["cfg", "lvl", "user", "video", "ts", "at", "rm", "dt", "nd", "order", "patch", "added", "removed", "idmap", "packs", "soon", "clans", "players", "k", "cl", "team", "avatars", "grants", "list"];

async function loadApproved(p) {
  const docs = [];
  let token = "";
  for (let i = 0; i < 6; i++) {
    const url = fsBase(p) + "approved?pageSize=300&" + MASK.map((f) => "mask.fieldPaths=" + f).join("&") + (token ? "&pageToken=" + encodeURIComponent(token) : "") + "&" + keyQ(p);
    const r = await timed(url, 3500);
    if (!r.ok) throw new Error("approved " + r.status);
    const j = await r.json();
    for (const d of j.documents || []) docs.push(docObj(d));
    token = j.nextPageToken || "";
    if (!token) break;
  }
  return docs;
}

async function loadProfiles(p) {
  const out = {};
  let token = "";
  for (let i = 0; i < 4; i++) {
    const url = fsBase(p) + "profiles?pageSize=300&mask.fieldPaths=avatar&mask.fieldPaths=cc&mask.fieldPaths=ts&mask.fieldPaths=uid" + (token ? "&pageToken=" + encodeURIComponent(token) : "") + "&" + keyQ(p);
    const r = await timed(url, 3500);
    if (!r.ok) break;
    const j = await r.json();
    for (const d of j.documents || []) { const id = decodeURIComponent(String(d.name || "").split("/").pop()); out[id] = docObj(d); }
    token = j.nextPageToken || "";
    if (!token) break;
  }
  return out;
}

// Linked Discord accounts: account id -> decoration picture (AREDL shows Discord's avatar decoration over the profile picture).
// The decoration is looked up on AREDL's public API by Discord ID (AREDL updates it on every login there);
// the copy saved when the player linked Discord on Timmylist is used when AREDL has none.
const DECO_URL = (asset) => "https://cdn.discordapp.com/avatar-decoration-presets/" + asset + ".png";
const AREDL_DECO = new Map(); // discord id -> { v: asset or "", t: expiry }
async function aredlDeco(did) {
  const hit = AREDL_DECO.get(did);
  if (hit && hit.t > Date.now()) return hit.v;
  let v = hit ? hit.v : "";
  try {
    const r = await timed("https://api.aredl.net/v2/api/users/" + did, 2500);
    if (r.ok) { const j = await r.json(); v = /^[A-Za-z0-9_-]{1,64}$/.test(String(j.discord_avatar_decoration || "")) ? String(j.discord_avatar_decoration) : ""; }
    else if (r.status === 404) v = "";
  } catch (e) { /* keep the last answer */ }
  AREDL_DECO.set(did, { v, t: Date.now() + 30 * 60 * 1000 });
  return v;
}
async function loadDecos(p) {
  const out = {};
  const r = await timed(fsBase(p) + "discord?pageSize=300&mask.fieldPaths=deco&mask.fieldPaths=id&" + keyQ(p), 3500);
  if (!r.ok) return out;
  const j = await r.json();
  await Promise.all((j.documents || []).map(async (d) => {
    const id = decodeURIComponent(String(d.name || "").split("/").pop()), o = docObj(d), did = String(o.id || "");
    const own = /^(https:\/\/cdn\.discordapp\.com\/avatar-decoration-presets\/[A-Za-z0-9_-]+\.png)/.exec(String(o.deco || ""));
    const fromAredl = /^\d{5,25}$/.test(did) ? await aredlDeco(did) : "";
    if (fromAredl) out[id] = DECO_URL(fromAredl);
    else if (own) out[id] = own[1];
  }));
  return out;
}

const DEFAULT_PACKS = [
  { name: "Top 3 Pack", tier: "sapphire", levels: [149250574, 148610891, 150579680] },
  { name: "Hard Pack", tier: "cobalt", levels: [151371019, 148056777, -9] },
  { name: "Classic Pack", tier: "silver", levels: [145410317, 147791692, 145410325, -8] },
  { name: "Starter Pack", tier: "iron", levels: [145429777, 147389028, 148612833] },
];
const DEFAULT_CLANS = [{ tag: "TML", name: "Timmylist Team", members: ["zZephyrGMD", "omni"] }];

let MODEL = { t: 0, v: null };
export async function loadModel(env, origin, fresh) {
  if (!fresh && MODEL.v && MODEL.t > Date.now()) return MODEL.v;
  const pg = await loadPage(env, origin), st = JSON.parse(JSON.stringify(pg.state));
  let LEVELS = (st.levels || []).map((l) => Object.assign({ _k: l.id }, l));
  let BASE = (Array.isArray(st.records) ? st.records : []).map((r) => Object.assign({}, r));
  let changelog = Array.isArray(st.changelog) ? st.changelog.slice() : [], team = Array.isArray(st.team) ? st.team : [], avatars = Object.assign({}, st.avatars || {}), grants = {}, bounties = [];
  let soon = Array.isArray(st.soon) ? st.soon : [];
  let packs = Array.isArray(st.packs) ? st.packs : null, clans = Array.isArray(st.clans) ? st.clans : null, players = st.players || {};
  let online = false, loaded = false; // loaded: the saved records were read, so BASE is complete
  const decos = {};
  if (pg.pid) {
    try {
      const ds = (await loadApproved(pg)).sort((a, b) => (a.ts || 0) - (b.ts || 0));
      const cfg = {}; for (const o of ds) if (o.cfg && o.cfg !== "img") cfg[o.cfg] = JSON.parse(JSON.stringify(o).replace(/"Omnicost"/g, '"omni"')); // v482: Omnicost is now omni
      const IDMAP = {}, mapId = (x) => (Object.prototype.hasOwnProperty.call(IDMAP, x) ? IDMAP[x] : x);
      const byKey = (k) => LEVELS.find((l) => String(l._k) === String(k)) || null;
      const lv = (id) => LEVELS.find((l) => l.id === id) || null;
      if (cfg.levels) {
        const c = cfg.levels, gone = [];
        for (const k of c.removed || []) { const l = byKey(k); if (l) { gone.push(l.id); LEVELS.splice(LEVELS.indexOf(l), 1); } }
        for (const k of Object.keys(c.added || {})) { if (byKey(k)) continue; const o = Object.assign({}, c.added[k]); o._k = +k; o.id = +k; o.creators = o.creators || []; LEVELS.push(o); }
        for (const k of Object.keys(c.patch || {})) { const l = byKey(k); if (l) for (const f of Object.keys(c.patch[k])) l[f] = c.patch[k][f]; }
        for (const k of Object.keys(c.idmap || {})) { const l = byKey(k); if (!l) continue; IDMAP[k] = c.idmap[k]; const old = l.id; if (old !== c.idmap[k]) { l.id = c.idmap[k]; for (const r of BASE) if (r.lvl === old) r.lvl = l.id; } }
        if (gone.length) BASE = BASE.filter((r) => gone.indexOf(r.lvl) < 0);
        // tags staff saved in the level editor (a comma string, like the classic site)
        for (const l of LEVELS) if (typeof l.tagstr === "string") l.tags = l.tagstr.split(/\s*,\s*/).filter(Boolean).slice(0, 12);
        const ord = c.order || [];
        if (ord.length) { const pos = {}; ord.forEach((k, i) => { pos[String(k)] = i; }); LEVELS = LEVELS.map((l, i) => ({ l, i, p: pos[String(l._k)] !== undefined ? pos[String(l._k)] : 1e6 + i })).sort((a, b) => a.p - b.p || a.i - b.i).map((x) => x.l); }
        if (Array.isArray(c.cl)) changelog = changelog.concat(c.cl);
        online = true;
      }
      if (cfg.team && Array.isArray(cfg.team.team)) team = cfg.team.team;
      if (cfg.avatars && cfg.avatars.avatars) Object.assign(avatars, cfg.avatars.avatars);
      if (cfg.badges && cfg.badges.grants && typeof cfg.badges.grants === "object") grants = cfg.badges.grants;
      if (cfg.bounties && Array.isArray(cfg.bounties.list)) bounties = cfg.bounties.list;
      if (cfg.soon && Array.isArray(cfg.soon.soon)) soon = cfg.soon.soon;
      if (cfg.packs && cfg.packs.packs) packs = cfg.packs.packs;
      if (cfg.clans && cfg.clans.clans) clans = cfg.clans.clans;
      if (cfg.players && cfg.players.players) players = cfg.players.players;
      try {
        const pf = await loadProfiles(pg);
        for (const k of Object.keys(pf)) {
          const a = String(pf[k].avatar || ""); if (/^data:image\//.test(a) || /^https:\/\//.test(a)) avatars[k] = a;
          // a player's own country, unless an admin set their flag after it (same rule as the classic site, v514)
          const cc = String(pf[k].cc || "").toLowerCase(), pt = +pf[k].ts || 0, cur = (players && players[k]) || null;
          if (/^[a-z]{2}$/.test(cc) && !(cur && +cur.t > pt)) players = Object.assign({}, players, { [k]: Object.assign({}, cur || {}, { cc }) });
        }
        try {
          const dd = await loadDecos(pg);
          for (const k of Object.keys(pf)) { const u = String(pf[k].uid || ""); if (u && dd[u]) { decos[k] = dd[u]; if (k === "omnicost") decos.omni = dd[u]; } }
        } catch (e) { /* no decorations */ }
      } catch (e) { /* pictures from index.html only */ }
      for (const o of ds) {
        if (o.cfg) continue;
        if (o.user && String(o.user).toLowerCase() === "omnicost") o.user = "omni"; // v482: Omnicost is now omni
        if (typeof o.lvl === "number") o.lvl = mapId(o.lvl);
        if (o.user === "__unverified") { const L = lv(o.lvl); if (L && !cfg.levels) L.unverified = !o.rm; continue; }
        if (!lv(o.lvl) || !o.user) continue;
        const u = lower(o.user), has = BASE.some((r) => r.lvl === o.lvl && lower(r.user) === u);
        if (o.dt) { if (has && +o.at > 0) for (const r of BASE) if (r.lvl === o.lvl && lower(r.user) === u) r.at = +o.at; continue; }
        if (o.rm) { if (has) BASE = BASE.filter((r) => !(r.lvl === o.lvl && lower(r.user) === u)); }
        else if (!has) BASE.push({ lvl: o.lvl, user: String(o.user).slice(0, 30), video: /^https?:\/\//.test(o.video || "") ? o.video : "", at: o.nd ? 0 : +(o.at || o.ts) || 0 });
        else if (/^https?:\/\//.test(o.video || "")) for (const r of BASE) if (r.lvl === o.lvl && lower(r.user) === u) r.video = o.video;
      }
      loaded = true;
    } catch (e) { /* keep index.html's copy */ }
  }
  // ranks: legacy and pending (unverified) levels are not ranked
  let n = 0;
  LEVELS.forEach((l, i) => { if (l.unverified || l.legacy) { l.rank = 0; } else { n++; l.rank = n; } });
  const lvById = new Map(LEVELS.map((l) => [l.id, l]));
  // Pending levels staff add under "Soon" (not finished yet, so no level ID). They are only shown in the Pending list:
  // kept apart from LEVELS so they never count for badges, verifications or the leaderboard.
  const names = new Set(LEVELS.map((l) => lower(l.name).trim())), SOON = [];
  for (const x of soon) {
    const name = String((x && x.name) || "").trim().slice(0, 60), k = lower(name); if (!name || names.has(k)) continue; names.add(k);
    let h = 7; for (const ch of k) h = (h * 31 + ch.codePointAt(0)) % 900000000;
    SOON.push({ id: -(100000000 + h), name, verifier: String(x.by || "").trim().slice(0, 40), publisher: "", creators: [], tags: [], desc: String(x.note || "").trim().slice(0, 300), unverified: true, upcoming: true, rank: 0 });
  }
  const m = { loaded, decos, SOON, LEVELS, BASE, packs: (packs || DEFAULT_PACKS).map((k) => ({ name: k.name, tier: k.tier || "iron", color: /^#[0-9a-f]{6}$/i.test(k.color || "") ? k.color : null, levels: (k.levels || []).filter((i) => lvById.has(i)) })).filter((k) => k.name && k.levels.length), clans: (clans || DEFAULT_CLANS), players, pg, online, lvById, changelog, team, avatars, grants, bounties };
  MODEL = { t: Date.now() + 90000, v: m };
  return m;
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
const r1 = (x) => Math.round(x * 10) / 10;

// Everything the profile card and link preview need for one player name.
export async function profileOf(env, origin, rawName) {
  const M = await loadModel(env, origin), tbl = await loadPts(env, origin);
  const want = lower(rawName).trim();
  const stats = new Map();
  for (const r of M.BASE) {
    const L = M.lvById.get(r.lvl); if (!L || !(L.rank > 0)) continue;
    const k = lower(r.user); let s = stats.get(k);
    if (!s) { s = { k, u: r.user, p: 0, done: new Set() }; stats.set(k, s); }
    if (!s.done.has(L.id)) { s.done.add(L.id); s.p += ptsOf(tbl, L.rank); }
  }
  for (const s of stats.values()) {
    s.p = Math.round(s.p * 100) / 100;
    s.ver = M.LEVELS.filter((l) => lower(l.verifier) === s.k).length;
    let b = 0;
    for (const pk of M.packs) if (pk.levels.length && pk.levels.every((id) => s.done.has(id))) { let t = 0; for (const id of pk.levels) t += ptsOf(tbl, M.lvById.get(id).rank); b += t / 2; }
    s.pb = r1(b);
  }
  const all = [...stats.values()].sort((a, b) => b.p - a.p || b.ver - a.ver || a.u.localeCompare(b.u)).sort((a, b) => (b.p + b.pb) - (a.p + a.pb));
  const me = stats.get(want) || null;
  const cc = (k) => { const pi = M.players[k] || {}; return pi.cc || "us"; };
  const myCc = cc(want);
  const rank = me ? all.findIndex((s) => s.k === want) + 1 : 0;
  const crank = me ? all.filter((s) => cc(s.k) === myCc).findIndex((s) => s.k === want) + 1 : 0;
  const done = me ? M.LEVELS.filter((l) => me.done.has(l.id)).sort((a, b) => a.rank - b.rank) : [];
  const made = M.LEVELS.filter((l) => l.rank > 0 && (lower(l.verifier) === want || lower(l.publisher) === want || (l.creators || []).some((c) => lower(typeof c === "string" ? c : c && (c.name || c.user)) === want)));
  const packsDone = me ? M.packs.filter((pk) => pk.levels.every((id) => me.done.has(id))).length : 0;
  // the clan tag
  let tag = "";
  for (const c of M.clans) if ((c.members || []).some((x) => lower(x) === want) && c.tag) { tag = String(c.tag).slice(0, 5); break; }
  const known = !!me || M.LEVELS.some((l) => lower(l.verifier) === want || lower(l.publisher) === want) || !!M.players[want];
  const lvV = M.LEVELS.find((l) => lower(l.verifier) === want), lvP = M.LEVELS.find((l) => lower(l.publisher) === want);
  const name = me ? me.u : lvV ? lvV.verifier : lvP ? lvP.publisher : String(rawName).trim().slice(0, 40) || "Player";
  return { name, key: want, known, tag, cc: myCc, rank, crank, done: me ? done.length : null, doneLevels: done, packs: me ? packsDone : null, made: made.length, points: me ? r1(me.p + me.pb) : 0, countryName: countryName(M, myCc) };
}

export function countryName(M, cc) {
  if (cc === "us") return "United States of America";
  const n = M.pg.names && M.pg.names[cc];
  if (n) return n;
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(String(cc).toUpperCase()) || String(cc).toUpperCase(); } catch (e) { return String(cc).toUpperCase(); }
}

// ---- pictures ----
export function b64(buf) {
  const u = new Uint8Array(buf); let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
async function fsDoc(M, path, fields) {
  const p = M.pg; if (!p.pid) return null;
  const url = fsBase(p) + path + "?" + (fields || []).map((f) => "mask.fieldPaths=" + encodeURIComponent(f)).join("&") + "&" + keyQ(p);
  try { const r = await timed(url, 2500); if (!r.ok) return null; return docObj(await r.json()); } catch (e) { return null; }
}
// a level's picture as a data: address (index.html ships "/a/xxxx.jpg" files, admin-added ones live online)
export async function levelImage(env, origin, M, l) {
  try {
    if (l.img && l.img[0] === "/") {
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
