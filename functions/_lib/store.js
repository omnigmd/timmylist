// Reading the database as little as possible.
// Firestore's free plan stops after 50,000 reads a day, and reading the whole list costs one read for every saved thing. So:
//  - everyone in the same Cloudflare data center shares one copy (this worker's memory, and Cloudflare's cache), checked once a minute
//  - a check only asks Firestore how many documents there are and what their save times add up to: one read per collection.
//    When that changed, the documents saved since then are read, and everything only when that doesn't explain the change
//  - when Firestore can't be read (no reads left for today, or it is down), the last good copy stays on the site, however old it is
const CHECK = 60e3, RETRY = 20e3, FULL = 6 * 3600e3, BLIND = 10 * 60e3, MARGIN = 10 * 60e3;
const COLS = [
  // every saved list edit and record, without the uploaded pictures (/thumbs hands those out)
  { id: "approved", mask: ["cfg", "lvl", "user", "video", "ts", "at", "rm", "dt", "nd", "order", "patch", "added", "removed", "idmap", "packs", "tiers", "soon", "clans", "players", "k", "cl", "team", "avatars", "grants", "list", "dev", "ct", "cv", "names", "nv", "hv", "oldids", "gone", "classic", "platformer", "sa"] },
  { id: "profiles", mask: ["avatar", "cc", "ts", "uid"] },
  { id: "discord", mask: ["deco", "id", "ts"] },
];

/** the fields of a saved list edit or record, without the uploaded pictures */
export const LIST_FIELDS = COLS[0].mask;
export function fromFs(v) {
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
export const docObj = (d) => fromFs({ mapValue: { fields: (d && d.fields) || {} } }) || {};
export async function timed(url, ms, init) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, Object.assign({ signal: ac.signal }, init)); } finally { clearTimeout(to); }
}

// ---- Cloudflare's cache: what one worker keeps, every worker in the same data center can use ----
const box = () => (typeof caches !== "undefined" && caches.default) || null;
const addr = (name) => "https://www.timmylist.org/__kept/1/" + name;
async function kept(name) {
  try { const c = box(), r = c ? await c.match(addr(name)) : null; return r ? await r.json() : null; } catch (e) { return null; }
}
async function keep(name, v) {
  try { const c = box(); if (c) await c.put(addr(name), new Response(JSON.stringify(v), { headers: { "content-type": "application/json", "cache-control": "public, max-age=2592000" } })); } catch (e) { /* only slower without it */ }
}

/** One answer for everyone, asked for again after `ms` (`load` gets the last one). When that fails, the last good one is used.
    `since`: somebody changed it at that time, so look whether another worker of this data center has a newer one. */
const MEM = new Map();
export async function shared(name, ms, load, since) {
  let m = MEM.get(name);
  if (m && Date.now() < m.next && !(since > m.t)) return m.v;
  const k = await kept(name);
  if (k && (!m || k.t > m.t)) { m = { v: k.v, t: k.t, next: k.t + ms }; MEM.set(name, m); if (Date.now() < m.next) return m.v; }
  if (m && Date.now() < m.next) return m.v;
  if (m) m.next = Date.now() + Math.min(ms, RETRY); // while this request asks, the others go on with what they have
  try { const v = await load(m && m.v); await share(name, ms, v); return v; } catch (e) { if (m) return m.v; throw e; }
}
/** save a new answer right away, for example after a change */
export async function share(name, ms, v) {
  const t = Date.now();
  MEM.set(name, { v, t, next: t + ms });
  await keep(name, { v, t });
}

// ---- Firestore ----
const root = (p) => "https://firestore.googleapis.com/v1/projects/" + p.pid + "/databases/(default)/documents";
const keyQ = (p) => (p.key ? "key=" + encodeURIComponent(p.key) : "");
const idOf = (d) => decodeURIComponent(String(d.name || "").split("/").pop());
const fail = (what, r) => Object.assign(new Error(what + " " + r.status), { status: r.status });
const ask = (p, what, body) => timed(root(p) + ":" + what + "?" + keyQ(p), 3500, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** "how many:sum of their save times" */
async function mark(p, c) {
  const r = await ask(p, "runAggregationQuery", { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: c.id }] }, aggregations: [{ alias: "n", count: {} }, { alias: "s", sum: { field: { fieldPath: "ts" } } }] } });
  if (!r.ok) throw fail(c.id, r);
  const j = await r.json(), f = j && j[0] && j[0].result && j[0].result.aggregateFields, num = (v) => Number((v && (v.integerValue ?? v.doubleValue)) || 0);
  if (!f || !f.n) throw new Error(c.id + " no count");
  return num(f.n) + ":" + num(f.s);
}
const tally = (docs) => { let n = 0, s = 0; for (const d of Object.values(docs)) if (typeof d.ts === "number") { n++; s += d.ts; } return [n, s]; };

async function all(p, c) {
  const out = {};
  let token = "";
  for (let i = 0; i < 10; i++) {
    const r = await timed(root(p) + "/" + c.id + "?pageSize=300&" + c.mask.map((f) => "mask.fieldPaths=" + f).join("&") + (token ? "&pageToken=" + encodeURIComponent(token) : "") + "&" + keyQ(p), 3500);
    if (!r.ok) throw fail(c.id, r);
    const j = await r.json();
    for (const d of j.documents || []) out[idOf(d)] = docObj(d);
    token = j.nextPageToken || "";
    if (!token) break;
  }
  return out;
}
/** `old` plus what was saved after it, or null when that doesn't explain the new mark (something was deleted, or a wrong clock) */
async function since(p, c, old, was, is) {
  if (!was) return null;
  const from = Math.max(0, ...Object.values(old).map((d) => +d.ts || 0)) - MARGIN;
  if (from <= 0) return null;
  const r = await ask(p, "runQuery", { structuredQuery: { select: { fields: c.mask.map((f) => ({ fieldPath: f })) }, from: [{ collectionId: c.id }], where: { fieldFilter: { field: { fieldPath: "ts" }, op: "GREATER_THAN", value: { integerValue: String(from) } } }, limit: 200 } });
  if (!r.ok) return null;
  const out = Object.assign({}, old);
  for (const x of await r.json()) if (x && x.document) out[idOf(x.document)] = docObj(x.document);
  const [n0, s0] = was.split(":").map(Number), [n1, s1] = is.split(":").map(Number), a = tally(old), b = tally(out);
  return b[0] - a[0] === n1 - n0 && b[1] - a[1] === s1 - s0 ? out : null;
}

// { ver, docs: { approved, profiles, discord } by document id, mark, full: when everything was read, seen: when it was last known
//   to be right, next: when to look again, good: whether the last look worked, blind: Firestore doesn't tell us marks }
let DB = null, BUSY = 0;
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const hasList = (docs) => Object.values(docs.approved || {}).some((d) => d.cfg === "levels");
async function readAll(p, prev) {
  const docs = {}, marks = {};
  let blind = false;
  await Promise.all(COLS.map(async (c) => {
    // the mark first: whatever is saved while the rest is read makes the next check find a difference
    marks[c.id] = await mark(p, c).catch((e) => { if (e.status === 400 || e.status === 403) blind = true; return null; });
    try { docs[c.id] = await all(p, c); } catch (e) { if (c.id === "approved") throw e; docs[c.id] = (prev && prev.docs[c.id]) || {}; marks[c.id] = null; }
  }));
  return { docs, mark: marks, full: Date.now(), blind };
}
async function check(p, db) {
  if (db.blind) return readAll(p, db);
  const marks = await Promise.all(COLS.map((c) => mark(p, c)));
  const docs = Object.assign({}, db.docs), now = {};
  let changed = false;
  for (const [i, c] of COLS.entries()) {
    now[c.id] = marks[i];
    if (marks[i] === db.mark[c.id]) continue;
    changed = true;
    docs[c.id] = (await since(p, c, db.docs[c.id], db.mark[c.id], marks[i])) || (await all(p, c));
  }
  return changed ? { docs, mark: now, full: db.full, blind: false } : null;
}

/** Somebody saved something at `since`: when another worker of this data center has read the database after that, use what it read.
    This never asks Firestore anything. True when there is something newer now. */
export async function readSince(since) {
  if (!DB || !(since > DB.seen)) return false;
  const h = await kept("head"); if (!h || !(h.seen > DB.seen)) return false;
  if (h.ver !== DB.ver) { const b = await kept("body"); if (!b || b.ver !== h.ver) return false; DB = b; }
  Object.assign(DB, { seen: h.seen, next: h.seen + (DB.blind ? BLIND : CHECK), good: true }); return true;
}
/** The saved documents. `fresh`: read all of them now. null when nothing could be read and there is no copy either. */
export async function readDb(p, fresh) {
  if (!fresh && DB && Date.now() < DB.next) return DB;
  // a page asks for several things at once: the first request reads the list, the others wait for it
  for (let i = 0; !fresh && !DB && BUSY > Date.now() - 5000 && i < 25; i++) await nap(200);
  if (!fresh && DB && Date.now() < DB.next) return DB;
  if (!DB) BUSY = Date.now();
  const adopt = (d) => (DB = Object.assign(d, { next: d.seen + (d.blind ? BLIND : CHECK), good: true }));
  if (!fresh || !DB) {
    // another worker in this data center may have looked already
    const h = await kept("head");
    if (h && (!DB || h.seen > DB.seen)) {
      if (DB && DB.ver === h.ver) adopt(Object.assign(DB, { seen: h.seen }));
      else { const b = await kept("body"); if (b && b.ver === h.ver) adopt(Object.assign(b, { seen: h.seen })); }
    }
    if (!fresh && DB && Date.now() < DB.next) { BUSY = 0; return DB; }
  }
  if (DB) DB.next = Date.now() + RETRY; // while this request looks, the others go on with what they have
  const seen = Date.now(), prev = DB;
  try {
    const d = fresh || !prev || seen - prev.full > FULL ? await readAll(p, prev) : await check(p, prev);
    if (!d) adopt(Object.assign(prev, { seen }));
    else if (prev && hasList(prev.docs) && !hasList(d.docs)) return prev; // staff are saving the list this very moment (it is replaced, not changed): look again soon
    else { adopt(Object.assign(d, { ver: seen.toString(36) + Math.random().toString(36).slice(2, 8), seen })); await keep("body", { ver: d.ver, docs: d.docs, mark: d.mark, full: d.full, blind: d.blind }); }
    await keep("head", { ver: DB.ver, seen });
  } catch (e) {
    if (!DB) return null;
    DB.good = false; DB.next = Date.now() + RETRY;
  } finally { BUSY = 0; }
  return DB;
}
