import { probe as mediaProbe } from "../_lib/mediaprobe.js";
import { sendDm, recordMessage, dmStatus, setBotProfile, call as dcCall } from "../_lib/discorddm.js";
import { recordPosts } from "../_lib/botposts.js";
import { loadModel, loadPts, isPlat } from "../_lib/data.js";
import { shared, share } from "../_lib/store.js";
import { mergeSummary, planMerge } from "../_lib/merge.js";
import { makeKey, readKey, MAX_MINUTES } from "../_lib/apikey.js";
import { COMMAND_DEFS as BOT_COMMANDS } from "../_lib/botcommands.js";
import { staffActions } from "../_lib/staff.js";
// shared with the Discord bot (/api/discord)
export { fsGet, fsSet, fsList, isAdmin, isOwnerUid, playerOf };
// Likes/dislikes, chat and voice-call signalling for The Timmylist (Cloudflare Pages Function, /api/social).
// Writes to Firestore with the same service account the Discord link and live wheel use, so the
// Firestore security rules do not need to change.
//   POST  Authorization: Bearer <Firebase ID token>   body: { a: "<action>", ... }
//   votes                          counts for every level (+ your own votes when signed in)   (no sign-in needed)
//   vote   { lvl, v }              v = 1 like, -1 dislike, 0 clear
//   diag                           step by step health check for the signed-in player
//   inbox  { lite? }               your DM list, blocked list, the room's latest message, and an incoming call
//   msgs   { room | peer, since?, before? }   messages, oldest first
//   send   { room | peer | to, text?, img?, gif?, gw?, gh?, reply? }   img = a JPEG or GIF data URL; gif = a link to a GIF on Giphy or Tenor
//   react  { room | peer | clan, id, e, on }   (16 reactions)
//   edit   { room | peer | clan, id, text }    change your own text message (15 minutes)
//   pin    { room | clan, id, on }             admins (and a clan's leader) pin one message in a room
//   search { room | peer | clan, q }           look through the latest 300 messages of one chat
//   purge  { uid | name, room | clan, hours }  admin: remove everything one player wrote recently
//   room, DM and clan chats take { clan: "<clan id>" } for a clan's own room (members and admins only)
//   msgs in a DM also takes { seen: <id>, typ: 1 } and answers { st: { typ, seen } } (typing + read receipts)
//   img    { room | peer, id }     one image (data URL)
//   del    { room | peer, id }     delete your own message (admins can delete room messages)
//   report { room | peer, id, why? }
//   block  { peer, on }
//   callStart { peer, offer } / callGet { id } / callAnswer { id, answer } / callEnd { id, reason, dur }   voice calls (WebRTC signalling)
//   clipNew { sz, ty, dur, w, h, lv, p } / clipPut { id, i, d } / clipDone { id }   upload a video in pieces (an MP4, MOV or WebM up to 26 MB)
//   clipInfo { id } / clipGet { id, i }      a video's details and comments / one piece of it (no sign-in needed)
//   clipLike { id, on } / clipCm { id, text } / clipCmDel { id, cid } / clipDel { id } / clipMine {}
//   clipCm also takes { r: <comment id> } to reply; lvcList { lv } (no sign-in) / lvcPost { lv, text, r? } / lvcDel { lv, cid }   comments on a level's page
//   clipReport { id: <clip id | "L<level>">, cm?, why?, note? }   a clip, or a comment on a clip or level page
//   notes {} / notes { clear: 1 }   your in-app alerts (replies, @mentions, comments on your videos)
//   profGet { u } (no sign-in) / profSet { bio?, pin? } / profClear { u } (admin)   bio and pinned video
//   progGet { u? } (no sign-in for someone else's) / progSet { lv, p?, c? } / progDel { lv } / progLevel { lv } (no sign-in)   levels you are working on (best %) and ones you say you beat
//   gdLink { peek?, reset?, off? } / gdSync { code, ev:[{lv,p,c}], now?, gd? } (link code, no sign-in) / gdLevels {} (no sign-in)   live Geometry Dash tracking: the Timmylist Live Geode mod sends best % and completions
//   chalGet {} (no sign-in) / chalPost { lv, p, clip? } / chalSet { lv, note } (admin) / chalDel { n } (admin)   this week's challenge level and everyone's best %
//   pollGet {} (no sign-in) / pollVote { id, i } / pollSet { q, o } (admin) / pollEnd { clear? } (admin)   one community poll at a time
//   frOnline {} / frHide { on } / frFeed {}   which friends are on the site now, hide yourself, friends' newest videos
//   frList {} / frReq { to | uid } / frAccept { uid } / frDecline { uid } / frCancel { uid } / frRemove { uid }   friends
//   sugGet {} (no sign-in) / sugAdd { n, l?, u?, t? } / sugVote { id, on } / sugDel { id } / sugPromote { id } (admin)   suggested levels with votes; an admin promotes a winner to the Pending tab
//   audit { act, w?, n? } / auditList {}   admin only: a log of record and list changes (who did what, and when)
//   ctlStop {}              a player ends any session an admin has opened on them
//   v455 Staff Portal (permissions from roles; admins have them all): subOpen {} / lvlInfo { lv } (no sign-in); review: sqEdit { id, video, raw, dev, mod, cid, lk } / sqDiscord { uid } / sqProbe { url }
//     staffMe {} / sqList { pend? } / sqClaim { id, off? } / sqStatus { id, s } / sqNote { id, text } / sqNext {} / sqDecide { id, decision, reason? }
//     subSet { open, why? } / statsGet {} / rolesGet {} / roleSave { id?, n, c, k, hide, p } / roleDel { id } / roleMember { id, uid | name, on }
//     shiftsGet {} / shiftStart { hours } / shiftEnd { id } / shiftSave { id?, uid | name, at, hours } / shiftDel { id } / recurSave { name?, d, h, m, len } / recurDel { id }
//     lvlUpd { lv, id?, t, d, x, del? } / lvlNote { lv, id?, k, x, del? }
//   admin only: mod, modDel, repimg, dismiss, mute, unmute, settings, ctlList, ctlStart { uid }, ctlSend { uid, cmd }, ctlEnd { uid }
//   inbox also takes { pr: {r,sc,th,vw} } (which page the player is on) and { ca: sessionId } (the player's tab joined a session)
// Secrets (already set for Discord linking): FIREBASE_SERVICE_ACCOUNT, FIREBASE_API_KEY
const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = (bytes) => { let s = ""; bytes = new Uint8Array(bytes); for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"); };
const b64uStr = (str) => b64u(enc.encode(str));
const b64uBytes = (s) => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const pemToDer = (pem) => { const b = atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function rs256(pem, data) {
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(pem), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(data)));
}
const json = (o, c = 200) => new Response(JSON.stringify(o), { status: c, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const fail = (c, error, message) => { const e = new Error(error); e.http = c; e.err = error; e.msg = message; return e; };

// ---- small caches that live as long as the worker instance ----
let GTOK = { t: "", exp: 0 }, JWKS = { keys: null, exp: 0 };
const OWNSYNC = new Set();
const IDC = new Map(), ADM = new Map(), NAMES = new Map(), MUTE = new Map(), RATE = new Map();
let VC = { t: 0, v: null }, CFG = { t: 0, v: null };

async function googleToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  if (GTOK.t && GTOK.exp - 60 > now) return GTOK.t;
  const body = { iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3300 };
  const data = b64uStr(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64uStr(JSON.stringify(body));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: data + "." + (await rs256(sa.private_key, data)) }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("google token");
  GTOK = { t: j.access_token, exp: now + 3300 };
  return GTOK.t;
}
// v3 settings "Log out all sessions": a token for Firebase Auth's admin API (identitytoolkit scope), used to revoke a user's sessions
async function authToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const body = { iss: sa.client_email, scope: "https://www.googleapis.com/auth/identitytoolkit", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 600 };
  const data = b64uStr(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64uStr(JSON.stringify(body));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: data + "." + (await rs256(sa.private_key, data)) }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("auth token");
  return j.access_token;
}
// The account's real email in Firebase Auth (accounts made on the old site have a made-up one)
async function authUser(sa, uid) {
  const r = await fetch("https://identitytoolkit.googleapis.com/v1/projects/" + sa.project_id + "/accounts:lookup", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + (await authToken(sa)) }, body: JSON.stringify({ localId: [uid] }) });
  if (!r.ok) throw new Error("lookup " + r.status);
  const j = await r.json(); return (j.users && j.users[0]) || null;
}
// A Firebase custom token: signs the browser in to this account
async function customToken(sa, uid) {
  const now = Math.floor(Date.now() / 1000);
  const body = { iss: sa.client_email, sub: sa.client_email, aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit", iat: now, exp: now + 600, uid };
  const data = b64uStr(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64uStr(JSON.stringify(body));
  return data + "." + (await rs256(sa.private_key, data));
}
// Sign-in check. First choice: verify the Firebase ID token's signature ourselves against Google's public keys
// (needs no API key, so a key restricted to browser referrers can't break it). Fallback: ask Firebase (accounts:lookup).
async function jwks() {
  if (JWKS.keys && JWKS.exp > Date.now()) return JWKS.keys;
  const r = await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
  const j = await r.json();
  if (!j || !Array.isArray(j.keys)) throw new Error("jwks");
  JWKS = { keys: j.keys, exp: Date.now() + 3600 * 1000 };
  return j.keys;
}
async function verifyJwt(token, projectId) {
  const parts = token.split("."); if (parts.length !== 3) return null;
  const head = JSON.parse(dec.decode(b64uBytes(parts[0]))), pay = JSON.parse(dec.decode(b64uBytes(parts[1])));
  if (head.alg !== "RS256" || !head.kid) return null;
  const now = Date.now() / 1000;
  if (pay.aud !== projectId || pay.iss !== "https://securetoken.google.com/" + projectId || !pay.sub || !(pay.exp > now) || pay.iat > now + 300) return null;
  const k = (await jwks()).find((x) => x.kid === head.kid); if (!k) return null;
  const key = await crypto.subtle.importKey("jwk", k, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  return (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64uBytes(parts[2]), enc.encode(parts[0] + "." + parts[1]))) ? String(pay.sub) : null;
}
async function verifyIdToken(idToken, apiKey, projectId) {
  const hit = IDC.get(idToken);
  if (hit && hit.exp > Date.now()) return hit.uid;
  let uid = null;
  try { uid = await verifyJwt(idToken, projectId); } catch (e) { uid = null; }
  if (!uid && apiKey) {
    const r = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + apiKey, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }) });
    const j = await r.json();
    uid = j && j.users && j.users[0] ? j.users[0].localId : null;
  }
  if (uid) { if (IDC.size > 500) IDC.clear(); IDC.set(idToken, { uid, exp: Date.now() + 5 * 60 * 1000 }); }
  return uid;
}

// ---- Firestore REST helpers ----
const root = (sa) => "projects/" + sa.project_id + "/databases/(default)/documents";
const base = (sa) => "https://firestore.googleapis.com/v1/" + root(sa) + "/";
const enp = (p) => p.split("/").map(encodeURIComponent).join("/");
function toFS(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFS) } };
  const f = {}; for (const k in v) f[k] = toFS(v[k]); return { mapValue: { fields: f } };
}
function fromFS(v) {
  if (!v) return null;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("stringValue" in v) return v.stringValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromFS);
  if ("mapValue" in v) { const o = {}, f = v.mapValue.fields || {}; for (const k in f) o[k] = fromFS(f[k]); return o; }
  return null;
}
const fields = (d) => { const o = {}, f = (d && d.fields) || {}; for (const k in f) o[k] = fromFS(f[k]); return o; };
const docId = (d) => decodeURIComponent(d.name.split("/").pop());
async function authz(sa) { return { Authorization: "Bearer " + (await googleToken(sa)), "content-type": "application/json" }; }
async function fsGet(sa, path) {
  const r = await fetch(base(sa) + enp(path), { headers: await authz(sa) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("firestore " + r.status);
  return fields(await r.json());
}
// Write only the named field paths. entries: [[["v", uid], 1], [["c", peer], {..}], [["x"], undefined]]  (undefined deletes that field)
const q1 = (s) => "`" + String(s).replace(/\\/g, "\\\\").replace(/`/g, "\\`") + "`";
async function fsSet(sa, path, entries) {
  const f = {}, mask = [];
  for (const [parts, val] of entries) {
    mask.push(parts.map(q1).join("."));
    if (val === undefined) continue;
    let cur = f;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i];
      if (!cur[k]) cur[k] = { mapValue: { fields: {} } };
      cur = cur[k].mapValue.fields;
    }
    cur[parts[parts.length - 1]] = toFS(val);
  }
  const qs = mask.map((m) => "updateMask.fieldPaths=" + encodeURIComponent(m)).join("&");
  const r = await fetch(base(sa) + enp(path) + "?" + qs, { method: "PATCH", headers: await authz(sa), body: JSON.stringify({ fields: f }) });
  if (!r.ok) throw new Error("firestore " + r.status);
}
// Several documents at once: either all of it is saved or none. writes: [[path, entries], ...] with fsSet's entries
async function fsSaveAll(sa, writes) {
  const out = writes.map(([path, entries]) => {
    if (entries === null) return { delete: root(sa) + "/" + path }; // null: remove the document
    const f = {}, mask = [];
    for (const [parts, val] of entries) {
      mask.push(parts.map(q1).join(".")); if (val === undefined) continue;
      let cur = f;
      for (const k of parts.slice(0, -1)) { if (!cur[k]) cur[k] = { mapValue: { fields: {} } }; cur = cur[k].mapValue.fields; }
      cur[parts[parts.length - 1]] = toFS(val);
    }
    return { update: { name: root(sa) + "/" + path, fields: f }, updateMask: { fieldPaths: mask } };
  });
  const r = await fetch(base(sa).replace(/\/+$/, "") + ":commit", { method: "POST", headers: await authz(sa), body: JSON.stringify({ writes: out }) });
  if (!r.ok) throw await fsFail(r);
}
// Read a document, change it, save it: `fn(fields or null)` gives fsSet's entries, or null to change nothing. Somebody else saving the same
// document in between starts it again with what they saved. `also` adds other documents to the same save: () => fsSaveAll's writes
/** writes whole documents (what they had is gone), or removes them: [[path, { ... } | null], ...] */
async function fsReplace(sa, docs) {
  const writes = docs.map(([path, v]) => { if (v === null) return { delete: root(sa) + "/" + path }; const f = {}; for (const k of Object.keys(v)) f[k] = toFS(v[k]); return { update: { name: root(sa) + "/" + path, fields: f } }; });
  const r = await fetch(base(sa).replace(/\/+$/, "") + ":commit", { method: "POST", headers: await authz(sa), body: JSON.stringify({ writes }) }); if (!r.ok) throw await fsFail(r);
}
/** one page of a collection with only these fields: { docs: { id: data }, next } */
async function fsPage(sa, coll, mask, token) {
  const r = await fetch(base(sa) + enp(coll) + "?pageSize=300&" + mask.map((f) => "mask.fieldPaths=" + f).join("&") + (token ? "&pageToken=" + encodeURIComponent(token) : ""), { headers: await authz(sa) }); if (!r.ok) throw await fsFail(r);
  const j = await r.json(), docs = {}; for (const d of j.documents || []) docs[docId(d)] = fields(d); return { docs, next: j.nextPageToken || "" };
}
async function fsEdit(sa, path, fn, also) {
  for (let i = 0; i < 6; i++) {
    const g = await fetch(base(sa) + enp(path), { headers: await authz(sa) });
    if (!g.ok && g.status !== 404) throw await fsFail(g);
    const d = g.ok ? await g.json() : null, entries = await fn(d ? fields(d) : null); if (!entries) return false;
    const one = ([pt, ents], pre) => {
      if (ents === null) return { delete: root(sa) + "/" + pt };
      const f = {}, mask = [];
      for (const [parts, val] of ents) { mask.push(parts.map(q1).join(".")); if (val === undefined) continue; let cur = f; for (const k of parts.slice(0, -1)) { if (!cur[k]) cur[k] = { mapValue: { fields: {} } }; cur = cur[k].mapValue.fields; } cur[parts[parts.length - 1]] = toFS(val); }
      return { update: { name: root(sa) + "/" + pt, fields: f }, updateMask: { fieldPaths: mask }, ...(pre ? { currentDocument: pre } : {}) };
    };
    const r = await fetch(base(sa).replace(/\/+$/, "") + ":commit", { method: "POST", headers: await authz(sa), body: JSON.stringify({ writes: [one([path, entries], d ? (d.updateTime ? { updateTime: d.updateTime } : null) : { exists: false }), ...(also ? also() : []).map((w) => one(w))] }) });
    if (r.ok) return true;
    const e = await fsFail(r); if (!/FAILED_PRECONDITION|ABORTED|ALREADY_EXISTS| 409| 412/.test(String(e.message))) throw e;
    await new Promise((ok) => setTimeout(ok, 40 + Math.random() * 120));
  }
  throw fail(409, "busy", "Someone else is saving the same thing right now. Try again.");
}
async function fsDelete(sa, path) {
  await fetch(base(sa) + enp(path), { method: "DELETE", headers: await authz(sa) });
}
async function fsList(sa, coll, max) {
  const out = []; let tok = "";
  for (let i = 0; i < 6 && out.length < max; i++) {
    const r = await fetch(base(sa) + enp(coll) + "?pageSize=300" + (tok ? "&pageToken=" + encodeURIComponent(tok) : ""), { headers: await authz(sa) });
    if (r.status === 404) break;
    if (!r.ok) throw new Error("firestore " + r.status);
    const j = await r.json();
    for (const d of j.documents || []) out.push(Object.assign(fields(d), { _id: docId(d) }));
    tok = j.nextPageToken || ""; if (!tok) break;
  }
  return out;
}
// Messages live in chat/<room>/m/<id>. Ids start with a zero padded timestamp, so ordering by document name is ordering by time.
//   since  -> newer than that id, oldest first      before -> older than that id, newest `limit`      neither -> newest `limit`
// "Newest first" reads order by `ts` (every message and marker has one) and NOT by document name: descending __name__ needs a
// custom Firestore index and answers 400 (FAILED_PRECONDITION) on this project, while ascending __name__ and descending `ts` are
// covered by the automatic single-field indexes.
async function fsFail(r) {
  let st = "";
  try { const j = await r.json(), e = Array.isArray(j) ? (j[0] && j[0].error) : j && j.error; st = (e && e.status) || ""; } catch (e) {}
  return new Error("firestore " + r.status + (st ? " " + st : ""));
}
async function fsMsgs(sa, room, since, limit, before) {
  const parent = "chat/" + room, ref = (id) => root(sa) + "/" + parent + "/m/" + id, sq = { from: [{ collectionId: "m" }], limit };
  if (since) {
    sq.where = { fieldFilter: { field: { fieldPath: "__name__" }, op: "GREATER_THAN", value: { referenceValue: ref(since) } } };
    sq.orderBy = [{ field: { fieldPath: "__name__" }, direction: "ASCENDING" }];
  } else {
    if (before) { sq.where = { fieldFilter: { field: { fieldPath: "ts" }, op: "LESS_THAN_OR_EQUAL", value: { integerValue: String(Number(String(before).slice(0, 13)) + 50) } } }; sq.limit = limit + 25; }
    sq.orderBy = [{ field: { fieldPath: "ts" }, direction: "DESCENDING" }];
  }
  const r = await fetch(base(sa) + enp(parent) + ":runQuery", { method: "POST", headers: await authz(sa), body: JSON.stringify({ structuredQuery: sq }) });
  if (!r.ok) throw await fsFail(r);
  let rows = (await r.json()).filter((x) => x.document).map((x) => Object.assign(fields(x.document), { id: docId(x.document) }));
  if (since) return rows;
  if (before) rows = rows.filter((m) => m.id < before);
  rows.sort((x, y) => (x.id < y.id ? 1 : x.id > y.id ? -1 : 0));   // newest first
  return rows.slice(0, limit).reverse();                              // oldest first
}

async function isAdmin(sa, uid) {
  const hit = ADM.get(uid);
  if (hit && hit.exp > Date.now()) return hit.v;
  const v = !!(await fsGet(sa, "admins/" + uid)) || (await isOwnerUid(sa, uid));
  ADM.set(uid, { v, exp: Date.now() + 60 * 1000 });
  return v;
}
// v319: Omnicost owns the Timmylist. The owner can do everything an admin can, and admins can't moderate the owner.
const OWNER_NAME = "omnicost"; let OWN = { t: 0, v: "" };
async function ownerUid(sa) { if (OWN.v && OWN.t > Date.now()) return OWN.v; try { const u = await uidOf(sa, OWNER_NAME); if (u) OWN = { t: Date.now() + 3600000, v: u }; } catch (e) {} return OWN.v; }
// v482: the owner's own Discord account "omni" (the player once called Omnicost) is the owner too
const OWNER_UIDS = new Set(["discord_1040722648952483930"]);
async function isOwnerUid(sa, uid) { if (OWNER_UIDS.has(String(uid || ""))) return true; const o = await ownerUid(sa); return !!o && o === uid; }
async function userName(sa, uid) {
  const hit = NAMES.get(uid);
  if (hit && hit.exp > Date.now()) return hit.v;
  let v = ""; try { const u = await fsGet(sa, "users/" + uid); v = u && u.username ? String(u.username) : ""; } catch (e) {}
  if (v) NAMES.set(uid, { v, exp: Date.now() + 10 * 60 * 1000 });
  return v;
}
async function uidOf(sa, name) {
  const lower = String(name || "").trim().toLowerCase();
  if (!/^[a-z0-9_-]{3,20}$/.test(lower)) return null;
  const d = await fsGet(sa, "usernames/" + lower);
  return d && d.uid ? String(d.uid) : null;
}
async function muteState(sa, uid) {
  const hit = MUTE.get(uid);
  if (hit && hit.exp > Date.now()) return hit.v;
  const d = await fsGet(sa, "chatmod/" + uid);
  const v = d && d.until && d.until > Date.now() ? d : null;
  MUTE.set(uid, { v, exp: Date.now() + 20 * 1000 });
  return v;
}
async function settings(sa) {
  if (CFG.v && CFG.t > Date.now()) return CFG.v;
  const d = (await fsGet(sa, "chatcfg/main")) || {};
  CFG = { v: { chat: d.chat !== false, images: d.images !== false, slow: SLOWS.includes(d.slow) ? d.slow : 0, mods: d.mods && typeof d.mods === "object" ? d.mods : {}, lock: !!d.lock, words: Array.isArray(d.words) ? d.words.map(String).slice(0, 200) : [] }, t: Date.now() + 15 * 1000 };
      setExtraWords(CFG.v.words);
  return CFG.v;
}

// ---- limits + cleaning ----
function rate(uid, kind, n, ms) {
  const k = kind + ":" + uid, now = Date.now(), a = (RATE.get(k) || []).filter((t) => now - t < ms);
  if (a.length >= n) { RATE.set(k, a); return false; }
  a.push(now); RATE.set(k, a);
  if (RATE.size > 4000) RATE.clear();
  return true;
}
const cleanText = (s) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g, "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 500);
function cleanCmd(c) {
  if (!c || typeof c !== "object") return null;
  if (c.t === "nav" && routeOk(c.to)) return { t: "nav", to: c.to };
  if (c.t === "scroll" && ["top", "bottom", "up", "down"].includes(c.to)) return { t: "scroll", to: c.to };
  if (c.t === "say") { const x = cleanText(c.text).slice(0, 120); if (x) return { t: "say", text: x }; }
  return null;
}
const MAXIMG = 640000; // base64 characters; a Firestore document must stay under 1 MB
function cleanAud(s) {
  s = String(s || "");
  if (s.length > MAXIMG) return null;
  return /^data:audio\/(webm|ogg|mp4|mpeg|aac|x-m4a)(;codecs=[A-Za-z0-9.,"]+)?;base64,[A-Za-z0-9+/=]+$/.test(s) ? s : null;
}
function cleanImg(s) {
  s = String(s || "");
  if (s.length > MAXIMG) return null;
  if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)) return s.slice(23).startsWith("/9j/") ? s : null; // JPEG magic bytes
  if (/^data:image\/gif;base64,[A-Za-z0-9+/=]+$/.test(s)) return /^R0lGOD[dl]h/.test(s.slice(22)) ? s : null; // "GIF87a" / "GIF89a"
  return null;
}
// A GIF that lives on someone else's server (the picker): only https links on the GIF services' own picture servers, nothing else.
const GIFHOST = /^(media\d*|i)\.giphy\.com$|^(media\d*|c)\.tenor\.com$/;
function cleanGif(u) {
  u = String(u || "");
  if (u.length > 300 || !/^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9\/._~%+=@:,-]*(\?[A-Za-z0-9._~%+=&,-]*)?$/.test(u)) return null;
  if (!GIFHOST.test(u.slice(8).split("/")[0]) || /\.\./.test(u.split("?")[0])) return null;
  return u;
}
const cleanDim = (n) => { n = Math.round(Number(n)); return n >= 16 && n <= 2000 ? n : 0; };
const REACT = ["up", "heart", "lol", "wow", "sad", "fire", "party", "skull", "clap", "eyes", "hundred", "pray", "think", "down", "star", "crown"];
const SLOWS = [0, 5, 10, 30, 60];
const EDITWIN = 15 * 60 * 1000;
// account name -> player name, the same two links the site itself uses
const LINKS = { omnicost: "omni", omni: "omni", peedinmynockets: "zZephyrGMD" };
const CALLTTL = 60000;
// ---- guided sessions (admin can open pages / scroll for a signed-in player who sees a banner and can stop it) ----
const CTLTTL = 10 * 60 * 1000, ONLINE = 4 * 60 * 1000;
const ROUTE_RE = /^(|list|lb|packs|games|clans|team|sub|wheel|level\/\d{1,12}|player\/[A-Za-z0-9_-]{3,20})$/;
const routeOk = (r) => typeof r === "string" && r.length <= 40 && ROUTE_RE.test(r);
const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || 0));
let PL = { t: 0, v: null }, AL = { t: 0, v: null }; let QC = { t: 0, n: 0 };
// ---- v274 helpers: word filter, raid slow-down, list update lines, Discord chat bridge ----
const LASTTXT = new Map(), RAID = { hits: [], until: 0, last: new Map() };
const BADW = ["bmlnZ2Vy", "bmlnZ2E=", "ZmFnZ290", "a2lrZQ==", "Y2hpbms=", "c3BpYw==", "dHJhbm55", "cmV0YXJk", "d2V0YmFjaw==", "Y29vbg=="].map((b) => (typeof atob === "function" ? atob(b) : Buffer.from(b, "base64").toString()));
const BADRE = new RegExp("\\b(" + BADW.map((w) => w.split("").map((c) => c + "+").join("[\\W_]*")).join("|") + ")(s|z|es)?\\b", "gi");
let XRE = null;
function setExtraWords(ws) {
  const w = (ws || []).map((x) => String(x).trim().toLowerCase()).filter((x) => x.length >= 2 && x.length <= 40).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  XRE = w.length ? new RegExp("\\b(" + w.join("|") + ")\\b", "gi") : null;
}
function modText(t) { t = String(t || ""); if (!t) return t; const mask = (m) => m.charAt(0) + "\u2022".repeat(Math.max(2, m.length - 1)); t = t.replace(BADRE, mask); if (XRE) t = t.replace(XRE, mask); return t; }
function raidWait(uid, key) {
  if (key !== "main" && !String(key).startsWith("lv_")) return 0;
  const now = Date.now();
  RAID.hits = RAID.hits.filter((h) => now - h.t < 30000); RAID.hits.push({ t: now, u: uid });
  if (RAID.hits.length >= 30 && new Set(RAID.hits.map((h) => h.u)).size >= 5) RAID.until = now + 120000;
  if (RAID.until > now) { const l = RAID.last.get(uid) || 0, left = Math.ceil((l + 8000 - now) / 1000); if (left > 0) return left; RAID.last.set(uid, now); }
  return 0;
}
function luLine(act, w, n) {
  if (act === "recAccept" || act === "recAdd") return w + " beat " + n;
  if (act === "lvlAdd") return w + (/^#/.test(String(n || "")) ? " was placed at " + n : n ? " was added to " + n : " was added to the list");
  if (act === "lvlMove") return w + " moved " + (/^#\d+ to #\d+$/.test(String(n || "")) ? "from " + n : n);
  return w + " was removed from the list";
}
// ---- v279 helpers: presence + streaks ----
// v318b: keep the cached presence list up to date with this server's own writes, so it rarely needs a full re-read
function presPatch(uid, o) { if (!PRC.v) return; let d = PRC.v.find((x) => x._id === uid); if (!d) { d = { _id: uid }; PRC.v.push(d); } for (const k in o) { if (o[k] === undefined) delete d[k]; else d[k] = o[k]; } }
async function presenceList(sa) { if (!PRC.v || PRC.t < Date.now()) PRC = { t: Date.now() + 60000, v: await fsList(sa, "presence", 400) }; return PRC.v; }   // v318b: 60 s, it was 4 s (up to 400 reads each time)
const STC = new Map();
async function stCached(sa, u) { const c = STC.get(u); if (c && c.t > Date.now()) return c.v; const v = await fsGet(sa, "status/" + u); STC.set(u, { t: Date.now() + 15000, v }); return v; }
function presOf(d, pres, self) {
  const now = Date.now(), p = (d && d.p) || "", hidden = p === "inv" || (pres && pres.ho);
  const live = !!(pres && pres.ts && pres.ts > now - ONLINE) && (!hidden || self);
  const o = { on: live ? (p === "dnd" ? "dnd" : p === "idle" ? "idle" : "on") : "off" };
  if (self && p) o.p = p;
  if (!hidden && pres && pres.ts) o.seen = pres.ts;
  if (!hidden && pres && Number(pres.ic) > now - 150000) o.call = true;
  if (d && d.ts > now - 12 * 3600e3 && (d.t || d.lv)) { o.t = String(d.t || ""); o.lv = String(d.lv || ""); o.ts = d.ts; }
  const day = Math.floor(now / 86400000);
  if (d && d.sk && d.sd >= day - 1) o.sk = d.sk;
  return o;
}
async function bumpStreak(sa, uid, name, ts) {
  try {
    const day = Math.floor(ts / 86400000), d = (await stCached(sa, uid)) || {};
    if (d.sd === day) return;
    const sk = d.sd === day - 1 ? (d.sk || 1) + 1 : 1;
    await fsSet(sa, "status/" + uid, [[["sd"], day], [["sk"], sk], [["n"], name]]);
    STC.delete(uid);
  } catch (e) {}
}
// who chose Unranked. Shared by every worker (store.js): `share` puts a change there right away
const readUnranked = async (sa) => { const d = (await fsGet(sa, "chatcfg/unranked")) || {}, names = (o) => Object.values(o || {}).map(String).filter(Boolean); return { v: names(d.u), p: names(d.p) }; };
const readBadges = async (sa) => ((await fsGet(sa, "badgesel/main")) || {}).e || {}, badgesChanged = (sa) => readBadges(sa).then((v) => share("badgesel", 300e3, v), () => {}); // the badge each player picked
const unrankedChanged = (sa) => readUnranked(sa).then((v) => share("unranked", 60e3, v), () => {});
const DCCHAT = [];
async function dcChat(env, name, text) {
  try {
    const hook = String(env.DISCORD_CHAT_WEBHOOK_URL || "").trim();
    if (!/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(hook)) return;
    const now = Date.now(); while (DCCHAT.length && now - DCCHAT[0] > 60000) DCCHAT.shift();
    if (DCCHAT.length >= 25) return; DCCHAT.push(now);
    await fetch(hook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: String(name).slice(0, 28) + " \u00b7 Timmylist", content: String(text).replace(/@/g, "@\u200b").slice(0, 1900), allowed_mentions: { parse: [] } }) });
  } catch (e) {}
}
const mkId = () => String(Date.now()).padStart(13, "0") + "-" + Math.random().toString(36).slice(2, 7);
const okId = (s) => /^\d{13}-[a-z0-9]{1,6}$/.test(String(s || ""));
const okRep = (s) => /^(main|dm_[A-Za-z0-9_-]+|clan_[a-z0-9-]{1,40}|grp_g[a-z0-9]{10}|lv_\d{1,12})__\d{13}-[a-z0-9]{1,6}$/.test(String(s || ""));
const okGid = (s) => /^g[a-z0-9]{10}$/.test(String(s || ""));
const mkGid = () => { const b = crypto.getRandomValues(new Uint8Array(10)); let s = "g"; for (const x of b) s += "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]; return s; };
const GC_MAX = 8, GC_STALE = 20000;   // people in one group voice call, ms without a heartbeat before somebody counts as gone
const GRP_MAXM = 8, GRP_MAXG = 20;   // people in one group, groups one player can be in
const okUid = (s) => /^[A-Za-z0-9_-]{6,128}$/.test(String(s || ""));
const okPid = (s) => /^[A-Za-z0-9_-]{6,64}$/.test(String(s || ""));
const oneLine = (s, n) => cleanText(s).replace(/\s*\n\s*/g, " ").slice(0, n);
const okVideo = (u) => (/^https?:\/\/[^\s"'<>]{3,400}$/.test(String(u || "")) ? String(u) : "");
const REC_KEEP = 40; // decided submissions kept per player
// ---- chat moderation: report reasons and a short log of what admins did ----
const REP_WHY = { spam: "Spam", harass: "Harassment or bullying", inappropriate: "Inappropriate content", scam: "Scam or suspicious link", other: "Something else" };
const REP_MAXRS = 30, MODLOG_KEEP = 300;
const SUG_MAX = 60, AUDIT_ACTS = new Set(["recAccept", "recDecline", "recAdd", "recRemove", "lvlAdd", "lvlMove", "lvlRemove", "lvlEdit", "sugPromote", "listEdit", "recDate"]);

// ---------- Discord posts: records and list changes, sent to a channel webhook ----------
// Set DISCORD_WEBHOOK_URL (Cloudflare Pages > Settings > Variables and Secrets). Without it nothing is posted.
const DC_POST = { recAccept: 1, recAdd: 1, lvlAdd: 1, lvlMove: 1, lvlRemove: 1 };
const DC_SENT = [];
const dcEsc = (t) => String(t == null ? "" : t).replace(/[\\*_`~|>@#<]/g, (c) => "\\" + c).slice(0, 90);
async function discordPost(env, act, who, note) {
  try {
    const hook = String((env && env.DISCORD_WEBHOOK_URL) || "").trim();
    if (!DC_POST[act] || !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(hook)) return;
    const now = Date.now(); while (DC_SENT.length && now - DC_SENT[0] > 60000) DC_SENT.shift();
    if (DC_SENT.length >= 8) return; // a bulk edit should not flood the channel
    DC_SENT.push(now);
    const w = dcEsc(who), n = dcEsc(note);
    let title, text;
    if (act === "recAccept" || act === "recAdd") { title = "New record"; text = "**" + w + "** beat **" + n + "**."; }
    else if (act === "lvlAdd") { const at = /^#/.test(String(note || "")); title = at ? "Level placed" : "Level added"; text = "**" + w + "** was " + (at ? "placed at **" + n + "** on the list." : "added to " + (n || "the list") + "."); }
    else if (act === "lvlMove") { title = "Level moved"; text = "**" + w + "** moved " + (/^#\d+ to #\d+$/.test(String(note || "")) ? "from " + n : n) + "."; }
    else { title = "Level removed"; text = "**" + w + "** was removed from the list."; }
    await fetch(hook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "The Timmylist", allowed_mentions: { parse: [] }, embeds: [{ title, description: text, color: 0x3b86ff, url: "https://www.timmylist.org/", footer: { text: "timmylist.org" } }] }) });
  } catch (e) {}
}
let MODLOG_SEQ = 0; // keeps two entries made in the same millisecond in the order they happened
// a player's bans, newest first: { t: when, why, until (0 = permanent), by, end (0 = still going) }. Bans from before the history was
// kept are read from the list of banned players.
async function banLog(sa, key) {
  const [d, c] = await Promise.all([fsGet(sa, "banlog/" + key), fsGet(sa, "approved/cfg_bans")]), b = ((c || {}).names || {})[key], now = Date.now();
  let l = []; try { l = JSON.parse(String((d || {}).l || "[]")); } catch (e) { l = []; }
  if (!Array.isArray(l)) l = [];
  if (b && !l.some((x) => !x.end)) l.unshift({ t: Number(b.t) || 0, why: String(b.why || ""), until: Number(b.until) || 0, by: String(b.by || ""), end: 0 });
  return l.map((x) => ({ t: Number(x.t) || 0, why: String(x.why || ""), until: Number(x.until) || 0, by: String(x.by || ""), end: Number(x.end) || (Number(x.until) > 0 && Number(x.until) < now ? Number(x.until) : 0) }));
}
/** the changes of one log entry as short JSON: long texts and lists are cut, and what doesn't fit is left out */
function packDiff(diff) {
  const cut = (v) => (typeof v === "string" ? (v.length > 300 ? v.slice(0, 300) + "..." : v) : Array.isArray(v) && v.length > 25 ? [...v.slice(0, 25), "... " + (v.length - 25) + " more"] : v === undefined ? null : v), o = {}; let n = 2;
  for (const k of Object.keys(diff)) { let v = arrOf(diff[k]).map(cut), t = JSON.stringify(v); if (t.length > 1200) { v = [v[0] === null ? null : "(long)", v[1] === null ? null : "(long, changed)"]; t = JSON.stringify(v); } if (n + k.length + t.length > 2400) { o.more = [null, "There are more changes than fit here"]; break; } o[k] = v; n += k.length + t.length + 4; }
  return JSON.stringify(o);
}
const arrOf = (v) => (Array.isArray(v) ? v : [null, v]);
// more: { list, diff: { field: [before, after] } } for the "Show Diff" window of the audit log
async function modLog(sa, admin, act, who, note, more) {
  try {
    const doc = (await fsGet(sa, "modlog/main")) || {}, e = doc.e || {}, id = String(Date.now()).padStart(13, "0") + "-" + String(MODLOG_SEQ++ % 1000).padStart(3, "0") + Math.random().toString(36).slice(2, 4);
    const ents = [[["e", id], { t: Date.now(), by: String(admin || "").slice(0, 30), act, w: String(who || "").slice(0, 60), n: String(note || "").slice(0, 80), ...(more && more.list === "platformer" ? { l: "p" } : {}), ...(more && more.diff ? { d: packDiff(more.diff) } : {}) }]];
    const old = Object.keys(e).sort();
    for (const k of old.slice(0, Math.max(0, old.length + 1 - MODLOG_KEEP))) ents.push([["e", k], undefined]);
    await fsSet(sa, "modlog/main", ents);
  } catch (e) {}
}
// ---------- push alerts: standard Web Push (RFC 8030 delivery, RFC 8291 encryption, RFC 8292 VAPID) ----------
// The signing key is made once, on first use, and kept in the server-only collection pushcfg. Nothing secret reaches the page.
const PUSH_KINDS = { dm: 1, men: 1, rec: 1, rep: 1, fr: 1, cl: 1, call: 1, test: 1 }; // v381: call = someone is ringing you
const PUSH_HOSTS = [/(^|\.)googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
const PUSH_MAXDEV = 5;
const okEndpoint = (u) => { try { const x = new URL(String(u)); return String(u).length <= 700 && x.protocol === "https:" && !x.port && !x.username && !x.password && PUSH_HOSTS.some((r) => r.test(x.hostname)); } catch (e) { return false; } };
const catBytes = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
let VK = null;
async function vapid(sa) {
  if (VK) return VK;
  let d = await fsGet(sa, "pushcfg/vapid");
  if (!d || !d.x || !d.y || !d.d) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const j = await crypto.subtle.exportKey("jwk", kp.privateKey);
    await fsSet(sa, "pushcfg/vapid", [[["x"], j.x], [["y"], j.y], [["d"], j.d], [["ts"], Date.now()]]);
    d = (await fsGet(sa, "pushcfg/vapid")) || j; // if two requests raced, everyone settles on the stored key
  }
  const pub = catBytes(new Uint8Array([4]), b64uBytes(d.x), b64uBytes(d.y));
  const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: d.x, y: d.y, d: d.d, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  VK = { pub: b64u(pub), key };
  return VK;
}
async function vapidAuth(sa, endpoint) {
  const v = await vapid(sa), head = b64uStr(JSON.stringify({ typ: "JWT", alg: "ES256" })) + "." + b64uStr(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://timmylist.pages.dev" }));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, v.key, enc.encode(head)); // WebCrypto gives r||s, which is what JWS ES256 wants
  return "vapid t=" + head + "." + b64u(sig) + ", k=" + v.pub;
}
const hkdf = async (salt, ikm, info, len) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), len * 8));
async function encryptPush(sub, plain) {
  const ua = b64uBytes(sub.p), auth = b64uBytes(sub.a);
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const secret = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []) }, as.privateKey, 256);
  const ikm = await hkdf(auth, new Uint8Array(secret), catBytes(enc.encode("WebPush: info\0"), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), catBytes(plain, new Uint8Array([2]))));
  return catBytes(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub, ct); // header: salt, record size 4096, key id = our public key
}
async function sendPush(sa, sub, payload) {
  const body = await encryptPush(sub, enc.encode(JSON.stringify(payload))), ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(sub.e, { method: "POST", signal: ctl.signal, body, headers: { Authorization: await vapidAuth(sa, sub.e), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: payload.kind === "call" ? "45" : "86400", Urgency: payload.kind === "call" || payload.kind === "dm" ? "high" : "normal" } });
    return r.status;
  } finally { clearTimeout(tm); }
}
const subId = async (e) => b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(String(e))))).slice(0, 22);
const pushPrefs = (d) => ({ dm: !(d && d.k && d.k.dm === false), men: !(d && d.k && d.k.men === false), rec: !(d && d.k && d.k.rec === false), rep: !(d && d.k && d.k.rep === false), fr: !(d && d.k && d.k.fr === false), cl: !(d && d.k && d.k.cl === false), call: !(d && d.k && d.k.call === false) });
// Send one alert to every device a player turned alerts on for. Never throws; returns how many devices accepted it.
async function notifyUser(sa, uid, msg) {
  try {
    if (!okUid(uid) || !PUSH_KINDS[msg.kind]) return 0;
    try { const st = await fsGet(sa, "status/" + uid); if (st && st.p === "dnd") return 0; } catch (e) {}
    const d = await fsGet(sa, "push/" + uid); if (!d || !d.s || (d.k && d.k[msg.kind] === false)) return 0;
    if (d.qh && d.qh.on && !(msg.kind === "call" && !d.qh.c)) { const o = Number(d.qh.o) || 0, m = (((Math.floor(Date.now() / 60000) - o) % 1440) + 1440) % 1440, qs = d.qh.s | 0, qe = d.qh.e | 0; if (qs <= qe ? (m >= qs && m < qe) : (m >= qs || m < qe)) return 0; }
    if (msg.room && msg.kind !== "men" && msg.kind !== "call" && d.nm && d.nm[msg.room] > Date.now()) return 0;
    const payload = { title: oneLine(msg.title, 60) || "The Timmylist", body: oneLine(msg.body, 140), url: String(msg.url || "#/").slice(0, 60), tag: String(msg.tag || "").slice(0, 40), kind: msg.kind };
    let sent = 0; const dead = [];
    await Promise.all(Object.keys(d.s).slice(0, PUSH_MAXDEV).map(async (id) => { try { const st = await sendPush(sa, d.s[id], payload); if (st === 404 || st === 410) dead.push(id); else if (st >= 200 && st < 300) sent++; } catch (e) {} }));
    if (dead.length) await fsSet(sa, "push/" + uid, dead.map((id) => [["s", id], undefined]));
    return sent;
  } catch (e) { return 0; }
}
async function notifyAdmins(sa, msg, except) {
  try { const adms = await fsList(sa, "admins", 100); await Promise.all(adms.filter((x) => x._id !== except).slice(0, 20).map((x) => notifyUser(sa, x._id, msg))); } catch (e) {}
}

// ---------- room options: disappearing timer + scheduled sends (chatopt/<room>), cached briefly ----------
const OPT = new Map(), DELIV = new Set();
async function optGet(sa, key, fresh) {
  const c = OPT.get(key); if (!fresh && c && c.t > Date.now()) return c.v;
  const v = (await fsGet(sa, "chatopt/" + key)) || {};
  if (OPT.size > 500) OPT.clear(); OPT.set(key, { v, t: Date.now() + 15000 }); return v;
}
const SCH_MAX = 8, SCH_MIN = 25 * 1000, SCH_SPAN = 30 * 86400 * 1000, DIS_OK = [0, 3600, 86400, 604800];
function schMine(opt, uid) { const o = (opt && opt.sc) || {}; return Object.keys(o).filter((k) => o[k] && o[k].u === uid).map((k) => ({ id: k, t: String(o[k].t || ""), at: o[k].at || 0 })).sort((x, y) => x.at - y.at); }
// deliver scheduled messages that are due in this room (whoever opens the room first does it)
async function deliverDue(sa, r, opt, defer) {
  const now = Date.now(), sc = (opt && opt.sc) || {}, due = Object.keys(sc).filter((k) => sc[k] && sc[k].at <= now && !DELIV.has(k)).slice(0, 5);
  if (!due.length) return false;
  for (const sid of due) {
    const it = sc[sid]; DELIV.add(sid); if (DELIV.size > 400) DELIV.clear();
    try {
      let peer = "", pn = "";
      if (r.dm) {
        peer = dmPeer(r.key, it.u);
        const theirs = peer ? (await fsGet(sa, "chatidx/" + peer)) || {} : {};
        if (!peer || (theirs.b && theirs.b[it.u])) { await fsSet(sa, "chatopt/" + r.key, [[["sc", sid], undefined]]); continue; }
        pn = (await userName(sa, peer)) || "";
      }
      const id = mkId(), ts = Date.now(), text = String(it.t || "").slice(0, 500), snip = text.slice(0, 60);
      const ent = [[["from"], it.u], [["name"], it.n], [["text"], text], [["img"], false], [["ts"], ts], [["sch"], true]];
      if (opt.dis) ent.push([["exp"], ts + opt.dis * 1000]);
      await fsSet(sa, "chat/" + r.key + "/m/" + id, ent);
      await fsSet(sa, "chatopt/" + r.key, [[["sc", sid], undefined]]);
      if (r.dm) {
        await fsSet(sa, "chatidx/" + it.u, [[["c", peer], { name: pn, ts, last: snip, from: it.u }]]);
        await fsSet(sa, "chatidx/" + peer, [[["c", it.u], { name: it.n, ts, last: snip, from: it.u }]]);
        await defer(notifyUser(sa, peer, { kind: "dm", title: it.n, body: snip, url: "?open=dm:" + it.u, tag: "dm-" + it.u, room: r.key }));
      } else {
        await fsSet(sa, metaPath(r.key), [[["ts"], ts], [["last"], snip], [["name"], it.n], [["from"], it.u]]);
        if (r.group) {
          await grpRows(sa, r.group.id, r.group.name || "Group chat", r.group.mem, snip, it.u, it.n, ts);
          const gn = r.group.name || "Group chat";
          await defer(Promise.all(Object.keys(r.group.mem).filter((u) => u !== it.u).slice(0, 40).map((u) => notifyUser(sa, u, { kind: "dm", title: gn, body: it.n + ": " + snip, url: "?open=grp:" + r.group.id, tag: "grp-" + r.group.id, room: r.key }))));
        }
      }
    } catch (e) { DELIV.delete(sid); }
  }
  OPT.delete(r.key);
  return true;
}
const dmPeer = (key, u) => { const rest = String(key).slice(3); return rest.startsWith(u + "_") ? rest.slice(u.length + 1) : rest.endsWith("_" + u) ? rest.slice(0, -(u.length + 1)) : ""; };
const okYt = (s) => /^[A-Za-z0-9_-]{11}$/.test(String(s || ""));
const WP_TTL = 6 * 3600 * 1000;
function wpPub(d, now) {
  if (!d || !d.on || !d.v || !(d.ts > now - WP_TTL)) return null;
  return { rev: d.rev | 0, v: d.v, pos: Number(d.pos) || 0, pl: !!d.pl, at: d.at || 0, by: String(d.by || ""), bu: String(d.bu || ""), q: Array.isArray(d.q) ? d.q.slice(0, 20) : [], m: d.m === "host" ? "host" : "all", end: !!d.end };
}
const dmKey = (a, b) => "dm_" + [a, b].sort().join("_");
// Clans are saved by the site in approved/cfg_clans. A player belongs to a clan when their account name (or the player it is linked to) is on its member list.
const slugOf = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "pack";
let CL = { t: 0, v: null };
async function clans(sa) {
  if (CL.v && CL.t > Date.now()) return CL.v;
  const d = JSON.parse(JSON.stringify((await fsGet(sa, "approved/cfg_clans")) || {}).replace(/"Omnicost"/g, '"omni"').replace(/"omnicost"/g, '"omni"')), arr = Array.isArray(d.clans) ? d.clans : [], seen = {}, ids = {}, out = [];
  for (const k of arr) {
    if (!k || typeof k !== "object") continue;
    let id = String(k.id || slugOf(k.tag || k.name)); while (ids[id]) id += "-x"; ids[id] = 1;
    const members = new Set();
    for (const m of Array.isArray(k.members) ? k.members : []) { const l = String(m).toLowerCase(); if (!l || seen[l]) continue; seen[l] = 1; members.add(l); }
    const tag = String(k.tag || "").slice(0, 5);
    if (!tag || !members.size || !/^[a-z0-9-]{1,40}$/.test(id)) continue;
    out.push({ id, tag, name: String(k.name || tag).slice(0, 100), leader: String(k.leader || "").toLowerCase(), members });
  }
  CL = { v: out, t: Date.now() + 45 * 1000 };
  return out;
}
const playerOf = (name) => { const n = String(name || "").toLowerCase(); return String(LINKS[n] || n).toLowerCase(); };
async function clanOfName(sa, name) { const n = String(name || "").toLowerCase(), p = playerOf(name); return (await clans(sa)).find((c) => c.members.has(p) || c.members.has(n)) || null; }
const isLeader = (clan, name) => !!clan && !!clan.leader && (clan.leader === String(name || "").toLowerCase() || clan.leader === playerOf(name));
// ---------- group chats ----------
// chatgroups/<gid> = { name, owner, mem: { uid: { n: name, t: joinedAt } }, ts }.  Messages live in chat/grp_<gid>/m, each member's list row in chatidx/<uid>.g.<gid>.
// Groups are private: only members read or write them, and that includes admins (an admin sees a message only when a member reports it).
async function grpFor(sa, uid, gid) {
  gid = String(gid || "");
  if (!okGid(gid)) throw fail(400, "bad request");
  const g = await fsGet(sa, "chatgroups/" + gid);
  if (!g || !g.mem || !g.mem[uid]) throw fail(404, "nogroup", "That group isn't available any more.");
  g.id = gid;
  return g;
}
const grpOrder = (g) => Object.keys(g.mem || {}).sort((x, y) => ((g.mem[x] || {}).t || 0) - ((g.mem[y] || {}).t || 0) || (x < y ? -1 : 1));
const grpPub = (g) => ({ id: g.id, name: g.name || "Group chat", owner: g.owner || "", n: Object.keys(g.mem || {}).length, mem: grpOrder(g).map((u) => ({ uid: u, name: (g.mem[u] && g.mem[u].n) || "", t: (g.mem[u] && g.mem[u].t) || 0 })) });
// the row every member sees in their chat list
async function grpRows(sa, gid, gname, mem, last, from, fn, ts) {
  const row = { name: gname, ts, last, from, fn, n: Object.keys(mem).length };
  await Promise.all(Object.keys(mem).map((u) => fsSet(sa, "chatidx/" + u, [[["g", gid], row]])));
}
// a line in the thread that isn't a person talking ("Alice added Bobby")
async function grpSay(sa, gid, gname, mem, uid, uname, text) {
  const ts = Date.now();
  await fsSet(sa, "chat/grp_" + gid + "/m/" + mkId(), [[["k"], "sys"], [["from"], uid], [["name"], uname], [["text"], text], [["ts"], ts]]);
  await grpRows(sa, gid, gname, mem, text, uid, "", ts);
  return ts;
}
// Who the creator or an adder picked: { names: ["bob"], uids: ["..."] }. Throws a friendly error for the first problem.
async function grpResolve(sa, uid, body, have) {
  const seen = new Set(have || []); seen.add(uid);
  const raw = [];
  for (const u of Array.isArray(body.uids) ? body.uids.slice(0, GRP_MAXM) : []) { if (!okUid(u)) throw fail(400, "bad request"); raw.push({ uid: String(u) }); }
  for (const n of Array.isArray(body.names) ? body.names.slice(0, GRP_MAXM) : []) raw.push({ name: String(n).replace(/^@/, "") });
  const mine = (await fsGet(sa, "chatidx/" + uid)) || {}, out = [];
  for (const x of raw) {
    const tu = x.uid || (await uidOf(sa, x.name));
    if (!tu) throw fail(404, "nouser", "No player named " + oneLine(x.name, 20) + ".");
    if (seen.has(tu)) continue; seen.add(tu);
    const tn = await userName(sa, tu);
    if (!tn) throw fail(404, "nouser", "No player with that name.");
    const theirs = (await fsGet(sa, "chatidx/" + tu)) || {};
    if (theirs.b && theirs.b[uid]) throw fail(403, "blocked", "You can't add " + tn + ".");
    if (mine.b && mine.b[tu]) throw fail(403, "blocked", "You blocked " + tn + ". Unblock them first.");
    if (Object.keys(theirs.g || {}).length >= GRP_MAXG) throw fail(403, "full", tn + " is in too many groups.");
    out.push({ uid: tu, name: tn });
  }
  return out;
}
// Removes what a deleted group leaves behind. Best effort and capped, because a single request may only make so many calls.
async function wipeRoom(sa, room) {
  try {
    const rows = (await fsList(sa, "chat/" + room + "/m", 400)).slice(0, 30);
    for (let i = 0; i < rows.length; i += 6) await Promise.all(rows.slice(i, i + 6).map(async (m) => { if (m.img) await fsDelete(sa, "chatimg/" + m._id); await fsDelete(sa, "chat/" + room + "/m/" + m._id); }));
    await fsDelete(sa, "chatmeta/" + room);
  } catch (e) {}
}
async function roomFor(sa, uid, name, admin, body) {
  if (body.level != null && body.level !== "") {
    const id = String(body.level);
    if (!/^\d{1,12}$/.test(id)) throw fail(400, "bad request");
    return { key: "lv_" + id, dm: false, level: id };
  }
  if (body.group != null && body.group !== "") {
    const g = await grpFor(sa, uid, body.group);
    return { key: "grp_" + g.id, dm: false, group: g };
  }
  if (body.clan != null && body.clan !== "") {
    const id = String(body.clan);
    if (!/^[a-z0-9-]{1,40}$/.test(id)) throw fail(400, "bad request");
    const clan = (await clans(sa)).find((c) => c.id === id);
    if (!clan) throw fail(404, "noclan", "That clan chat isn't available.");
    if (!admin) { const mine = await clanOfName(sa, name); if (!mine || mine.id !== id) throw fail(403, "clan", "Only members of this clan can use its chat."); }
    return { key: "clan_" + id, dm: false, clan };
  }
  return roomOf(uid, body);
}
const metaPath = (key) => (key === "main" ? "chatmeta/main" : (key.startsWith("clan_") || key.startsWith("grp_") || key.startsWith("lv_")) ? "chatmeta/" + key : "");
function roomOf(uid, body) {
  if (body.peer) { if (!okUid(body.peer) || body.peer === uid) throw fail(400, "bad request"); return { key: dmKey(uid, body.peer), dm: true, peer: String(body.peer) }; }
  return { key: "main", dm: false };
}
function pubMsg(m) {
  const rx = {};
  if (m.r && !m.del) for (const k in m.r) { const us = Object.keys(m.r[k] || {}).filter((u) => m.r[k][u]); if (us.length) rx[k] = us; }
  const o = { id: m.id, k: m.k || "", from: m.from || "", name: m.name || "", text: m.del ? "" : m.text || "", img: !m.del && !!m.img, del: !!m.del, ts: m.ts || 0, rx };
  if (m.gif && !m.del && cleanGif(m.gif)) { o.gif = m.gif; if (cleanDim(m.gw) && cleanDim(m.gh)) { o.gw = cleanDim(m.gw); o.gh = cleanDim(m.gh); } }
  if (m.k === "del" || m.k === "re") { o.t = m.t || ""; }
  if (m.k === "re") { o.e = m.e || ""; o.u = m.u || ""; o.on = !!m.on; }
  if (m.k === "call") o.dur = m.dur || 0;
  if (m.k === "sys" && m.dt != null) o.dt = m.dt | 0;
  if (m.k === "sys" && m.wp) o.wp = m.wp | 0;
  if (m.exp && !m.del && !m.k) o.exp = m.exp;
  if (m.sch && !m.del && !m.k) o.sch = true;
  if (m.ed && !m.del && !m.k) o.ed = m.ed;
  if (m.eh && !m.del && !m.k && Array.isArray(m.eh) && m.eh.length) o.eh = m.eh.length;
  if (m.k === "ed") { o.t = m.t || ""; o.ed = m.ts || 0; }
  if (m.k === "pin") { o.t = m.t || ""; o.on = !!m.on; o.snip = m.snip || ""; o.pn = m.pn || ""; o.pby = m.pby || ""; }
  if (m.rt && !m.del) { o.rt = m.rt; o.rn = m.rn || ""; o.rq = m.rq || ""; }
  if (m.aud && !m.del) { o.aud = true; o.adur = m.adur || 0; }
  if (m.k === "lu") { o.act = m.act || ""; o.w = m.w || ""; o.n = m.n || ""; }
  return o;
}
async function removeMsg(sa, room, id) {
  await fsSet(sa, "chat/" + room + "/m/" + id, [[["del"], true], [["text"], ""], [["img"], false], [["gif"], ""]]);
  await fsDelete(sa, "chatimg/" + id);
  await fsSet(sa, "chat/" + room + "/m/" + mkId(), [[["k"], "del"], [["t"], id], [["ts"], Date.now()]]);
}
// when the pinned message is removed the pin goes with it
async function unpinIf(sa, room, ids) {
  const mp = metaPath(room); if (!mp) return;
  const meta = await fsGet(sa, mp);
  if (meta && meta.pin && ids.includes(meta.pin.id)) {
    await fsSet(sa, mp, [[["pin"], undefined]]);
    await fsSet(sa, "chat/" + room + "/m/" + mkId(), [[["k"], "pin"], [["t"], ""], [["on"], false], [["ts"], Date.now()]]);
  }
}
const okSdp = (s) => typeof s === "string" && /^v=0\r?\n/.test(s) && s.length <= 14000;
const mmss = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");

// ---------- videos (clips) and friends ----------
// A clip is a video a player uploaded for a record. It is stored in the database as small pieces (clipd/<id>_<n>), one
// description document (clips/<id>) and the comments (clips/<id>/c/<comment>). Likes sit on the description document.
const CLIP_CHUNK = 491520, CLIP_B64 = 655360, CLIP_MAX = 26 * 1024 * 1024, CLIP_KEEP = 6, CLIP_CMS = 300;
const CLIP_TYPES = { "video/mp4": 1, "video/webm": 1, "video/quicktime": 1 };
const okClip = (s) => /^c[a-z0-9]{11}$/.test(String(s || ""));
// ---- v240: progress, weekly challenge, polls ----
const okLv = (s) => /^-?\d{1,10}$/.test(String(s == null ? "" : s));
const PROG_MAX = 40, CHAL_MAX = 300;
const tidy = (s, n) => oneLine(String(s == null ? "" : s).replace(/[ 	]{2,}/g, " "), n);
function weekOf(t) { // the Monday (UTC) that starts the week containing t, and when the week ends
  const d = new Date(t), m = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return { key: new Date(m).toISOString().slice(0, 10), start: m, end: m + 7 * 86400000 };
}
async function chalNow(sa) {
  const w = weekOf(Date.now()), ov = (await fsGet(sa, "chal/main")) || {}, doc = (await fsGet(sa, "chalw/" + w.key)) || {};
  const set = ov.wk === w.key;
  return { w, doc, e: doc.e || {}, lv: (set && ov.lv ? String(ov.lv) : "") || String(doc.lv || ""), forced: !!(set && ov.lv), note: set ? String(ov.note || "") : "" };
}
const mkClip = () => { const b = crypto.getRandomValues(new Uint8Array(11)); let s = "c"; for (const x of b) s += "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]; return s; };
const okPoster = (s) => typeof s === "string" && s.length <= 30000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s);
// writes for one batch request (documents:commit): a few changes at once, or up to 400 deletes in one go
function wrUpd(sa, path, entries) {
  const f = {}, mask = [];
  for (const [parts, val] of entries) {
    mask.push(parts.map(q1).join("."));
    if (val === undefined) continue;
    let cur = f;
    for (let i = 0; i < parts.length - 1; i++) { const k = parts[i]; if (!cur[k]) cur[k] = { mapValue: { fields: {} } }; cur = cur[k].mapValue.fields; }
    cur[parts[parts.length - 1]] = toFS(val);
  }
  return { update: { name: root(sa) + "/" + path, fields: f }, updateMask: { fieldPaths: mask } };
}
const wrFull = (sa, path, obj) => ({ update: { name: root(sa) + "/" + path, fields: toFS(obj).mapValue.fields } });
const wrDel = (sa, path) => ({ delete: root(sa) + "/" + path });
async function fsCommit(sa, writes) {
  for (let i = 0; i < writes.length; i += 400) {
    const r = await fetch("https://firestore.googleapis.com/v1/" + root(sa) + ":commit", { method: "POST", headers: await authz(sa), body: JSON.stringify({ writes: writes.slice(i, i + 400) }) });
    if (!r.ok) throw new Error("firestore " + r.status);
  }
}
// remove a clip completely: its pieces, its comments, its description and the owner's list entry
async function clipWipe(sa, id, c, ownerUid) {
  const writes = [], n = c && c.n ? Math.min(Number(c.n) || 0, 64) : 0;
  for (let i = 0; i < n; i++) writes.push(wrDel(sa, "clipd/" + id + "_" + i));
  try { for (const m of await fsList(sa, "clips/" + id + "/c", 400)) writes.push(wrDel(sa, "clips/" + id + "/c/" + m._id)); } catch (e) {}
  writes.push(wrDel(sa, "clips/" + id));
  if (ownerUid) writes.push(wrUpd(sa, "chatidx/" + ownerUid, [[["cl", id], undefined]]));
  writes.push(wrUpd(sa, "clipidx/main", [[["e", id], undefined]]));
  try { for (const r of await fsList(sa, "clipreports", 300)) if (String(r._id).startsWith(id + "__")) writes.push(wrDel(sa, "clipreports/" + r._id)); } catch (e) {}
  await fsCommit(sa, writes);
  CLC.t = 0;
}
const clipLikes = (c) => Object.keys((c && c.l) || {}).length;
function clipPub(c, id, uid) {
  return { id, by: String(c.on || ""), own: !!uid && c.o === uid, ts: c.ts || 0, n: c.n || 0, sz: c.sz || 0, ty: c.ty || "", st: c.st || "up", dur: c.dur || 0, w: c.w || 0, h: c.h || 0, lv: c.lv || "", p: c.p || "", likes: clipLikes(c), liked: !!uid && !!(c.l && c.l[uid]) };
}
// ---------- the clips index: one small document that lists every finished clip, so the Clips page needs no scan ----------
const CLIPIDX = "clipidx/main", CL_PAGE = 12;
const idxEnt = (c) => ({ t: c.ts || 0, lv: String(c.lv || ""), by: String(c.on || ""), d: c.dur || 0, k: clipLikes(c), cn: c.cn || 0 });
let CLC = { t: 0, e: null }, PRC = { t: 0, v: null };
const ICW = new Map(), GCI = new Map();   // v318b: fewer database reads/writes for calls
async function clipIdx(sa) {
  if (CLC.e && CLC.t > Date.now()) return CLC.e;
  let d = await fsGet(sa, CLIPIDX);
  if (!d || !d.built) { // first use: build it from the clips that already exist
    const e = {};
    for (const c of await fsList(sa, "clips", 300)) if (c.st === "ok" && okClip(c._id)) e[c._id] = idxEnt(c);
    const ents = Object.keys(e).map((k) => [["e", k], e[k]]); ents.push([["built"], Date.now()]);
    await fsSet(sa, CLIPIDX, ents); d = { e };
  }
  CLC = { t: Date.now() + 10000, e: d.e || {} };
  return CLC.e;
}
async function clipIdxPut(sa, id, c, patch) { await fsSet(sa, CLIPIDX, [[["e", id], Object.assign(idxEnt(c), patch || {})]]); CLC.t = 0; }
// ---------- comment threads: a clip has one, and so does every level page (id "L<level>") ----------
const okThr = (s) => okClip(s) || /^L-?\d{1,10}$/.test(String(s || ""));
const thrOf = (id) => String(id)[0] === "L" ? { level: true, lv: String(id).slice(1), coll: "lvc/" + String(id).slice(1) + "/c", par: "lvc/" + String(id).slice(1) } : { level: false, lv: "", coll: "clips/" + id + "/c", par: "clips/" + id };
const cmPub = (m, uid, mod, owner) => ({ id: m._id, name: String(m.n || ""), t: String(m.t || ""), ts: m.ts || 0, r: m.r || "", own: !!uid && m.u === uid, can: !!uid && (m.u === uid || !!owner || mod) });
// after a comment is removed: keep the thread's count right and drop the replies that hung off it
async function thrAfterDel(sa, id, c) {
  const th = thrOf(id), left = await fsList(sa, th.coll, 400);
  if (th.level) await fsSet(sa, th.par, [[["cn"], left.length]]);
  else if (c) { c.cn = left.length; await fsSet(sa, th.par, [[["cn"], c.cn]]); await clipIdxPut(sa, id, c); }
}
async function thrDrop(sa, id, cid, c) { // delete one comment, its replies, and any reports about them
  const th = thrOf(id), all = await fsList(sa, th.coll, 400), gone = all.filter((m) => m._id === cid || m.r === cid).map((m) => m._id), writes = [];
  for (const g of gone) { writes.push(wrDel(sa, th.coll + "/" + g)); writes.push(wrDel(sa, "clipreports/" + id + "__" + g)); }
  if (writes.length) await fsCommit(sa, writes);
  const left = all.length - gone.length;
  if (th.level) await fsSet(sa, th.par, [[["cn"], left]]);
  else if (c) { c.cn = left; await fsSet(sa, th.par, [[["cn"], left]]); await clipIdxPut(sa, id, c); }
  return gone.length;
}
// ---------- in-app alerts (the bell): newest 30 per player ----------
const NOTE_KEEP = 30;
async function noteAdd(sa, uid, n) {
  try {
    const cur = (await fsGet(sa, "notes/" + uid)) || {}, e = cur.e || {}, ks = Object.keys(e).sort(), id = mkId();
    const ents = [[["e", id], { k: String(n.k).slice(0, 10), n: oneLine(n.n, 30), u: String(n.u || "").slice(0, 70), x: oneLine(n.x, 100), t: Date.now() }]];
    for (const k of ks.slice(0, Math.max(0, ks.length + 1 - NOTE_KEEP))) ents.push([["e", k], undefined]);
    await fsSet(sa, "notes/" + uid, ents);
  } catch (e) {}
}
// AREDL-style bell notifications that aren't already kept elsewhere (bellnote/<uid>): a submission put under
// consideration ("uc"), a clan invitation ("inv") and an accepted invitation ("invacc"). "c" is when "Clear all" was pressed.
const BELL_KEEP = 50;
async function bellAdd(sa, uid, n) {
  try {
    if (!okUid(uid)) return;
    const cur = (await fsGet(sa, "bellnote/" + uid)) || {}, e = cur.e || {}, id = mkId();
    const ents = [[["e", id], { k: String(n.k).slice(0, 8), lvl: Number(n.lvl) || 0, w: oneLine(n.w, 40), cl: oneLine(n.cl, 60), ts: Date.now() }]];
    const ks = Object.keys(e).sort((x, y) => (e[x].ts || 0) - (e[y].ts || 0));
    for (const k of ks.slice(0, Math.max(0, ks.length + 1 - BELL_KEEP))) ents.push([["e", k], undefined]);
    await fsSet(sa, "bellnote/" + uid, ents);
  } catch (e) {}
}
const MEN_RE = /(?:^|[^A-Za-z0-9_@-])@([A-Za-z0-9_-]{3,20})(?![A-Za-z0-9_-])/g;
const mentionsOf = (text) => { const out = []; let m; MEN_RE.lastIndex = 0; while ((m = MEN_RE.exec(String(text || ""))) && out.length < 4) { const l = m[1].toLowerCase(); if (!out.includes(l)) out.push(l); } return out; };
// Who hears about a new comment: the person replied to, anyone @mentioned, and a video's owner. Each person once, never the writer.
async function cmNotify(sa, p) {
  const told = new Set([p.uid]), jobs = [];
  const tell = (to, kind, title, note, tag) => { if (!to || told.has(to)) return; told.add(to); jobs.push(notifyUser(sa, to, { kind, title, body: p.text, url: p.url, tag }), noteAdd(sa, to, note)); };
  if (p.parent) tell(p.parent, "men", p.name + " replied to your comment", { k: "reply", n: p.name, u: p.url, x: p.text }, "re-" + p.tag);
  const names = mentionsOf(p.text), uids = await Promise.all(names.map((n) => uidOf(sa, n).catch(() => null)));
  uids.forEach((u) => tell(u, "men", p.name + " mentioned you", { k: "mention", n: p.name, u: p.url, x: p.text }, "mn-" + p.tag));
  if (p.owner) tell(p.owner, "cl", p.name + " commented on your video", { k: "comment", n: p.name, u: p.url, x: p.text }, "cl-" + p.tag);
  await Promise.all(jobs);
}
const FR_MAXF = 100, FR_MAXI = 60, FR_MAXO = 30;
const frOf = (idx) => { const fr = (idx && idx.fr) || {}; return { f: fr.f || {}, i: fr.i || {}, o: fr.o || {} }; };
const frRows = (m, n) => Object.keys(m || {}).map((u) => ({ uid: u, name: String((m[u] && m[u].n) || ""), t: (m[u] && m[u].t) || 0 })).sort((x, y) => (y.t - x.t) || (x.name < y.name ? -1 : 1)).slice(0, n);
const frPub = (idx) => { const fr = frOf(idx); return { f: frRows(fr.f, FR_MAXF).sort((x, y) => (x.name.toLowerCase() < y.name.toLowerCase() ? -1 : x.name.toLowerCase() > y.name.toLowerCase() ? 1 : 0)), i: frRows(fr.i, FR_MAXI), o: frRows(fr.o, FR_MAXO) }; };
async function frMake(sa, uid, name, peer, pname) {
  const now = Date.now();
  await fsSet(sa, "chatidx/" + uid, [[["fr", "f", peer], { n: pname, t: now }], [["fr", "i", peer], undefined], [["fr", "o", peer], undefined]]);
  await fsSet(sa, "chatidx/" + peer, [[["fr", "f", uid], { n: name, t: now }], [["fr", "o", uid], undefined], [["fr", "i", uid], undefined]]);
}


// ---- v352: live Geometry Dash tracking ----
const GD_ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function gdNewCode() { const u = new Uint8Array(20); crypto.getRandomValues(u); let s = ""; for (let i = 0; i < 20; i++) s += GD_ALPHA[u[i] % GD_ALPHA.length]; return s; }
let GDIDS = { t: 0, v: null };
let GDINFO = [];
// the ids of the levels on the list (index.html plus the admin panel's saved online copy), so the mod only reports levels that are on the list
async function gdIds(env, origin, sa) {
  if (GDIDS.v && GDIDS.t > Date.now()) return GDIDS.v;
  const keys = [], idmap = {}, meta = {};
  try {
    const html = await (await env.ASSETS.fetch(new Request(origin + "/", { headers: { accept: "text/html" } }))).text();
    const SO = '<script id="state" type="application/json">', i = html.indexOf(SO);
    if (i >= 0) { const st = JSON.parse(html.slice(i + SO.length, html.indexOf("</script>", i))); for (const l of st.levels || []) { keys.push(String(l.id)); meta[String(l.id)] = { n: String(l.name || "").slice(0, 60), p: Number(l.points) || 0 }; } }
  } catch (e) {}
  try {
    const c = (await fsGet(sa, "approved/cfg_levels")) || {};
    for (const k of c.removed || []) { const j = keys.indexOf(String(k)); if (j >= 0) keys.splice(j, 1); }
    for (const k of Object.keys(c.added || {})) if (!keys.includes(String(k))) keys.push(String(k));
    for (const k of Object.keys(c.idmap || {})) idmap[String(k)] = String(c.idmap[k]);
  } catch (e) {}
  const ids = [...new Set(keys.map((k) => idmap[k] || k).filter((x) => /^\d{1,10}$/.test(x)))];
  GDINFO = ids.map((id, i) => { const m = meta[id] || meta[Object.keys(idmap).find((k) => idmap[k] === id)] || {}; return { i: Number(id), n: m.n || ("Level " + id), r: i + 1, p: m.p || 0 }; });
  GDIDS = { t: Date.now() + 120000, v: ids };
  return ids;
}


// ---------- v455: Staff Portal tools, modelled on AREDL's backend (github.com/All-Rated-Extreme-Demon-List/aredl-backend-v2) ----------
// Roles carry permissions; admins (and the owner) always have every permission. Everything here is written by this
// server with the service account, so the site's database rules don't need to change.
//   staff/roles      { r: { <rid>: { n, c, k (rank 1-99), hide, p: [perm] } }, m: { <uid>: { <rid>: 1 } }, nm: { <uid>: name } }
//   staff/queue      { q: { <pending id>: { s: "claimed"|"consider"|"review", by, bn, at, pn, pnb, h: [ { t, bn, x } ] } } }
//   staff/switch     { open, why, by, at, log: { <ts>: { o, bn, w } } }
//   staff/decisions  { d: { <pending id>: { u, n, s, t, l } } }
//   staff/shifts     { s: { <sid>: { u, n, a, b } }, w: { <wid>: { u, n, d, h, m, len } } }   times in ms (UTC); recurring: weekday d (0 = Sunday, UTC), h:m start, len hours
//   levelinfo/<lvl>  { u: { <id>: { t, d, x, bn, at } }, n: { <id>: { k, x, bn, at } } }
// AREDL's permissions (its explanations are in app/src/lib/staff.ts). Admins have all of them, a role gives the ones it is made with
const STAFF_PERMS = ["level_modify", "level_custom_copies_modify", "level_updates_modify", "level_notes_modify", "level_tags_modify", "tag_modify", "record_modify", "pack_tier_modify", "pack_modify", "placeholder_create", "user_modify", "user_ban", "role_assign", "role_modify", "merge_review", "direct_merge", "clan_modify",
  "submission_review", "submission_edit_non_self_claimed", "submission_edit_with_raw_footage", "submission_see_statistics", "submission_see_other_reviewer_statistics", "shift_manage", "shift_create_own", "submission_status_manage", "maintenance_run", "bounty_manage", "view_audit_log"].map((p) => [p, p]);
const STAFF_PERM_IDS = STAFF_PERMS.map((p) => p[0]);
const UPD_TYPES = ["buff", "nerf", "balance", "bugfix", "other"], NOTE_KINDS = ["public", "reviewer", "other"];
let ROLES = { t: 0, v: null };
async function rolesDoc(sa, fresh) {
  if (!fresh && ROLES.v && ROLES.t > Date.now()) return ROLES.v;
  const v = (await fsGet(sa, "staff/roles")) || {};
  v.r = v.r || {}; v.m = v.m || {}; v.nm = v.nm || {};
  ROLES = { t: Date.now() + 20000, v };
  return v;
}
// { admin, owner, rank, perms: Set, roles: [{ id, n, c, k }] }
async function staffOf(sa, uid, admin) {
  if (!uid) return { admin: false, owner: false, rank: 0, perms: new Set(), roles: [] };
  const owner = admin ? await isOwnerUid(sa, uid) : false, rd = await rolesDoc(sa), mine = Object.keys(rd.m[uid] || {}).filter((id) => rd.r[id]);
  const roles = mine.map((id) => ({ id, n: rd.r[id].n || "", c: rd.r[id].c || "", k: Number(rd.r[id].k) || 1 }));
  const perms = new Set(admin ? STAFF_PERM_IDS : []);
  // a role gives its own permissions and those of the role it inherits from
  const give = (id, n) => { const r = rd.r[id]; if (!r || n > 8) return; for (const p of r.p || []) if (STAFF_PERM_IDS.includes(p)) perms.add(p); if (r.inh) give(r.inh, n + 1); };
  for (const id of mine) give(id, 0);
  const rank = admin ? (owner ? 1000 : 100) : roles.reduce((m, r) => Math.max(m, r.k), 0);
  return { admin, owner, rank, perms, roles };
}
const sid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function needPerm(st, p) { if (!st.perms.has(p)) throw fail(403, "perm", "You don't have permission to do that."); }
// one decided submission, kept for reviewer statistics (the newest 3000)
async function logDecision(sa, id, uid, name, dec, lvl, own) {
  const doc = (await fsGet(sa, "staff/decisions")) || {}, d = doc.d || {}, ents = [[["d", id], { u: uid, n: name, s: dec, t: Date.now(), l: Number(lvl) || 0, ...(own ? { q: own.q ? 1 : 0 } : {}) }]];
  const keys = Object.keys(d).filter((k) => k !== id);
  if (keys.length >= 3000) keys.sort((x, y) => (d[x].t || 0) - (d[y].t || 0)).slice(0, keys.length - 2999).forEach((k) => ents.push([["d", k], undefined]));
  await fsSet(sa, "staff/decisions", ents);
  let q = null; if (own) q = { pn: own.pn }; else { try { q = (((await fsGet(sa, "staff/queue")) || {}).q || {})[id] || null; } catch (e) {}
  try { await fsSet(sa, "staff/queue", [[["q", id], undefined]]); } catch (e) {} }
  return { was: (d[id] || {}).s || "", pn: (q && q.pn) || "" }; // the decision before this one, and the private reviewer notes
}
// the shared part of accepting or declining a submission: the player's record status, their alert, and the stats log
// the Discord account behind a Timmylist account: accounts made with Discord carry the id, others have it once they link Discord
async function discordIdOf(sa, u) {
  const own = /^discord_(\d{5,25})$/.exec(u); if (own) return own[1];
  const dd = (await fsGet(sa, "discord/" + u)) || {}, id = String(dd.id || "");
  return /^\d{5,25}$/.test(id) ? id : (/\/avatars\/(\d{5,25})\//.exec(String(dd.avatar || "")) || [])[1] || "";
}
// DM the player on Discord that their record was accepted or denied; how it went is kept with the decision (staff/decisions d.<id>.dm)
async function dmDecision(sa, token, tuid, id, rec) {
  if (!token) return;
  const did = await discordIdOf(sa, tuid); if (!did) return;
  let st; try { st = await sendDm(token, did, recordMessage(rec)); } catch (e) { st = "error"; }
  await fsSet(sa, "staff/decisions", [[["d", id, "dm"], st]]);
}
// the bot's posts in the records channel and the staff archive (only once /settings has picked the channels)
async function postDecision(sa, bot, o, tuid, uid) {
  if (!bot || !bot.token) return;
  const ch = ((await fsGet(sa, "staff/bot")) || {}).ch || {}; if (!ch.records && !ch.archive) return;
  const [M, did, byDid] = await Promise.all([loadModel(bot.env, bot.origin).catch(() => null), tuid ? discordIdOf(sa, tuid).catch(() => "") : "", discordIdOf(sa, uid).catch(() => "")]);
  const l = M && (M.lvById.get(o.lvl) || M.lvById.get(String(o.lvl)));
  const m = recordPosts(Object.assign(o, { did, byDid, level: { name: (l && l.name) || o.ln, position: l && l.rank > 0 ? l.rank : 0 } }));
  const say = async (id, msg) => { const r = await dcCall(bot.token, "/channels/" + id + "/messages", "POST", msg); if (!r.ok) console.log("bot post failed", r.status, r.j && r.j.message); };
  if (ch.archive) await say(ch.archive, m.staff);
  if (ch.records) { await say(ch.records, m.pub); if (m.video) await say(ch.records, m.video); }
}
// a platformer completion time in milliseconds (0 when there is none), at most 100 hours like the site's time box
const okTime = (v) => { const n = Math.round(Number(v) || 0); return n > 0 && n < 360000000 ? n : 0; };
// AREDL+ members' submissions wait in a queue of their own; on the Timmylist that is everyone with the Supporters role
let SUP = { t: 0, v: new Set() };
async function supporters(sa) {
  if (SUP.t > Date.now()) return SUP.v;
  const d = (await fsGet(sa, "approved/cfg_team").catch(() => null)) || {}, v = new Set();
  for (const t of Array.isArray(d.team) ? d.team : []) if (t && /supporter|(tml|aredl)\s*\+/i.test(String(t.role || ""))) for (const n of t.names || []) v.add(String(n).trim().toLowerCase());
  SUP = { t: Date.now() + 60000, v };
  return v;
}
const inPrio = (sup, p) => sup.has(String(p.by || p.user || "").toLowerCase()) || sup.has(String(p.user || "").toLowerCase());
// own (from the admin panel, functions/_lib/staff.js): { src: the submission as it was just saved, pn: private notes, tuid: whose submission list it is in }
async function recDecideCore(sa, body, uid, name, defer, bot, own) {
  const token = bot && bot.token;
  if (!okPid(body.id)) throw fail(400, "bad request");
  const dec = body.decision === "accepted" ? "accepted" : body.decision === "declined" ? "declined" : "";
  if (!dec) throw fail(400, "bad request");
  const pend = own ? own.src : await fsGet(sa, "pending/" + body.id), src = pend || {};
  const lvl = Number(src.lvl != null ? src.lvl : body.lvl);
  let log = null; try { log = await logDecision(sa, body.id, uid, name, dec, lvl, own); } catch (e) {}
  let tuid = okUid(src.uid) ? String(src.uid) : okUid(body.uid) ? String(body.uid) : "";
  const by = String(src.by || body.by || "");
  if (!tuid && by) tuid = (await uidOf(sa, by)) || "";
  const acc = tuid; if (!tuid && own) tuid = own.tuid; // a player without an account: the submission is kept for the staff
  if (log && log.was !== dec && Number.isFinite(lvl)) { // one post per decision
    const post = { s: dec, lvl, ln: oneLine(body.ln, 80), player: oneLine(src.user != null ? src.user : body.user, 30), by: name, dev: oneLine(src.dev, 30), cid: String(src.cid || "").replace(/\D/g, "").slice(0, 12), video: String(src.video != null ? src.video : body.video || "").slice(0, 500), raw: String(src.raw || "").slice(0, 500), mod: oneLine(src.mod, 40), userNotes: oneLine(src.notes, 300), notes: oneLine(body.reason, 200), privateNotes: log.pn, ts: Date.now() };
    try { await defer(postDecision(sa, bot, post, tuid, uid)); } catch (e) {}
  }
  if (!tuid) return { ok: true, skipped: "no account" };
  if (!Number.isFinite(lvl)) throw fail(400, "bad request");
  const rec = { lvl, ln: oneLine(body.ln, 80), u: oneLine(src.user != null ? src.user : body.user, 30), v: okVideo(src.video != null ? src.video : body.video), s: dec, r: dec === "declined" || own ? oneLine(body.reason, 200) : "", ts: Date.now(), by: name, sts: Number(src.ts) || 0, dev: oneLine(src.dev, 30), mod: oneLine(src.mod, 40), cid: String(src.cid || "").replace(/\D/g, "").slice(0, 12), raw: /^https?:\/\//.test(String(src.raw || "")) ? String(src.raw).slice(0, 300) : "", n: oneLine(src.notes, 300) };
  if (okTime(src.ct)) rec.ct = okTime(src.ct);
  const ru = (await fsGet(sa, "recuser/" + tuid)) || {}, ents = [[["d", body.id], rec]];
  const old = Object.keys(ru.d || {}).filter((k) => k !== body.id).sort((x, y) => ((ru.d[y] || {}).ts || 0) - ((ru.d[x] || {}).ts || 0));
  for (const k of old.slice(REC_KEEP - 1)) ents.push([["d", k], undefined]);
  await fsSet(sa, "recuser/" + tuid, ents);
  if (dec === "declined") {
    const cm = /#\/clip\/(c[a-z0-9]{11})(?![a-z0-9])/.exec(String(src.video != null ? src.video : body.video || ""));
    if (cm) { try { const cc = await fsGet(sa, "clips/" + cm[1]); if (cc && cc.o === tuid) await clipWipe(sa, cm[1], cc, cc.o); } catch (e) {} }
  }
  if (own && !acc) return { ok: true, skipped: "no account" };
  if (dec === "accepted") { try { await defer(clanNotify(sa, rec, tuid)); } catch (e) {} }
  const was = ru.d && ru.d[body.id];
  if (!was || was.s !== dec) { try { await defer(dmDecision(sa, token, tuid, body.id, rec)); } catch (e) {} } // one DM per decision
  try { await defer(notifyUser(sa, tuid, { kind: "rec", title: dec === "accepted" ? "Record accepted" : "Record declined", body: "Your record on " + (rec.ln || "a level") + (dec === "accepted" ? " was accepted." : " was declined" + (rec.r ? ": " + rec.r : ".")), url: "#/sub", tag: "rec-" + body.id })); } catch (e) {}
  return { ok: true };
}
// v470: clan notifications (Settings > List Settings). Each clan member picks 0 = none, 1 = only first clan completions, 2 = all.
// "First" means no other member of the clan had an accepted record on that level before (tracked in clanfirst/<clan id>).
const CLANNOTE_KEEP = 50;
async function clanNotify(sa, rec, tuid) {
  const who = String(rec.u || "").trim(); if (!who) return;
  const clan = await clanOfName(sa, who); if (!clan) return;
  const me = playerOf(who), lvl = String(rec.lvl);
  const firstDoc = (await fsGet(sa, "clanfirst/" + clan.id)) || {}, first = !(firstDoc.l && firstDoc.l[lvl]);
  try { if (first) await fsSet(sa, "clanfirst/" + clan.id, [[["l", lvl], { u: who.slice(0, 30), t: Date.now() }]]); } catch (e) {}
  const names = [...clan.members].filter((m) => m !== me);
  for (const acc of Object.keys(LINKS)) { const pl = String(LINKS[acc]).toLowerCase(); if (clan.members.has(pl) && pl !== me && !names.includes(acc)) names.push(acc); }
  const uids = [...new Set((await Promise.all(names.slice(0, 60).map((n) => uidOf(sa, n).catch(() => null)))).filter((u) => u && u !== tuid))];
  await Promise.all(uids.map(async (u) => {
    const pr = (await fsGet(sa, "profx/" + u)) || {}, cn = Number(pr.cn) || 0;
    if (!cn || (cn === 1 && !first)) return;
    const cur = (await fsGet(sa, "clannote/" + u)) || {}, e = cur.e || {}, id = mkId();
    const ents = [[["e", id], { lvl: Number(rec.lvl), ln: oneLine(rec.ln, 80), u: who.slice(0, 30), ts: Date.now() }]];
    const ks = Object.keys(e).sort((x, y) => (e[x].ts || 0) - (e[y].ts || 0));
    for (const k of ks.slice(0, Math.max(0, ks.length + 1 - CLANNOTE_KEEP))) ents.push([["e", k], undefined]);
    await fsSet(sa, "clannote/" + u, ents);
    await notifyUser(sa, u, { kind: "rec", title: "Clan completion", body: "Your clan member " + who + "'s submission for " + (rec.ln || "a level") + " has been accepted!", url: "#/sub", tag: "clan-" + id });
  }));
}
// public level info: updates + public notes (reviewers also get reviewer notes)
function lvlInfoPub(d, staffView) {
  const u = Object.keys(d.u || {}).map((id) => Object.assign({ id }, d.u[id])).sort((x, y) => String(y.d || "").localeCompare(String(x.d || "")) || (y.at || 0) - (x.at || 0));
  const n = Object.keys(d.n || {}).map((id) => Object.assign({ id }, d.n[id])).filter((x) => staffView || x.k === "public").sort((x, y) => (y.at || 0) - (x.at || 0));
  if (!staffView) { u.forEach((x) => { delete x.bn; }); n.forEach((x) => { delete x.bn; }); }
  return { updates: u, notes: n };
}

// a change to the list: written to the activity log, posted on Discord and in the site's news
async function auditPost(c, act, w, n, more) {
  await modLog(c.sa, c.name, act, w, n, more);
  if (!DC_POST[act]) return;
  await discordPost(c.env, act, tidy(w, 30), tidy(n, 80));
  try {
    const ts = Date.now(), line = luLine(act, tidy(w, 30), tidy(n, 80));
    await fsSet(c.sa, "chat/main/m/" + mkId(), [[["k"], "lu"], [["act"], act], [["w"], tidy(w, 30)], [["n"], tidy(n, 80)], [["text"], line], [["from"], "list"], [["name"], "The Timmylist"], [["ts"], ts]]);
    await fsSet(c.sa, "chatmeta/main", [[["ts"], ts], [["last"], line.slice(0, 60)], [["name"], "The Timmylist"], [["from"], "list"]]);
  } catch (e) {}
}
const STAFF_ACT = staffActions({ fail, fsReplace, fsPage, fsGet, fsSet, fsList, fsDelete, fsSaveAll, fsEdit, oneLine, okVideo, okTime, okUid, okPid, uidOf, userName, isAdmin, isOwnerUid, ownerUid, rolesDoc, rolesChanged: () => { ROLES.t = 0; }, modLog, auditPost, banLog, recDecideCore, bellAdd, discordIdOf, supporters, inPrio, mkId, sid, rate, slugOf, lvlInfoPub, LINKS, PERMS: STAFF_PERM_IDS, clansChanged: () => { CL.t = 0; CL.v = null; }, adminsChanged: (u) => ADM.delete(u), namesChanged: (u) => NAMES.delete(u), readUnranked, unrankedChanged, MODLOG_KEEP });

const REMOVED = new Set(("dcSay presence online clipGet lvcList progLevel progGet chalGet pollGet sugGet clipList vote inbox msgs send quiet disSet schedSet schedRun wpSet wpGet react img del edit pin search report block notes "
  + "progDel chalPost chalDel pollVote pollEnd sugAdd sugVote sugPromote sugDel frFeed frHide frOnline frList frRemove frReq frAccept frDecline frCancel clipNew clipPut clipDone clipMine clipDel clipLike clipCm clipCmDel lvcDel clipReport "
  + "grpDelete grpCreate grpInfo grpAdd grpLeave grpKick grpRename gcKick gcInfo gcJoin gcPoll gcSig callStart callEnd callGet callAnswer ctlStop ctlList ctlEnd ctlStart pushKey pushState pushSub pushOff pushPrefs pushTest stSet stGet "
  + "hist pins appeal modMute setLock setWords chatCfg setMod mods appeals appealAct clipReports clipRepAct mod modDel repimg dismiss mute unmute purge").split(" "));
export async function onRequestPost(context) {
  const { request, env } = context;
  // alerts finish after the reply when the platform allows it; otherwise (tests, local runs) they are awaited
  const defer = (p) => { p = Promise.resolve(p).catch(() => {}); if (context.waitUntil) { try { context.waitUntil(p); return Promise.resolve(); } catch (e) {} } return p; };
  const { FIREBASE_SERVICE_ACCOUNT, FIREBASE_API_KEY } = env;
  if (!FIREBASE_SERVICE_ACCOUNT) return json({ error: "setup", message: "Chat and likes aren't set up on this site yet." }, 500);
  let sa; try { sa = JSON.parse(FIREBASE_SERVICE_ACCOUNT); } catch (e) { return json({ error: "setup", message: "Chat and likes are misconfigured." }, 500); }
  let body; try { body = await request.json(); } catch (e) { return json({ error: "bad request" }, 400); }
  if (!body || typeof body !== "object") return json({ error: "bad request" }, 400);
  const a = body.a, bearer = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  try {
    // features of the old site that AREDL doesn't have, switched off (their saved data is untouched)
    if (REMOVED.has(a)) return json({ error: "removed", message: "This feature was removed." }, 410);
    // an API key (only /api/v2 passes one on, for the "@me" pages): it reads your own things and is never staff
    let viaKey = false, uid = null;
    if (context.apiKey) {
      const k = await readKey(sa, context.apiKey);
      if (!k || !["bell", "mySet", "myRecords"].includes(a) || k.made < Number(((await fsGet(sa, "apikeys/" + k.uid)) || {}).cut || 0)) return json({ error: "key", message: "This API key is invalid, expired or revoked." }, 401);
      uid = k.uid; viaKey = true; body.clear = body.mark = undefined;
    } else uid = bearer ? await verifyIdToken(bearer, FIREBASE_API_KEY, sa.project_id) : null;

    // ---------- log in with a username: Firebase only knows emails, so the password is checked here for the account behind the name ----------
    if (a === "pwLogin") {
      const nm = oneLine(body.name, 40).trim(), pass = String(body.pass || "").slice(0, 200), ip = request.headers.get("cf-connecting-ip") || "x", no = () => json({ error: "wrong", message: "Wrong username or password" }, 401);
      if (!rate("ip" + ip, "pwl", 10, 60000) || !rate("n" + nm.toLowerCase(), "pwl", 10, 300000)) return json({ error: "slow", message: "Too many tries. Wait a few minutes and try again" }, 429);
      if (!nm || pass.length < 6) return no();
      const u = await uidOf(sa, nm), au = u ? await authUser(sa, u) : null;
      if (!au || !au.email || au.disabled) return no();
      const key = FIREBASE_API_KEY || (await loadModel(env, new URL(request.url).origin)).pg.key;
      const r = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + encodeURIComponent(key), { method: "POST", headers: { "content-type": "application/json", Referer: "https://www.timmylist.org/" }, body: JSON.stringify({ email: au.email, password: pass, returnSecureToken: true }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.localId !== u) return /TOO_MANY/.test(String(j.error && j.error.message)) ? json({ error: "slow", message: "Too many tries. Wait a few minutes and try again" }, 429) : no();
      return json({ ok: true, token: await customToken(sa, u) });
    }

    // ---------- v286: leaderboard status (public list of accounts that chose Unranked) ----------
    if (a === "unranked") {
      const u = await shared("unranked", 60e3, () => readUnranked(sa));
      // v467: "part" = unranked players whose completions still count for their country and clan (AREDL "Unranked status: User profile only")
      return json({ ok: true, names: u.v, part: u.p });
    }
    // ---------- v279: online status (public, like Discord) ----------
    if (a === "presence") {
      const names = (Array.isArray(body.names) ? body.names : []).map((n) => oneLine(n, 30)).filter(Boolean).slice(0, 20), out = {};
      if (!rate("ip" + (request.headers.get("cf-connecting-ip") || "x"), "prs", 30, 60000)) return json({ error: "slow" }, 429);
      const pr = await presenceList(sa);
      await Promise.all(names.map(async (n) => { const u = await uidOf(sa, n); if (!u) return; const d = await fsGet(sa, "status/" + u), o = presOf(d, pr.find((x) => x._id === u), false); out[n.toLowerCase()] = Object.assign({ uid: u }, o || { on: "off" }); }));
      return json({ ok: true, st: out });
    }
    if (a === "online") {
      const pr = await presenceList(sa), now = Date.now();
      const live = pr.filter((d) => d.ts && d.ts > now - ONLINE && !d.ho && d.name).slice(0, 80);
      const rows = await Promise.all(live.map(async (d) => { const st = await stCached(sa, d._id); if (st && st.p === "inv") return null; return { uid: d._id, name: String(d.name), p: (st && st.p) || "", c: Number(d.ic) > now - 150000 ? 1 : 0 }; }));
      return json({ ok: true, on: rows.filter(Boolean).slice(0, 60) });
    }

    // ---------- v274: messages from Discord (the bot's /say command) ----------
    if (a === "dcSay") {
      const k = String(env.DISCORD_REGISTER_KEY || "");
      if (!k || String(body.key || "") !== k) return json({ error: "forbidden" }, 403);
      const dn = oneLine(body.name, 24).replace(/[@#]/g, ""), t = modText(cleanText(body.text)), du = String(body.du || "").replace(/[^0-9]/g, "").slice(0, 24);
      if (!dn || !t || !du) return json({ error: "bad request" }, 400);
      if (!rate("dc" + du, "msg", 5, 10000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      if (!(await settings(sa)).chat) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      const ts = Date.now(), nm = dn + " (Discord)";
      await fsSet(sa, "chat/main/m/" + mkId(), [[["from"], "dc_" + du], [["name"], nm], [["text"], t], [["img"], false], [["ts"], ts], [["dc"], true]]);
      await fsSet(sa, "chatmeta/main", [[["ts"], ts], [["last"], t.slice(0, 60)], [["name"], nm], [["from"], "dc_" + du]]);
      return json({ ok: true });
    }

    // ---------- like counts: public ----------
    if (a === "votes") {
      if (!VC.v || VC.t < Date.now()) {
        const docs = await fsList(sa, "votes", 1500), all = {};
        for (const d of docs) all[d._id] = d.v || {};
        VC = { t: Date.now() + 10 * 60 * 1000, v: all };   // v318b: 10 minutes (up to 1500 reads each time); votes update it in place
      }
      const c = {}, mine = {};
      for (const id in VC.v) {
        let up = 0, dn = 0; const m = VC.v[id];
        for (const u in m) { if (m[u] > 0) up++; else if (m[u] < 0) dn++; }
        if (up || dn) c[id] = [up, dn];
        if (uid && m[uid]) mine[id] = m[uid] > 0 ? 1 : -1;
      }
      return json({ ok: true, c, mine });
    }

    // ---------- videos: anyone can watch (no sign-in needed) ----------
    if (a === "clipInfo" || a === "clipGet") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "clipget", a === "clipGet" ? 900 : 240, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const id = String(body.id || "");
      if (!okClip(id)) return json({ error: "gone", message: "That video isn't here any more." }, 404);
      if (a === "clipGet") {
        const i = Number(body.i);
        if (!Number.isInteger(i) || i < 0 || i >= 64) return json({ error: "bad request" }, 400);
        const d = await fsGet(sa, "clipd/" + id + "_" + i);
        if (!d || typeof d.d !== "string") return json({ error: "gone", message: "That video isn't here any more." }, 404);
        return json({ ok: true, d: d.d });
      }
      const c = await fsGet(sa, "clips/" + id);
      if (!c || (c.st !== "ok" && c.o !== uid)) return json({ error: "gone", message: "That video isn't here any more." }, 404);
      const list = (await fsList(sa, "clips/" + id + "/c", 400)).sort((x, y) => (x._id < y._id ? -1 : 1)).slice(-100);
      const mod = uid ? await isAdmin(sa, uid) : false;
      return json({ ok: true, clip: clipPub(c, id, uid), mod, cms: list.map((m) => cmPub(m, uid, mod, c.o === uid)) });
    }
    // ---------- comments on a level's page: anyone can read ----------
    if (a === "lvcList") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "lvclist", 120, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const lv = String(body.lv == null ? "" : body.lv), id = "L" + lv;
      if (!/^-?\d{1,10}$/.test(lv)) return json({ error: "bad request" }, 400);
      const list = (await fsList(sa, thrOf(id).coll, 400)).sort((x, y) => (x._id < y._id ? -1 : 1)).slice(-200), mod = uid ? await isAdmin(sa, uid) : false;
      return json({ ok: true, mod, cms: list.map((m) => cmPub(m, uid, mod, false)) });
    }
    // ---------- profiles: bio and pinned video are public ----------
    if (a === "profGet") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "profget", 120, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const pu = await uidOf(sa, oneLine(body.u, 20));
      if (!pu) return json({ ok: true, bio: String((((await loadModel(env, new URL(request.url).origin).catch(() => null)) || {}).people || {})[String(body.u || "").trim().toLowerCase()]?.bio || ""), pin: null, ph: 1 }); // nobody has claimed this name yet
      const d = (await fsGet(sa, "profx/" + pu)) || {};
      let pin = null;
      if (okClip(d.pin)) { const c = await fsGet(sa, "clips/" + d.pin); if (c && c.st === "ok" && c.o === pu) pin = { id: d.pin, by: String(c.on || ""), ts: c.ts || 0, dur: c.dur || 0, lv: String(c.lv || ""), p: c.p || "", likes: clipLikes(c), cn: c.cn || 0 }; }
      return json({ ok: true, ...(body.named ? { name: await userName(sa, pu) } : {}), bio: String(d.bio || ""), pin, badge: String(d.badge || ""), bglv: String(d.bglv || "") });
    }
    // ---------- profile badges everyone picked (public) ----------
    if (a === "badgeAll") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "badgeall", 60, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const e = await shared("badgesel", 300e3, () => readBadges(sa), Number(body.since) || 0), map = {};
      for (const k of Object.keys(e)) { const x = e[k] || {}; if (x.n && x.b) { const b = String(x.b), ln = String(x.n).toLowerCase(), pn = playerOf(x.n); map[ln] = b; if (pn && (!map[pn] || pn !== ln)) map[pn] = b; } }
      return json({ ok: true, map });
    }

    // ---------- progress: who is working on a level ----------
    if (a === "progLevel") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "proglv", 120, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const lv = String(body.lv == null ? "" : body.lv); if (!okLv(lv)) return json({ error: "bad request" }, 400);
      const d = (await fsGet(sa, "proglv/" + lv)) || {}, u = d.u || {}, ks = Object.keys(u).filter((k) => u[k] && u[k].p);
      const list = ks.map((k) => ({ n: String(u[k].n || ""), p: u[k].p | 0, t: u[k].t || 0, me: k === uid })).sort((x, y) => y.p - x.p || y.t - x.t);
      return json({ ok: true, n: list.length, items: list.slice(0, 12) });
    }
    // ---------- progress: someone's profile (the levels they are working on), or your own ----------
    if (a === "progGet") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "progget", 120, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const who = oneLine(body.u, 20); let pu = uid;
      if (who) { pu = await uidOf(sa, who); if (!pu) return json({ ok: true, items: [] }); }
      if (!pu) return json({ error: "unauthorized", message: "Sign in first." }, 401);
      const own = pu === uid, l = ((await fsGet(sa, "prog/" + pu)) || {}).l || {};
      const items = Object.keys(l).map((k) => ({ lv: k, p: l[k].p | 0, c: own ? !!l[k].c : false, t: l[k].t || 0 })).filter((i) => (own ? i.p || i.c : i.p)).sort((x, y) => y.t - x.t);
      return json({ ok: true, own, items });
    }
    // ---------- this week's challenge: anyone can look ----------
    if (a === "chalGet") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "chalget", 120, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const c = await chalNow(sa), ks = Object.keys(c.e);
      const top = ks.map((k) => ({ n: String(c.e[k].n || ""), p: c.e[k].p | 0, t: c.e[k].t || 0, c: String(c.e[k].c || ""), me: k === uid })).sort((x, y) => y.p - x.p || x.t - y.t).slice(0, 20);
      const mine = uid && c.e[uid] ? { p: c.e[uid].p | 0, c: String(c.e[uid].c || ""), t: c.e[uid].t || 0 } : null;
      return json({ ok: true, wk: c.w.key, end: c.w.end, lv: c.lv, note: c.note, n: ks.length, top, mine, mod: uid ? await isAdmin(sa, uid) : false });
    }
    // ---------- the community poll: anyone can look ----------
    if (a === "pollGet") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "pollget", 120, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const d = await fsGet(sa, "polls/main");
      if (!d || !d.q || !Array.isArray(d.o)) return json({ ok: true, poll: null, mod: uid ? await isAdmin(sa, uid) : false });
      const v = ((await fsGet(sa, "pollv/" + d.id)) || {}).v || {}, counts = d.o.map(() => 0);
      for (const k of Object.keys(v)) { const i = v[k] | 0; if (i >= 0 && i < counts.length) counts[i]++; }
      const mine = uid && v[uid] !== undefined ? v[uid] | 0 : -1;
      return json({ ok: true, poll: { id: d.id, q: d.q, o: d.o, ts: d.ts || 0, by: String(d.by || ""), end: !!d.end }, counts, total: counts.reduce((x, y) => x + y, 0), mine, mod: uid ? await isAdmin(sa, uid) : false });
    }

    // ---------- suggested levels: anyone can look ----------
    if (a === "sugGet") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "sugget", 120, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const e = ((await fsGet(sa, "sug/main")) || {}).e || {};
      const items = Object.keys(e).map((k) => { const x = e[k] || {}, v = x.v || {}; return { id: k, n: String(x.n || ""), l: String(x.l || ""), u: String(x.u || ""), t: String(x.t || ""), by: String(x.by || ""), ts: x.ts || 0, c: Object.keys(v).length, me: !!(uid && v[uid]), own: !!(uid && x.uid === uid) }; })
        .filter((x) => x.n).sort((x, y) => y.c - x.c || y.ts - x.ts);
      return json({ ok: true, items, mod: uid ? await isAdmin(sa, uid) : false });
    }

    if (a === "clipList") {
      const ip = request.headers.get("cf-connecting-ip") || "local";
      if (!rate(ip, "cliplist", 120, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const sort = body.sort === "top" ? "top" : "new", lv = String(body.lv || "").replace(/[^0-9]/g, "").slice(0, 12), by = oneLine(body.by, 30).toLowerCase(), off = Math.max(0, Math.min(2000, Math.floor(Number(body.o)) || 0));
      const e = await clipIdx(sa);
      const ids = Object.keys(e).filter((k) => (!lv || e[k].lv === lv) && (!by || String(e[k].by).toLowerCase() === by));
      ids.sort(sort === "top" ? (x, y) => ((e[y].k || 0) - (e[x].k || 0)) || ((e[y].t || 0) - (e[x].t || 0)) : (x, y) => (e[y].t || 0) - (e[x].t || 0));
      const page = ids.slice(off, off + CL_PAGE), rows = await Promise.all(page.map((k) => fsGet(sa, "clips/" + k).catch(() => null)));
      const items = [];
      rows.forEach((c, i) => { if (c && c.st === "ok") items.push({ id: page[i], by: String(c.on || ""), ts: c.ts || 0, dur: c.dur || 0, lv: String(c.lv || ""), p: c.p || "", likes: clipLikes(c), cn: c.cn || 0 }); });
      return json({ ok: true, items, more: off + CL_PAGE < ids.length, total: ids.length });
    }

    // ---------- v352: live Geometry Dash tracking, the mod's side (a link code instead of a sign-in) ----------
    if (a === "gdLevels") {
      if (!rate("ip" + (request.headers.get("cf-connecting-ip") || "x"), "gdlv", 60, 60000)) return json({ error: "slow" }, 429);
      const gids = await gdIds(env, new URL(request.url).origin, sa);
      return json({ ok: true, ids: gids, lv: GDINFO });
    }
    if (a === "gdSync") {
      const code = String(body.code == null ? "" : body.code).toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!/^[A-Z0-9]{20}$/.test(code)) return json({ error: "code", message: "That link code isn't valid." }, 401);
      if (!rate("ip" + (request.headers.get("cf-connecting-ip") || "x"), "gdip", 300, 60000) || !rate("gd" + code, "gdsync", 90, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const lk = await fsGet(sa, "gdlink/" + code);
      if (!lk || !lk.u) return json({ error: "code", message: "That link code isn't valid. Make a new one in Settings." }, 401);
      const u = String(lk.u), nm = String(lk.n || ""), now = Date.now();
      const ids = new Set(await gdIds(env, new URL(request.url).origin, sa));
      const l = ((await fsGet(sa, "prog/" + u)) || {}).l || {}, ents = [], lvs = [];
      for (const e of (Array.isArray(body.ev) ? body.ev : []).slice(0, 25)) {
        if (!e || typeof e !== "object") continue;
        const lv = String(e.lv == null ? "" : e.lv); if (!/^\d{1,10}$/.test(lv) || !ids.has(lv)) continue;
        let n = Math.floor(Number(e.p)); if (!Number.isFinite(n) || n < 0) n = 0; if (n > 100) n = 100;
        const full = e.c === true || n >= 100, cur = l[lv] || null;
        const p0 = cur && cur.p ? cur.p | 0 : 0, c0 = !!(cur && cur.c), p1 = !full && n > p0 ? n : p0, c1 = c0 || full;
        if (p1 === p0 && c1 === c0) continue;
        if (!cur && Object.keys(l).length >= PROG_MAX) continue;
        const rec = Object.assign({ t: now }, p1 ? { p: p1 } : {}, c1 ? { c: true } : {});
        l[lv] = rec; ents.push([["l", lv], rec]); if (p1) lvs.push([lv, p1]);
      }
      if (ents.length) { await fsSet(sa, "prog/" + u, ents); for (const [lv, p1] of lvs) { try { await fsSet(sa, "proglv/" + lv, [[["u", u], { n: nm, p: p1, t: now }]]); } catch (e) {} } }
      const nw = body.now && typeof body.now === "object" ? body.now : null, nlv = nw && /^\d{1,10}$/.test(String(nw.lv)) ? String(nw.lv) : "", np = nw ? Math.max(0, Math.min(100, Math.floor(Number(nw.p)) || 0)) : 0;
      const gdn = String(body.gd && body.gd.n || "").replace(/[^\w .-]/g, "").slice(0, 24);
      if (ents.length || (nlv && (!lk.last || now - (lk.last.t || 0) > 20000))) await fsSet(sa, "gdlink/" + code, [[["last"], { t: now, lv: nlv || String((lk.last && lk.last.lv) || ""), p: nlv ? np : ((lk.last && lk.last.p) | 0) }], [["gd"], gdn || undefined]]);
      // v354: the mod shows your progress, so send back your best % per list level, the completed count and your points
      const prog = {}; let cc = 0, ptn = 0, ptt = 0; const pm = {}; for (const x of GDINFO) pm[String(x.i)] = x.p;
      for (const id of ids) { const r = l[id]; ptt += pm[id] || 0; if (r && (r.p || r.c)) { prog[id] = r.c ? 100 : (r.p | 0); if (r.c) { cc++; ptn += pm[id] || 0; } } }
      return json({ ok: true, applied: ents.length, user: nm, prog, c: cc, t: ids.size, pt: Math.round(ptn * 100) / 100, ptt: Math.round(ptt * 100) / 100 });
    }

    // ---------- v488: how many records are waiting in the queue, like AREDL's submit page (anyone can look) ----------
    if (a === "queueCount") {
      // like AREDL, each list has its own queue: { list: "classic" | "platformer" }; without one, everything that is waiting
      const reply = () => json({ ok: true, n: body.list === "platformer" ? QC.p || 0 : body.list === "classic" ? Math.max(0, QC.n - (QC.p || 0)) : QC.n });
      if (QC.t > Date.now()) return reply();
      const M = await loadModel(env, new URL(request.url).origin).catch(() => null), plat = M ? M.LEVELS.filter((l) => isPlat(l) && Number.isFinite(+l.id)).map((l) => +l.id).slice(0, 30) : [];
      const count = async (ids) => {
        try {
          const r = await fetch("https://firestore.googleapis.com/v1/" + root(sa) + ":runAggregationQuery", { method: "POST", headers: await authz(sa), body: JSON.stringify({ structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: "pending" }], ...(ids ? { where: { fieldFilter: { field: { fieldPath: "lvl" }, op: "IN", value: toFS(ids) } } } : {}) }, aggregations: [{ alias: "n", count: {} }] } }) });
          if (r.ok) { const j = await r.json(); const v = j && j[0] && j[0].result && j[0].result.aggregateFields && j[0].result.aggregateFields.n; if (v) return Number(v.integerValue || 0); }
        } catch (e) {}
        return null;
      };
      let [n, p] = await Promise.all([count(), plat.length ? count(plat) : 0]);
      if (n === null || p === null) { try { const all = await fsList(sa, "pending", 1800); n = all.length; p = all.filter((d) => plat.includes(Number(d.lvl))).length; } catch (e) { n = QC.n || 0; p = QC.p || 0; } }
      QC = { n, p, t: Date.now() + 30 * 1000 };
      return reply();
    }
    // ---------- v455: are submissions open? and a level's updates + notes (anyone can look) ----------
    if (a === "subOpen") {
      const sw = (await fsGet(sa, "staff/switch")) || {}, open = (k) => (sw[k] === undefined ? sw.open : sw[k]) !== false, on = open(body.list === "platformer" ? "op" : "oc");
      return json({ ok: true, open: on, classic: open("oc"), platformer: open("op"), why: on ? "" : String(sw.why || "") });
    }
    if (a === "lvlInfo") {
      const lv = String(body.lv == null ? "" : body.lv);
      if (!/^-?\d{1,10}$/.test(lv)) return json({ error: "bad request" }, 400);
      const d = (await fsGet(sa, "levelinfo/" + lv)) || {};
      let staffView = false;
      if (uid) { try { const st = await staffOf(sa, uid, await isAdmin(sa, uid)); staffView = st.perms.has("submission_review") || st.perms.has("level_notes_modify"); } catch (e) {} }
      return json(Object.assign({ ok: true, staff: staffView }, lvlInfoPub(d, staffView)));
    }
    if (!uid) return json({ error: "auth", message: "Please sign in again." }, 401);

    // ---------- health check ----------
    if (a === "diag") {
      const steps = [], step = async (n, f) => { try { const d = await f(); steps.push({ n, ok: true, d: d || "" }); return true; } catch (e) { steps.push({ n, ok: false, d: String((e && e.message) || e).slice(0, 120) }); return false; } };
      steps.push({ n: "Signed in", ok: true, d: "account ..." + uid.slice(-4) });
      await step("Profile found", async () => { const n = await userName(sa, uid); if (!n) throw new Error("no profile for this account"); return n; });
      await step("Database read", async () => { await fsGet(sa, "chatcfg/main"); return "ok"; });
      await step("Username login", async () => { const u = await authUser(sa, uid); if (!u) throw new Error("account not found"); return "ok"; });
      await step("Database write", async () => { await fsSet(sa, "chatdiag/" + uid, [[["ts"], Date.now()]]); return "ok"; });
      return json({ ok: true, steps, allOk: steps.every((s) => s.ok), v: "v242" });
    }

    if (a === "vote") {
      const lvl = String(body.lvl == null ? "" : body.lvl), v = Number(body.v);
      if (!/^-?\d{1,10}$/.test(lvl) || ![1, -1, 0].includes(v)) return json({ error: "bad request" }, 400);
      if (!rate(uid, "vote", 30, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      if (!(await userName(sa, uid))) return json({ error: "profile", message: "Finish creating your account first." }, 403);
      await fsSet(sa, "votes/" + lvl, [[["v", uid], v === 0 ? undefined : v]]);
      if (VC.v) { const m = VC.v[lvl] = VC.v[lvl] || {}; if (v === 0) delete m[uid]; else m[uid] = v; }
      return json({ ok: true });
    }

    const name = await userName(sa, uid);
    if (!name) return json({ error: "profile", message: "Finish creating your account first." }, 403);
    const cfg = await settings(sa);
    const admin = !viaKey && (await isAdmin(sa, uid));
    // v429: the owner always has an admins/<uid> entry, so the site's database rules (which look for it) agree with this server
    if (admin && !OWNSYNC.has(uid) && (await isOwnerUid(sa, uid))) {
      OWNSYNC.add(uid);
      try { if (!(await fsGet(sa, "admins/" + uid))) await fsSet(sa, "admins/" + uid, [[["n"], name], [["t"], Date.now()], [["owner"], true]]); } catch (e) { OWNSYNC.delete(uid); }
    }
    // ---------- the admin panel (functions/_lib/staff.js) ----------
    if (/^ad[A-Z]/.test(String(a || "")) && Object.prototype.hasOwnProperty.call(STAFF_ACT, a)) {
      const st = await staffOf(sa, uid, admin); if (!admin && !st.perms.size) return json({ error: "forbidden", message: "You don't have permission to do that." }, 403);
      const c = { sa, env, origin: new URL(request.url).origin, uid, name, admin, st, body, defer, need: (p) => needPerm(st, p) }; c.bot = { token: env.DISCORD_BOT_TOKEN, env, origin: c.origin };
      return json(Object.assign({ ok: true }, await STAFF_ACT[a](c)));
    }
    if (a === "adminCheck") return json({ ok: true, admin, owner: await isOwnerUid(sa, uid), perms: admin ? [] : [...(await staffOf(sa, uid, false)).perms] });
    // v503: player flags from the admin panel are saved here (server side), so they stick no matter what the browser's database rules allow
    if (a === "flagsSet") {
      if (!admin) return json({ error: "forbidden", message: "Only admins can change flags." }, 403);
      if (!rate(uid, "flagsset", 30, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const src = body.players && typeof body.players === "object" && !Array.isArray(body.players) ? body.players : null;
      if (!src) return json({ error: "bad request" }, 400);
      const out = {}, keys = Object.keys(src);
      if (keys.length > 5000) return json({ error: "bad request" }, 400);
      for (const k0 of keys) {
        const k = String(k0).trim().toLowerCase(), v = src[k0];
        if (!k || k.length > 40 || !v || typeof v !== "object") continue;
        const o = {};
        if (v.cc && /^[a-z]{2}(-[a-z]{2,4})?$/.test(String(v.cc))) o.cc = String(v.cc);
        if (v.state && /^[A-Z]{2}$/.test(String(v.state))) o.state = String(v.state);
        if (v.flag && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(String(v.flag)) && String(v.flag).length < 200000) o.flag = String(v.flag);
        if (typeof v.t === "number" && v.t > 0 && v.t < 1e14) o.t = Math.floor(v.t); // v514: when an admin set it, so it wins over older profile settings
        if (Object.keys(o).length) out[k] = o;
      }
      if (JSON.stringify(out).length > 900000) return json({ error: "big", message: "That change is too big to save." }, 400);
      await fsSet(sa, "approved/cfg_players", [[["cfg"], "players"], [["players"], out], [["ts"], Date.now()], [["by"], name]]);
      return json({ ok: true, players: out });
    }

    // ---------- v455: Staff Portal (roles + permissions, review queue, submissions switch, stats, shifts, level info) ----------
    if (/^(staffMe|sq[A-Z]\w*|subSet|statsGet|rolesGet|role[A-Z]\w*|shifts?[A-Z]\w*|recur[A-Z]\w*|lvlUpd|lvlNote)$/.test(String(a || ""))) {
      const st = await staffOf(sa, uid, admin);
      const lim = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
      if (a === "staffMe") return json({ ok: true, admin, owner: st.owner, rank: st.rank, perms: [...st.perms], roles: st.roles, all: STAFF_PERMS });

      // --- review queue: claims, statuses, private notes ---
      const qMine = (q) => q && q.by === uid;
      const canTouch = (q) => !q || !q.by || qMine(q) || st.perms.has("submission_edit_non_self_claimed");
      const qHist = (q, x, d) => ((q && q.h) || []).concat([Object.assign({ t: Date.now(), bn: name, x }, d ? { d } : {})]).slice(-20);
      if (a === "sqList") {
        needPerm(st, "submission_review");
        const qd = (await fsGet(sa, "staff/queue")) || {}, sw = (await fsGet(sa, "staff/switch")) || {};
        const out = { ok: true, q: qd.q || {}, sw: { open: sw.open !== false, why: sw.why || "", bn: sw.bn || "", at: sw.at || 0, log: Object.keys(sw.log || {}).sort().reverse().slice(0, 15).map((k) => sw.log[k]) }, me: uid };
        if (body.pend) out.pend = (await fsList(sa, "pending", 300)).map((p) => Object.assign({}, p, { id: p._id })).sort((x, y) => (x.ts || 0) - (y.ts || 0));
        return json(out);
      }
      if (a === "sqClaim" || a === "sqStatus" || a === "sqNote") {
        needPerm(st, "submission_review");
        if (!okPid(body.id)) return json({ error: "bad request" }, 400);
        if (!(await fsGet(sa, "pending/" + body.id))) { try { await fsSet(sa, "staff/queue", [[["q", body.id], undefined]]); } catch (e) {} return json({ error: "gone", message: "That submission was already handled." }, 404); }
        const qd = (await fsGet(sa, "staff/queue")) || {}, q = (qd.q || {})[body.id] || null;
        if (a === "sqNote") {
          if (!canTouch(q)) return json({ error: "claimed", message: "Someone else has claimed this submission." }, 409);
          const pn = lim(body.text, 1000);
          await fsSet(sa, "staff/queue", [[["q", body.id, "pn"], pn], [["q", body.id, "pnb"], name], [["q", body.id, "h"], qHist(q, pn ? "edited the staff notes" : "cleared the staff notes")]]);
          return json({ ok: true });
        }
        if (a === "sqClaim") {
          if (body.off) {
            if (!q || !q.by) return json({ ok: true });
            if (!canTouch(q)) return json({ error: "claimed", message: "Someone else has claimed this submission." }, 409);
            await fsSet(sa, "staff/queue", [[["q", body.id, "s"], "pending"], [["q", body.id, "by"], ""], [["q", body.id, "bn"], ""], [["q", body.id, "at"], Date.now()], [["q", body.id, "h"], qHist(q, "unclaimed it")]]);
            return json({ ok: true });
          }
          if (q && q.by && !qMine(q) && !st.perms.has("submission_edit_non_self_claimed")) return json({ error: "claimed", message: (q.bn || "Someone") + " already claimed this submission." }, 409);
          await fsSet(sa, "staff/queue", [[["q", body.id, "s"], "claimed"], [["q", body.id, "by"], uid], [["q", body.id, "bn"], name], [["q", body.id, "at"], Date.now()], [["q", body.id, "h"], qHist(q, "claimed it")]]);
          return json({ ok: true });
        }
        const s = ["pending", "claimed", "consider", "review"].includes(body.s) ? body.s : "";
        if (!s) return json({ error: "bad request" }, 400);
        if (!canTouch(q)) return json({ error: "claimed", message: "Someone else has claimed this submission." }, 409);
        const label = { pending: "moved it back to Pending", claimed: "set it to Claimed", consider: "put it Under Consideration", review: "put it Under Review" }[s];
        if (s === "consider" && !(q && q.s === "consider")) { try { const pd = await fsGet(sa, "pending/" + body.id); if (pd && pd.uid) await defer(bellAdd(sa, pd.uid, { k: "uc", lvl: pd.lvl })); } catch (e) {} }
        const ents = [[["q", body.id, "s"], s], [["q", body.id, "at"], Date.now()], [["q", body.id, "h"], qHist(q, label)]];
        if (s === "pending") ents.push([["q", body.id, "by"], ""], [["q", body.id, "bn"], ""]);
        else if (!q || !q.by) ents.push([["q", body.id, "by"], uid], [["q", body.id, "bn"], name]);
        await fsSet(sa, "staff/queue", ents);
        return json({ ok: true });
      }
      // AREDL's pencil ("Edit full submission data"): a reviewer fixes the details a player sent, and can lock the submission
      if (a === "sqEdit") {
        needPerm(st, "submission_review");
        if (!okPid(body.id)) return json({ error: "bad request" }, 400);
        const pd = await fsGet(sa, "pending/" + body.id);
        if (!pd) return json({ error: "gone", message: "That submission was already handled." }, 404);
        const qd = (await fsGet(sa, "staff/queue")) || {}, q = (qd.q || {})[body.id] || null;
        if (!canTouch(q)) return json({ error: "claimed", message: "Someone else has claimed this submission." }, 409);
        const video = okVideo(body.video); if (!video) return json({ error: "bad request", message: "Enter a valid completion link." }, 400);
        const rawIn = String(body.raw || "").trim(); if (rawIn && !okVideo(rawIn)) return json({ error: "bad request", message: "Enter a valid raw footage link." }, 400);
        const dev = body.dev === "Mobile" ? "Mobile" : "PC", mod = oneLine(body.mod, 40), cid = String(body.cid || "").replace(/\D/g, "").slice(0, 12), lk = !!body.lk;
        if (!mod) return json({ error: "bad request", message: "Select a mod menu." }, 400);
        const was = { video: String(pd.video || ""), raw: String(pd.raw || ""), dev: String(pd.dev || ""), mod: String(pd.mod || ""), cid: String(pd.cid || ""), lk: !!pd.lk, ct: okTime(pd.ct) };
        const now = { video: video.slice(0, 300), raw: rawIn.slice(0, 300), dev, mod, cid, lk, ct: body.ct === undefined ? was.ct : okTime(body.ct) };
        if (Object.keys(now).every((k) => now[k] === was[k])) return json({ ok: true, same: true, d: now });
        await fsSet(sa, "pending/" + body.id, Object.keys(now).filter((k) => k !== "ct" || now.ct || was.ct).map((k) => [[k], now[k]]));
        const ents = [[["q", body.id, "h"], qHist(q, was.lk !== lk ? (lk ? "locked the submission" : "unlocked the submission") : "edited the submission", now)]];
        if (!(q && q.o)) ents.push([["q", body.id, "o"], was]);
        if (!q || !q.s) ents.push([["q", body.id, "s"], "pending"], [["q", body.id, "by"], ""], [["q", body.id, "bn"], ""]);
        await fsSet(sa, "staff/queue", ents);
        return json({ ok: true, d: now });
      }
      // the Discord icon next to the player's name
      if (a === "sqDiscord") {
        needPerm(st, "submission_review");
        const u = okUid(body.uid) ? String(body.uid) : ""; if (!u) return json({ error: "bad request" }, 400);
        return json({ ok: true, id: await discordIdOf(sa, u) });
      }
      // owner: is the bot ready to DM players? Sends nothing
      if (a === "sqDmCheck") {
        if (!st.owner) return json({ error: "forbidden" }, 403);
        return json(Object.assign({ ok: true }, await dmStatus(env.DISCORD_BOT_TOKEN, await discordIdOf(sa, uid))));
      }
      // owner: send yourself a test of the record DM (only ever to your own Discord; changes no record)
      if (a === "sqDmTest") {
        if (!st.owner) return json({ error: "forbidden" }, 403);
        if (!rate(uid, "dmtest", 3, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
        const did = await discordIdOf(sa, uid); if (!env.DISCORD_BOT_TOKEN || !did) return json({ error: "not ready", message: "The bot or your Discord link is missing." }, 400);
        const m = recordMessage({ s: body.s === "declined" ? "declined" : "accepted", ln: "Test level", r: body.s === "declined" ? "[Video unavailable] The video is private, deleted or the link does not work." : "", ts: Date.now() });
        m.embeds[0].footer.text = "The Timmylist \u2022 Test message, no record was changed";
        return json({ ok: true, dm: await sendDm(env.DISCORD_BOT_TOKEN, did, m) });
      }
      // owner: turn the bot's slash commands on (register them, and point Discord at /api/discord); without go it only looks
      if (a === "sqBotSetup") {
        if (!st.owner) return json({ error: "forbidden" }, 403);
        const T = env.DISCORD_BOT_TOKEN; if (!T) return json({ error: "no-bot", message: "The bot's token isn't set." }, 400);
        const app = await dcCall(T, "/applications/@me"); if (!app.ok) return json({ error: "discord", message: "Discord didn't accept the bot's token.", status: app.status }, 502);
        const url2 = "https://www.timmylist.org/api/discord", out = { ok: true, app: app.j.id, endpoint: app.j.interactions_endpoint_url || "" };
        if (body.go) {
          const e = out.endpoint === url2 ? { ok: true } : await dcCall(T, "/applications/@me", "PATCH", { interactions_endpoint_url: url2 });
          if (!e.ok) return json({ error: "endpoint", status: e.status, message: JSON.stringify(e.j).slice(0, 400) }, 502);
          const c = await dcCall(T, "/applications/" + app.j.id + "/commands", "PUT", BOT_COMMANDS);
          if (!c.ok) return json({ error: "commands", status: c.status, message: JSON.stringify(c.j).slice(0, 600) }, 502);
          out.endpoint = url2;
        }
        const now = await dcCall(T, "/applications/" + app.j.id + "/commands"), g = await dcCall(T, "/users/@me/guilds");
        out.commands = now.ok ? now.j.map((c) => "/" + c.name) : []; out.servers = g.ok ? g.j.map((x) => x.name) : []; out.settings = (await fsGet(sa, "staff/bot")) || {}; delete out.settings.p;
        return json(out);
      }
      // owner: put the Discord bot's name, picture (the round T icon) and banner back to the Timmylist's
      if (a === "sqBotProfile") {
        if (!st.owner) return json({ error: "forbidden" }, 403);
        if (!env.DISCORD_BOT_TOKEN) return json({ error: "no-bot", message: "The bot's token isn't set." }, 400);
        const png = async (path) => { const r = await env.ASSETS.fetch(new URL(path, request.url)); if (!r.ok || !/image\/png/.test(r.headers.get("content-type") || "")) throw fail(500, "no image"); return r.arrayBuffer(); };
        const w = Array.isArray(body.set) ? body.set : [], p = {};
        if (w.includes("name")) p.username = "TML Manager";
        if (w.includes("avatar")) p.avatar = await png("/icon-512.png");
        if (w.includes("banner")) p.banner = await png("/og-assets/bot-banner.png");
        if (!Object.keys(p).length) return json({ error: "bad request" }, 400);
        return json(await setBotProfile(env.DISCORD_BOT_TOKEN, p));
      }
      // AREDL's pencil and ruler ("Open tools"): the Exif Checker
      if (a === "sqProbe") {
        needPerm(st, "submission_review");
        if (!rate(uid, "probe", 12, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
        try { return json(Object.assign({ ok: true }, await mediaProbe(String(body.url || "").slice(0, 600)))); }
        catch (e) { return json({ error: "probe", message: e && e.probe ? e.message : "Couldn't read that file.", detail: String((e && e.message) || e).slice(0, 200) }, 400); }
      }
      if (a === "sqNext") {
        needPerm(st, "submission_review");
        const qd = (await fsGet(sa, "staff/queue")) || {}, qq = qd.q || {};
        const pend = (await fsList(sa, "pending", 300)).sort((x, y) => (x.ts || 0) - (y.ts || 0));
        const mineOpen = pend.find((p) => qq[p._id] && qq[p._id].by === uid);
        if (mineOpen) return json({ ok: true, id: mineOpen._id, already: true });
        const sup = await supporters(sa), free = pend.filter((p) => !qq[p._id] || !qq[p._id].by), next = free.find((p) => inPrio(sup, p)) || free[0]; // the priority queue first
        if (!next) return json({ ok: true, id: "" });
        await fsSet(sa, "staff/queue", [[["q", next._id, "s"], "claimed"], [["q", next._id, "by"], uid], [["q", next._id, "bn"], name], [["q", next._id, "at"], Date.now()], [["q", next._id, "h"], qHist(qq[next._id], "claimed it")]]);
        return json({ ok: true, id: next._id });
      }
      if (a === "sqDecide") { // reviewers who aren't admins accept / deny through here (admins use the page's own buttons)
        needPerm(st, "submission_review");
        if (!okPid(body.id)) return json({ error: "bad request" }, 400);
        const pend = await fsGet(sa, "pending/" + body.id);
        if (!pend) return json({ error: "gone", message: "That submission was already handled." }, 404);
        const qd = (await fsGet(sa, "staff/queue")) || {}, q = (qd.q || {})[body.id] || null;
        if (!canTouch(q)) return json({ error: "claimed", message: "Someone else has claimed this submission." }, 409);
        const dec = body.decision === "accepted" ? "accepted" : "declined";
        if (dec === "accepted") await fsSet(sa, "approved/" + "s" + sid(), [[["lvl"], Number(pend.lvl)], [["user"], oneLine(pend.user, 30)], [["video"], okVideo(pend.video)], [["ts"], Date.now()], [["by"], name]].concat(pend.dev === "Mobile" ? [[["dev"], "Mobile"]] : [], okTime(pend.ct) ? [[["ct"], okTime(pend.ct)]] : []));
        const r = await recDecideCore(sa, Object.assign({}, body, { decision: dec, lvl: pend.lvl, user: pend.user, video: pend.video }), uid, name, defer, { token: env.DISCORD_BOT_TOKEN, env, origin: new URL(request.url).origin });
        await fsDelete(sa, "pending/" + body.id);
        return json(Object.assign({}, r, { decision: dec }));
      }

      // --- submissions open / closed ---
      if (a === "subSet") {
        needPerm(st, "submission_status_manage");
        const open = !!body.open, why = open ? "" : lim(body.why, 200), t = Date.now();
        await fsSet(sa, "staff/switch", [[["open"], open], [["oc"], open], [["op"], open], [["why"], why], [["by"], uid], [["bn"], name], [["at"], t], [["log", String(t)], { o: open, bn: name, w: why, t }]]);
        return json({ ok: true, open, why });
      }

      // --- reviewer statistics ---
      if (a === "statsGet") {
        needPerm(st, "submission_see_statistics");
        const all = st.perms.has("submission_see_other_reviewer_statistics");
        const d = ((await fsGet(sa, "staff/decisions")) || {}).d || {}, now = Date.now(), DAY = 86400000, by = {}, days = {};
        for (const k in d) {
          const x = d[k]; if (!x || !x.t) continue;
          const r = by[x.u] = by[x.u] || { uid: x.u, name: x.n || "", total: 0, acc: 0, dec: 0, d30: 0, last: 0 };
          r.total++; if (x.s === "accepted") r.acc++; else r.dec++; if (now - x.t < 30 * DAY) r.d30++; if (x.t > r.last) { r.last = x.t; if (x.n) r.name = x.n; }
          if (now - x.t < 30 * DAY && (all || x.u === uid)) { const day = new Date(x.t).toISOString().slice(0, 10); const dd = days[day] = days[day] || { acc: 0, dec: 0 }; if (x.s === "accepted") dd.acc++; else dd.dec++; }
        }
        let rows = Object.values(by).sort((p, q) => q.total - p.total || q.d30 - p.d30);
        rows.forEach((r, i) => { r.pos = i + 1; });
        if (!all) rows = rows.filter((r) => r.uid === uid);
        const pend = (await fsList(sa, "pending", 300)).length;
        return json({ ok: true, all, rows, days, pend, total: Object.keys(d).length });
      }

      // --- roles and permissions ---
      if (a === "rolesGet") {
        if (!st.perms.has("role_assign") && !st.perms.has("role_modify")) needPerm(st, "role_modify");
        const rd = await rolesDoc(sa, true), adms = await fsList(sa, "admins", 100), own = await ownerUid(sa);
        const roles = Object.keys(rd.r).map((id) => Object.assign({ id, members: Object.keys(rd.m).filter((u) => rd.m[u][id]).map((u) => ({ uid: u, name: rd.nm[u] || "" })) }, rd.r[id])).sort((p, q) => (q.k || 0) - (p.k || 0) || String(p.n).localeCompare(String(q.n)));
        const admins = await Promise.all(adms.map(async (x) => ({ uid: x._id, name: (await userName(sa, x._id)) || String(x.n || ""), owner: x._id === own })));
        return json({ ok: true, roles, admins, all: STAFF_PERMS, rank: st.rank, perms: [...st.perms] });
      }
      if (a === "roleSave") {
        needPerm(st, "role_modify");
        const rd = await rolesDoc(sa, true), id = body.id && rd.r[body.id] ? String(body.id) : "", cur = id ? rd.r[id] : null;
        if (cur && (Number(cur.k) || 1) >= st.rank) return json({ error: "rank", message: "You can only edit roles ranked below your own." }, 403);
        const n = lim(body.n, 30), c = /^#[0-9a-f]{6}$/i.test(String(body.c || "")) ? String(body.c) : "#3478f6", k = Math.max(1, Math.min(99, Math.floor(Number(body.k) || 1)));
        if (!n) return json({ error: "bad request", message: "Give the role a name." }, 400);
        if (k >= st.rank) return json({ error: "rank", message: "The rank has to be below your own (" + Math.min(st.rank - 1, 99) + " or lower)." }, 403);
        const p = (Array.isArray(body.p) ? body.p : []).filter((x) => STAFF_PERM_IDS.includes(x) && (st.admin || st.perms.has(x)));
        const rid = id || "r" + sid();
        await fsSet(sa, "staff/roles", [[["r", rid], { n, c, k, hide: !!body.hide, p }]]);
        ROLES.t = 0;
        return json({ ok: true, id: rid });
      }
      if (a === "roleDel") {
        needPerm(st, "role_modify");
        const rd = await rolesDoc(sa, true), r = rd.r[body.id];
        if (!r) return json({ error: "gone", message: "That role is already gone." }, 404);
        if ((Number(r.k) || 1) >= st.rank) return json({ error: "rank", message: "You can only delete roles ranked below your own." }, 403);
        const ents = [[["r", String(body.id)], undefined]];
        for (const u in rd.m) if (rd.m[u][body.id]) ents.push([["m", u, String(body.id)], undefined]);
        await fsSet(sa, "staff/roles", ents);
        ROLES.t = 0;
        return json({ ok: true });
      }
      if (a === "roleMember") {
        needPerm(st, "role_assign");
        const rd = await rolesDoc(sa, true), r = rd.r[body.id];
        if (!r) return json({ error: "gone", message: "That role is gone." }, 404);
        if ((Number(r.k) || 1) >= st.rank) return json({ error: "rank", message: "You can only give out roles ranked below your own." }, 403);
        const target = okUid(body.uid) ? String(body.uid) : await uidOf(sa, body.name);
        if (!target) return json({ error: "nouser", message: "No player with that name has an account." }, 404);
        const tname = (await userName(sa, target)) || lim(body.name, 30);
        await fsSet(sa, "staff/roles", [[["m", target, String(body.id)], body.on === false ? undefined : 1], [["nm", target], tname]]);
        ROLES.t = 0;
        return json({ ok: true });
      }

      // --- shifts ---
      if (a === "shiftsGet") {
        if (!st.perms.has("shift_manage") && !st.perms.has("shift_create_own")) needPerm(st, "submission_review");
        const sd = (await fsGet(sa, "staff/shifts")) || {}, now = Date.now();
        const shifts = Object.keys(sd.s || {}).map((id) => Object.assign({ id }, sd.s[id])).filter((x) => x.b > now - 14 * 86400000).sort((x, y) => x.a - y.a);
        const recur = Object.keys(sd.w || {}).map((id) => Object.assign({ id }, sd.w[id])).sort((x, y) => x.d - y.d || x.h - y.h || x.m - y.m);
        return json({ ok: true, shifts, recur, me: uid, now });
      }
      if (a === "shiftStart") { // "I'm reviewing now"
        needPerm(st, "submission_review");
        const hrs = Math.max(0.5, Math.min(8, Number(body.hours) || 1)), t = Date.now();
        await fsSet(sa, "staff/shifts", [[["s", "s" + sid()], { u: uid, n: name, a: t, b: t + hrs * 3600000 }]]);
        return json({ ok: true });
      }
      if (a === "shiftEnd") { // finish your own running shift early
        const sd = (await fsGet(sa, "staff/shifts")) || {}, s = (sd.s || {})[body.id];
        if (!s) return json({ error: "gone", message: "That shift is gone." }, 404);
        if (s.u !== uid) needPerm(st, "shift_manage");
        await fsSet(sa, "staff/shifts", [[["s", String(body.id), "b"], Math.max(s.a, Date.now())]]);
        return json({ ok: true });
      }
      if (a === "shiftSave" || a === "shiftDel") {
        needPerm(st, "shift_manage");
        if (a === "shiftDel") { await fsSet(sa, "staff/shifts", [[["s", String(body.id)], undefined]]); return json({ ok: true }); }
        const target = okUid(body.uid) ? String(body.uid) : await uidOf(sa, body.name);
        if (!target) return json({ error: "nouser", message: "No player with that name has an account." }, 404);
        const s0 = Number(body.at), hrs = Math.max(0.5, Math.min(12, Number(body.hours) || 1));
        if (!Number.isFinite(s0) || s0 < Date.now() - 30 * 86400000) return json({ error: "bad request", message: "Pick when the shift starts." }, 400);
        const id = /^s[a-z0-9]{6,20}$/.test(String(body.id || "")) ? String(body.id) : "s" + sid();
        await fsSet(sa, "staff/shifts", [[["s", id], { u: target, n: (await userName(sa, target)) || lim(body.name, 30), a: s0, b: s0 + hrs * 3600000 }]]);
        return json({ ok: true, id });
      }
      if (a === "recurSave" || a === "recurDel") {
        const sd = (await fsGet(sa, "staff/shifts")) || {};
        if (a === "recurDel") {
          const w = (sd.w || {})[body.id];
          if (!w) return json({ ok: true });
          if (w.u !== uid || !st.perms.has("shift_create_own")) needPerm(st, "shift_manage");
          await fsSet(sa, "staff/shifts", [[["w", String(body.id)], undefined]]);
          return json({ ok: true });
        }
        let target = uid;
        if (body.name && String(body.name).toLowerCase() !== String(name).toLowerCase()) { needPerm(st, "shift_manage"); target = await uidOf(sa, body.name); if (!target) return json({ error: "nouser", message: "No player with that name has an account." }, 404); }
        else if (!st.perms.has("shift_create_own")) needPerm(st, "shift_manage");
        const d = Math.floor(Number(body.d)), h = Math.floor(Number(body.h)), m = Math.floor(Number(body.m) || 0), len = Math.max(0.5, Math.min(12, Number(body.len) || 1));
        if (!(d >= 0 && d <= 6 && h >= 0 && h <= 23 && m >= 0 && m <= 59)) return json({ error: "bad request" }, 400);
        const id = "w" + sid();
        await fsSet(sa, "staff/shifts", [[["w", id], { u: target, n: (await userName(sa, target)) || name, d, h, m, len }]]);
        return json({ ok: true, id });
      }

      // --- level updates (buff / nerf / balance / bug fix / other) and notes (public / reviewer / other) ---
      if (a === "lvlUpd" || a === "lvlNote") {
        needPerm(st, a === "lvlUpd" ? "level_updates_modify" : "level_notes_modify");
        const lv = String(body.lv == null ? "" : body.lv);
        if (!/^-?\d{1,10}$/.test(lv)) return json({ error: "bad request" }, 400);
        const key = a === "lvlUpd" ? "u" : "n", id = /^[a-z0-9]{6,24}$/.test(String(body.id || "")) ? String(body.id) : "";
        if (body.del) { if (id) await fsSet(sa, "levelinfo/" + lv, [[[key, id], undefined]]); return json({ ok: true }); }
        const x = lim(body.x, 600);
        if (!x) return json({ error: "bad request", message: "Write something first." }, 400);
        let v;
        if (a === "lvlUpd") {
          const t = UPD_TYPES.includes(body.t) ? body.t : "other", dd = /^\d{4}-\d{2}-\d{2}$/.test(String(body.d || "")) ? String(body.d) : new Date().toISOString().slice(0, 10);
          v = { t, d: dd, x, bn: name, at: Date.now() };
        } else v = { k: NOTE_KINDS.includes(body.k) ? body.k : "public", x, bn: name, at: Date.now() };
        const nid = id || sid();
        await fsSet(sa, "levelinfo/" + lv, [[[key, nid], v]]);
        return json({ ok: true, id: nid });
      }
      return json({ error: "bad request" }, 400);
    }

    // ---------- chat ----------
    if (a === "inbox") {
      const idx = (await fsGet(sa, "chatidx/" + uid)) || {}, main = body.lite ? null : await fsGet(sa, "chatmeta/main");
      const dms = Object.keys(idx.c || {}).map((p) => Object.assign({ peer: p }, idx.c[p])).sort((x, y) => (y.ts || 0) - (x.ts || 0)).slice(0, 60);
      const groups = Object.keys(idx.g || {}).map((gid) => Object.assign({ id: gid }, idx.g[gid])).sort((x, y) => (y.ts || 0) - (x.ts || 0)).slice(0, GRP_MAXG);
      const mu = await muteState(sa, uid), call = idx.call && idx.call.ts > Date.now() - CALLTTL ? idx.call : null;
      const ctl = idx.ctl && idx.ctl.exp > Date.now() ? { id: idx.ctl.id, by: idx.ctl.byName || "An admin", ok: !!idx.ctl.ok, seq: idx.ctl.seq || 0, q: (idx.ctl.q || []).slice(-8) } : null;
      const p = body.pr; let wrote = false;
      if (p && typeof p === "object" && rate(uid, "pres", 1, ctl ? 2500 : 12000)) {
        wrote = true;
        await fsSet(sa, "presence/" + uid, [[["name"], name], [["r"], routeOk(p.r) ? p.r : "other"], [["sc"], clampInt(p.sc, 0, 100)], [["vw"], clampInt(p.vw, 200, 6000)], [["th"], p.th === "light" ? "light" : "dark"], [["ts"], Date.now()]]);
        presPatch(uid, { name, r: routeOk(p.r) ? p.r : "other", ts: Date.now() });
      }
      if (ctl && body.ca === ctl.id && !(idx.ctl && idx.ctl.ok) && rate(uid, "ctlack", 2, 60000)) {
        await fsSet(sa, "chatidx/" + uid, [[["ctl", "ok"], true]]); await fsSet(sa, "presence/" + uid, [[["ctl", "ok"], true]]);
      }
      let clan = null;
      if (!body.lite) {
        const cl = await clanOfName(sa, name);
        if (cl) { const cm = (await fsGet(sa, "chatmeta/clan_" + cl.id)) || {}; clan = { id: cl.id, tag: cl.tag, name: cl.name, lead: isLeader(cl, name), ts: cm.ts || 0, last: cm.last || "", from: cm.from || "", fromName: cm.name || "" }; }
      }
      return json({ ok: true, pr: wrote, fri: frRows(frOf(idx).i, 20), frn: Object.keys(frOf(idx).f).length, me: { uid, name, admin, owner: await isOwnerUid(sa, uid), mod: !!(cfg.mods && cfg.mods[uid]) }, lock: !!cfg.lock, chat: cfg.chat, images: cfg.images, slow: cfg.slow, muted: mu ? mu.until : 0, dms, groups, call, ctl, blocked: Object.keys(idx.b || {}).filter((k) => idx.b[k]), clan: body.lite ? undefined : clan, main: body.lite ? undefined : main ? { ts: main.ts || 0, last: main.last || "", name: main.name || "", from: main.from || "" } : null });
    }
    if (a === "msgs") {
      if (!cfg.chat && !admin) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      const r = await roomFor(sa, uid, name, admin, body), since = body.since == null || body.since === "" ? "" : String(body.since), before = body.before == null || body.before === "" ? "" : String(body.before);
      if ((since && !okId(since)) || (before && !okId(before))) return json({ error: "bad request" }, 400);
      let opt = {};
      if (r.dm || r.group || r.clan) { opt = await optGet(sa, r.key); if (opt.sc && (await deliverDue(sa, r, opt, defer))) opt = await optGet(sa, r.key, true); }
      let rows = await fsMsgs(sa, r.key, since, since ? 100 : 60, before);
      const nowX = Date.now(), gone = rows.filter((m) => m.exp && m.exp <= nowX);
      if (gone.length) { rows = rows.filter((m) => !(m.exp && m.exp <= nowX)); await defer(Promise.all(gone.slice(0, 12).map(async (m) => { try { await fsDelete(sa, "chat/" + r.key + "/m/" + m.id); if (m.img || m.aud) await fsDelete(sa, "chatimg/" + m.id); } catch (e) {} }))); }
      const out = { ok: true, msgs: rows.map((m) => pubMsg(m)), more: !since && rows.length >= 60 };
      if (!since && !before && (r.clan || r.key === "main")) { const w0 = wpPub(await fsGet(sa, "watch/" + r.key), nowX); out.wp = w0 ? { v: w0.v, by: w0.by, rev: w0.rev } : null; }
      if (!since && !before && (r.dm || r.group)) { out.dis = opt.dis | 0; out.sc = schMine(opt, uid); out.wp = wpPub(await fsGet(sa, "watch/" + r.key), nowX); if (out.wp) out.wp = { v: out.wp.v, by: out.wp.by, rev: out.wp.rev }; }
      if (!since && !before && metaPath(r.key)) { const meta = await fsGet(sa, metaPath(r.key)); out.pin = meta && meta.pin && okId(meta.pin.id) ? { id: meta.pin.id, name: String(meta.pin.name || ""), text: String(meta.pin.text || ""), by: String(meta.pin.by || "") } : null; }
      if (r.group && !before) {
        if (!since) out.grp = grpPub(r.group);
        const gw = [];
        if (body.seen && okId(body.seen) && r.group.mem[uid] && rate(uid, "sn", 1, 900)) gw.push([["s", uid], String(body.seen)]);
        if (body.typ && rate(uid, "ty", 1, 1800)) gw.push([["t", uid], Date.now()]);
        if (gw.length) await fsSet(sa, "chatst/" + r.key, gw);
        const sd = (await fsGet(sa, "chatst/" + r.key)) || {}, tt = sd.t || {}, ss = sd.s || {};
        out.st = {
          typs: Object.keys(tt).filter((u) => u !== uid && tt[u] > Date.now() - 6000 && r.group.mem[u]).map((u) => r.group.mem[u].n || "").filter(Boolean).slice(0, 3),
          sn: Object.keys(ss).filter((u) => u !== uid && r.group.mem[u] && r.group.mem[u].n && okId(ss[u])).slice(0, 60).map((u) => [r.group.mem[u].n, String(ss[u])]),
        };
      }
      if (r.dm && !before) {
        const w = [];
        if (body.seen && okId(body.seen) && rate(uid, "sn", 1, 900)) w.push([["s", uid], String(body.seen)]);
        if (body.typ && rate(uid, "ty", 1, 1800)) w.push([["t", uid], Date.now()]);
        if (w.length) await fsSet(sa, "chatst/" + r.key, w);
        const sd = (await fsGet(sa, "chatst/" + r.key)) || {}, pt = sd.t && sd.t[r.peer], ps = sd.s && sd.s[r.peer];
        out.st = { typ: !!(pt && pt > Date.now() - 6000), seen: ps && okId(ps) ? ps : "" };
      }
      return json(out);
    }
    if (a === "send") {
      if (!cfg.chat) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      const mu = await muteState(sa, uid);
      if (mu) return json({ error: "muted", message: "You're muted until " + new Date(mu.until).toUTCString().replace(" GMT", " UTC") + "." }, 403);
      const text = modText(cleanText(body.text)), img = body.img ? cleanImg(body.img) : null, gif = body.gif ? cleanGif(body.gif) : null;
      const aud = body.aud ? cleanAud(body.aud) : null, adur = Math.round(Math.min(Math.max(Number(body.adur) || 0, 0), 120));
      if (body.aud && !aud) return json({ error: "audio", message: "That voice message can't be used. Try recording it again." }, 400);
      if (aud && (img || gif)) return json({ error: "audio", message: "Send a voice message on its own." }, 400);
      if (body.img && !img) return json({ error: "image", message: "That image can't be used. Try a different one." }, 400);
      if (body.gif && !gif) return json({ error: "gif", message: "That GIF can't be used. Try a different one." }, 400);
      if (img && gif) return json({ error: "image", message: "Send a picture or a GIF, not both in one message." }, 400);
      if ((img || gif) && !cfg.images) return json({ error: "noimg", message: "Images are turned off right now." }, 403);
      if (!text && !img && !gif && !aud) return json({ error: "empty", message: "Type a message first." }, 400);
      if (!rate(uid, "msg", 6, 10000) || (img && !rate(uid, "img", 1, 8000)) || (gif && !rate(uid, "gif", 1, 2500)) || (aud && !rate(uid, "aud", 1, 5000))) return json({ error: "slow", message: "Slow down a little." }, 429);
      // auto-moderation: link floods and the same message twice in a row
      if (text && !admin) {
        if ((text.match(/https?:\/\//gi) || []).length > 3) return json({ error: "spam", message: "That is a lot of links for one message. Send fewer at once." }, 400);
        const lt = LASTTXT.get(uid), low = text.toLowerCase();
        if (lt && lt.t === low && Date.now() - lt.ts < 20000) return json({ error: "dupe", message: "You just sent that." }, 429);
        LASTTXT.set(uid, { t: low, ts: Date.now() });
      }
      let r;
      if (body.peer || body.to) {
        const peer = body.peer ? String(body.peer) : await uidOf(sa, body.to);
        if (!peer || !okUid(peer)) return json({ error: "nouser", message: "No player with that name." }, 404);
        if (peer === uid) return json({ error: "self", message: "You can't message yourself." }, 400);
        const pn = await userName(sa, peer);
        if (!pn) return json({ error: "nouser", message: "No player with that name." }, 404);
        const theirs = (await fsGet(sa, "chatidx/" + peer)) || {};
        if (theirs.b && theirs.b[uid]) return json({ error: "blocked", message: "You can't message this player." }, 403);
        const mine = (await fsGet(sa, "chatidx/" + uid)) || {};
        if (mine.b && mine.b[peer]) return json({ error: "blocked", message: "You blocked this player. Unblock them first." }, 403);
        r = { key: dmKey(uid, peer), dm: true, peer, pn, prev: ((theirs.c || {})[uid] || {}).ts || 0 };
      } else if ((body.clan != null && body.clan !== "") || (body.group != null && body.group !== "") || (body.level != null && body.level !== "")) r = await roomFor(sa, uid, name, admin, body);
      else r = { key: "main", dm: false };
      if (cfg.lock && !admin && !(cfg.mods && cfg.mods[uid]) && (r.key === "main" || r.key.startsWith("lv_"))) return json({ error: "locked", message: "The chat is locked by an admin right now. You can still read it." }, 403);
      if (!r.dm && !r.group && !admin) { const rw = raidWait(uid, r.key); if (rw > 0) return json({ error: "slowmode", message: "Lots of messages right now, so the room slowed down for a minute. You can send again in " + rw + " second" + (rw === 1 ? "" : "s") + ".", wait: rw }, 429); }
      if (!r.dm && !r.group && cfg.slow > 0 && !admin) {
        const mineS = (await fsGet(sa, "chatidx/" + uid)) || {}, lastS = (mineS.st && mineS.st[r.key]) || 0, left = Math.ceil((lastS + cfg.slow * 1000 - Date.now()) / 1000);
        if (left > 0) return json({ error: "slowmode", message: "Slow mode is on. You can send again in " + left + " second" + (left === 1 ? "" : "s") + ".", wait: left }, 429);
      }
      const ent = [[["from"], uid], [["name"], name], [["text"], text], [["img"], !!img]];
      if (body.reply && okId(body.reply)) {
        const t = await fsGet(sa, "chat/" + r.key + "/m/" + body.reply);
        if (t && !t.del && !t.k) { ent.push([["rt"], body.reply], [["rn"], String(t.name || "").slice(0, 30)], [["rq"], String(t.text || (t.gif ? "GIF" : t.img ? "Photo" : "")).slice(0, 80)]); }
      }
      let gprev = 0;
      if (r.group) { const gm = await fsGet(sa, metaPath(r.key)); gprev = (gm && gm.ts) || 0; }
      const id = mkId(), ts = Date.now(); ent.push([["ts"], ts]);
      if (r.dm || r.group) { const oo = await optGet(sa, r.key); if (oo.dis) ent.push([["exp"], ts + oo.dis * 1000]); }
      const gw = cleanDim(body.gw), gh = cleanDim(body.gh);
      if (gif) { ent.push([["gif"], gif]); if (gw && gh) ent.push([["gw"], gw], [["gh"], gh]); }
      if (aud) ent.push([["aud"], true], [["adur"], adur]);
      if (img || aud) await fsSet(sa, "chatimg/" + id, [[["room"], r.key], [["from"], uid], [["data"], img || aud]]);
      await fsSet(sa, "chat/" + r.key + "/m/" + id, ent);
      const snip = (text || (gif ? "GIF" : aud ? "Voice message" : "Photo")).slice(0, 60);
      if (r.dm) {
        await fsSet(sa, "chatidx/" + uid, [[["c", r.peer], { name: r.pn, ts, last: snip, from: uid }]]);
        await fsSet(sa, "chatidx/" + r.peer, [[["c", uid], { name, ts, last: snip, from: uid }]]);
      } else {
        await fsSet(sa, metaPath(r.key), [[["ts"], ts], [["last"], snip], [["name"], name], [["from"], uid]]);
        if (r.group) await grpRows(sa, r.group.id, r.group.name || "Group chat", r.group.mem, snip, uid, name, ts);
      }
      if (!r.dm && !r.group && cfg.slow > 0 && !admin) await fsSet(sa, "chatidx/" + uid, [[["st", r.key], ts]]);
      if (r.dm) {
        // one alert per burst: nothing if they already heard from this player in the last 45 seconds
        if (!(r.prev && ts - r.prev < 8000)) await defer(notifyUser(sa, r.peer, { kind: "dm", title: name, body: snip, url: "?open=dm:" + uid, tag: "dm-" + uid, room: r.key }));
      } else if (r.group) {
        // members only. Someone @mentioned gets the mention alert; everyone else gets one alert per burst of messages.
        const g = r.group, mentioned = new Set(), burst = !(gprev && ts - gprev < 10000), url = "?open=grp:" + g.id, gn = g.name || "Group chat";
        const blocked = async (u) => !!((((await fsGet(sa, "chatidx/" + u)) || {}).b || {})[uid]);
        await defer((async () => {
          if (text && rate(uid, "men", 12, 60000)) {
            const names = [...new Set([...text.matchAll(/(^|[\s(])@([A-Za-z0-9_-]{3,20})/g)].map((m) => m[2].toLowerCase()))].slice(0, 3);
            for (const n of names) {
              const tu = await uidOf(sa, n); if (!tu || tu === uid || !g.mem[tu] || (await blocked(tu))) continue;
              mentioned.add(tu);
              await notifyUser(sa, tu, { kind: "men", title: name + " mentioned you in " + gn, body: snip, url, tag: "men-" + g.id });
            }
          }
          if (burst) await Promise.all(Object.keys(g.mem).filter((u) => u !== uid && !mentioned.has(u)).map(async (u) => { if (await blocked(u)) return; await notifyUser(sa, u, { kind: "dm", title: gn, body: name + ": " + snip, url, tag: "grp-" + g.id, room: r.key }); }));
        })());
      } else if (text && rate(uid, "men", 12, 60000)) {
        const names = [...new Set([...text.matchAll(/(^|[\s(])@([A-Za-z0-9_-]{3,20})/g)].map((m) => m[2].toLowerCase()))].slice(0, 3);
        if (names.length) await defer((async () => {
          for (const n of names) {
            const tu = await uidOf(sa, n); if (!tu || tu === uid) continue;
            if ((((await fsGet(sa, "chatidx/" + tu)) || {}).b || {})[uid]) continue;
            if (r.clan) { const tn = await userName(sa, tu), mine = tn && (await clanOfName(sa, tn)); if (!mine || mine.id !== r.clan.id) continue; }
            await notifyUser(sa, tu, { kind: "men", title: name + " mentioned you", body: snip, url: "?open=" + (r.clan ? "clan:" + r.clan.id : "main"), tag: "men-" + (r.clan ? r.clan.id : "main") });
          }
        })());
      }
      const echo = { id, from: uid, name, text, img: !!img, ts }; if (aud) { echo.aud = true; echo.adur = adur; }
      await defer(bumpStreak(sa, uid, name, ts));
      if (r.key === "main" && (text || aud) && env.DISCORD_CHAT_WEBHOOK_URL) await defer(dcChat(env, name, text || "\ud83c\udfa4 sent a voice message")); ent.forEach(([p, v]) => { if (["rt", "rn", "rq", "gif", "gw", "gh"].includes(p[0])) echo[p[0]] = v; });
      return json({ ok: true, peer: r.dm ? r.peer : null, msg: pubMsg(echo) });
    }
    if (a === "chatMute" || a === "quiet") {
      if (!rate(uid, "cmu", 20, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      if (a === "quiet") {
        const on = !!body.on, sM = Math.max(0, Math.min(1439, Math.round(Number(body.s) || 0))), eM = Math.max(0, Math.min(1439, Math.round(Number(body.e) || 0))), oM = Math.max(-840, Math.min(840, Math.round(Number(body.o) || 0)));
        await fsSet(sa, "push/" + uid, [[["qh"], on ? { on: true, s: sM, e: eM, o: oM, c: !!body.c } : undefined]]);
        return json({ ok: true });
      }
      const r = await roomFor(sa, uid, name, admin, body), hrs = Number(body.hours);
      const until = !hrs || hrs <= 0 ? 0 : hrs >= 8760 ? Date.now() + 8760 * 3600 * 1000 : Date.now() + hrs * 3600 * 1000;
      await fsSet(sa, "push/" + uid, [[["nm", r.key], until || undefined]]);
      return json({ ok: true, key: r.key, until });
    }
    if (a === "disSet") {
      const r = await roomFor(sa, uid, name, admin, body), secs = Number(body.secs) | 0;
      if (!(r.dm || r.group) || !DIS_OK.includes(secs)) return json({ error: "bad request", message: "Disappearing messages work in direct messages and group chats." }, 400);
      if (r.group && r.group.owner !== uid && !admin) return json({ error: "owner", message: "Only the group owner can change this." }, 403);
      if (!rate(uid, "dis", 6, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const before = (await optGet(sa, r.key, true)).dis | 0;
      if (before === secs) return json({ ok: true, dis: secs });
      await fsSet(sa, "chatopt/" + r.key, [[["dis"], secs || undefined]]); OPT.delete(r.key);
      const lbl = secs >= 604800 ? "7 days" : secs >= 86400 ? "24 hours" : "1 hour";
      await fsSet(sa, "chat/" + r.key + "/m/" + mkId(), [[["k"], "sys"], [["from"], uid], [["name"], name], [["text"], secs ? name + " turned on disappearing messages. New messages are deleted after " + lbl + "." : name + " turned off disappearing messages."], [["dt"], secs], [["ts"], Date.now()]]);
      return json({ ok: true, dis: secs });
    }
    if (a === "schedSet") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (!cfg.chat) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      if (!(r.dm || r.group || r.clan)) return json({ error: "bad request", message: "You can schedule messages in direct messages, groups and clan chats." }, 400);
      const opt = await optGet(sa, r.key, true);
      if (body.cancel) {
        const sid = String(body.cancel);
        if (opt.sc && opt.sc[sid] && opt.sc[sid].u === uid) { await fsSet(sa, "chatopt/" + r.key, [[["sc", sid], undefined]]); delete opt.sc[sid]; OPT.delete(r.key); }
        return json({ ok: true, sc: schMine(opt, uid) });
      }
      const mu = await muteState(sa, uid); if (mu) return json({ error: "muted", message: "You're muted right now." }, 403);
      if (!rate(uid, "sch", 6, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const text = modText(cleanText(body.text)), at = Number(body.at) || 0, now = Date.now();
      if (!text) return json({ error: "empty", message: "Type a message first." }, 400);
      if (at < now + SCH_MIN || at > now + SCH_SPAN) return json({ error: "bad request", message: "Pick a time between a minute and 30 days from now." }, 400);
      if (schMine(opt, uid).length >= SCH_MAX) return json({ error: "limit", message: "You can have " + SCH_MAX + " scheduled messages in a chat at once." }, 400);
      if (r.dm) { const peer = dmPeer(r.key, uid), mine = (await fsGet(sa, "chatidx/" + uid)) || {}; if (peer && mine.b && mine.b[peer]) return json({ error: "blocked", message: "You blocked this player. Unblock them first." }, 403); }
      const sid = Math.random().toString(36).slice(2, 8) + now.toString(36).slice(-3);
      await fsSet(sa, "chatopt/" + r.key, [[["sc", sid], { u: uid, n: name, t: text, at: Math.round(at), c: now }]]); OPT.delete(r.key);
      return json({ ok: true, sc: schMine(await optGet(sa, r.key, true), uid) });
    }
    if (a === "schedRun") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (!(r.dm || r.group || r.clan) || !rate(uid, "schr", 6, 20000)) return json({ ok: true });
      const opt = await optGet(sa, r.key, true), did = opt.sc ? await deliverDue(sa, r, opt, defer) : false;
      return json({ ok: true, did });
    }
    if (a === "wpGet" || a === "wpSet") {
      const r = await roomFor(sa, uid, name, admin, body);
      const pubRoom = r.key === "main";
      if (!(r.dm || r.group || r.clan || pubRoom)) return json({ error: "bad request", message: "Watch together works in the Timmylist Room, direct messages, groups and clan chats." }, 400);
      if (!cfg.chat && !admin) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      if (pubRoom && a === "wpSet") { const mu = await muteState(sa, uid); if (mu) return json({ error: "muted", message: "You're muted until " + new Date(mu.until).toUTCString().replace(" GMT", " UTC") + "." }, 403); }
      const now = Date.now(), path = "watch/" + r.key, raw = await fsGet(sa, path), cur = wpPub(raw, now);
      if (a === "wpGet") {
        if (!rate(uid, "wpg", 24, 10000)) return json({ error: "slow", message: "Slow down a little." }, 429);
        if (cur && body.rev != null && Number(body.rev) === cur.rev && body.v === cur.v) return json({ ok: true, now, same: true });
        return json({ ok: true, now, st: cur });
      }
      if (!rate(uid, "wps", 30, 10000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const op = String(body.op || ""), can = !cur || cur.m === "all" || cur.bu === uid || admin;
      const w = (o) => { const e = []; for (const k in o) e.push([[k], o[k]]); return e; };
      const bump = (o) => { const n = Object.assign({ rev: ((cur && cur.rev) | 0) + 1, ts: now, on: true }, o); return n; };
      let ns = null, notify = false;
      const clipQ = (q) => (Array.isArray(q) ? q : []).filter((x) => x && okYt(x.id)).slice(0, 20).map((x) => ({ id: x.id, by: String(x.by || "").slice(0, 30) }));
      if (op === "start") {
        const id = String(body.id || ""); if (!okYt(id)) return json({ error: "bad request", message: "That isn't a YouTube link." }, 400);
        if (cur && !can) { ns = bump({ q: clipQ(cur.q.concat([{ id, by: name }])) }); }
        else { ns = bump({ v: id, pos: 0, pl: true, at: now, by: name, bu: uid, m: pubRoom || body.m === "host" ? "host" : "all", q: [], end: false }); notify = !cur; }
      } else if (!cur) return json({ ok: true, now, st: null });
      else if (op === "add") {
        const id = String(body.id || ""); if (!okYt(id)) return json({ error: "bad request", message: "That isn't a YouTube link." }, 400);
        if (!can && !pubRoom) return json({ error: "host", message: "Only " + (cur.by || "the host") + " can change what is playing." }, 403);
        if (cur.q.length >= 20) return json({ error: "limit", message: "The queue is full." }, 400);
        ns = bump({ q: clipQ(cur.q.concat([{ id, by: name }])) });
      } else if (op === "state") {
        if (!can) return json({ ok: true, now, st: cur });
        if (body.v !== cur.v) return json({ ok: true, now, st: cur });
        const pos = Math.max(0, Math.min(86400, Number(body.pos) || 0));
        ns = bump({ pos, pl: !!body.pl, at: now, end: false });
      } else if (op === "next" || op === "playq") {
        if (op === "playq" && !can) return json({ error: "host", message: "Only " + (cur.by || "the host") + " can change what is playing." }, 403);
        if (op === "next" && !body.ended && !can) return json({ error: "host", message: "Only " + (cur.by || "the host") + " can change what is playing." }, 403);
        if (op === "next" && body.v !== cur.v) return json({ ok: true, now, st: cur });
        const q = cur.q.slice(), i = op === "playq" ? Math.max(0, Math.min(q.length - 1, Number(body.i) | 0)) : 0;
        if (!q.length) ns = bump({ pl: false, pos: 0, at: now, end: true });
        else { const it = q.splice(i, 1)[0]; ns = bump({ v: it.id, pos: 0, pl: true, at: now, q, end: false }); }
      } else if (op === "rm") {
        if (!can) return json({ error: "host", message: "Only " + (cur.by || "the host") + " can change the queue." }, 403);
        const q = cur.q.slice(); q.splice(Math.max(0, Number(body.i) | 0), 1); ns = bump({ q });
      } else if (op === "mode") {
        if (cur.bu !== uid && !admin) return json({ error: "host", message: "Only the host can change who controls playback." }, 403);
        ns = bump({ m: body.m === "host" ? "host" : "all" });
      } else if (op === "stop") {
        if (!can) return json({ error: "host", message: "Only " + (cur.by || "the host") + " can stop it." }, 403);
        await fsSet(sa, path, [[["on"], false], [["rev"], cur.rev + 1], [["ts"], now]]);
        await fsSet(sa, "chat/" + r.key + "/m/" + mkId(), [[["k"], "sys"], [["from"], uid], [["name"], name], [["text"], name + " ended the watch together."], [["wp"], 2], [["ts"], now]]);
        return json({ ok: true, now, st: null });
      } else return json({ error: "bad request" }, 400);
      await fsSet(sa, path, w(ns));
      if (notify) await fsSet(sa, "chat/" + r.key + "/m/" + mkId(), [[["k"], "sys"], [["from"], uid], [["name"], name], [["text"], name + " started a watch together."], [["wp"], 1], [["ts"], now]]);
      const out = wpPub(Object.assign({}, raw || {}, ns), now);
      if (notify) await defer((async () => {
        const msg = (to) => ({ kind: "dm", title: name, body: "Started a watch together. Tap to join.", url: to, tag: "wp-" + r.key, room: r.key });
        if (r.dm) { const peer = dmPeer(r.key, uid); if (peer && !((((await fsGet(sa, "chatidx/" + peer)) || {}).b || {})[uid])) await notifyUser(sa, peer, msg("?open=dm:" + uid)); }
        else if (r.group) await Promise.all(Object.keys(r.group.mem).filter((u) => u !== uid).slice(0, 40).map((u) => notifyUser(sa, u, { kind: "dm", title: r.group.name || "Group chat", body: name + " started a watch together.", url: "?open=grp:" + r.group.id, tag: "wp-" + r.key, room: r.key })));
      })());
      return json({ ok: true, now, st: out });
    }
    if (a === "react") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (!okId(body.id) || !(REACT.includes(body.e) || /^o[0-5]$/.test(String(body.e)) || /^g([1-9]\d?|1\d\d|200)$/.test(String(body.e)))) return json({ error: "bad request" }, 400);
      if (!cfg.chat) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      if (!rate(uid, "react", 20, 10000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const m = await fsGet(sa, "chat/" + r.key + "/m/" + body.id);
      if (!m || m.del || (m.k && m.k !== "lu")) return json({ error: "gone", message: "That message is gone." }, 404);
      const on = !!body.on;
      await fsSet(sa, "chat/" + r.key + "/m/" + body.id, [[["r", body.e, uid], on ? true : undefined]]);
      await fsSet(sa, "chat/" + r.key + "/m/" + mkId(), [[["k"], "re"], [["t"], body.id], [["e"], body.e], [["u"], uid], [["on"], on], [["ts"], Date.now()]]);
      return json({ ok: true });
    }
    if (a === "img") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (!okId(body.id)) return json({ error: "bad request" }, 400);
      const d = await fsGet(sa, "chatimg/" + body.id);
      if (!d || d.room !== r.key) return json({ error: "gone", message: "Image not found." }, 404);
      return json({ ok: true, data: d.data });
    }
    if (a === "del") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (!okId(body.id)) return json({ error: "bad request" }, 400);
      const m = await fsGet(sa, "chat/" + r.key + "/m/" + body.id);
      if (!m || m.del) return json({ ok: true });
      if (m.k) return json({ error: "bad request" }, 400);
      if (m.from !== uid && (await isOwnerUid(sa, m.from)) && !(await isOwnerUid(sa, uid))) return json({ error: "owner", message: "You can't delete the owner's messages." }, 403);
      if (m.from !== uid && !(admin && !r.dm && !r.group) && !(cfg.mods && cfg.mods[uid] && (r.key === "main" || r.key.startsWith("lv_"))) && !(r.clan && isLeader(r.clan, name)) && !(r.group && r.group.owner === uid)) return json({ error: "admin", message: "You can only delete your own messages." }, 403);
      if (m.from !== uid && !admin && cfg.mods && cfg.mods[uid]) await modLog(sa, name + " (mod)", "del", m.name || "", String(m.text || "").slice(0, 60));
      await removeMsg(sa, r.key, body.id);
      await unpinIf(sa, r.key, [body.id]);
      return json({ ok: true });
    }
    if (a === "edit") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (!okId(body.id)) return json({ error: "bad request" }, 400);
      if (!cfg.chat) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      const mu = await muteState(sa, uid);
      if (mu) return json({ error: "muted", message: "You're muted until " + new Date(mu.until).toUTCString().replace(" GMT", " UTC") + "." }, 403);
      if (!rate(uid, "edit", 8, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const m = await fsGet(sa, "chat/" + r.key + "/m/" + body.id);
      if (!m || m.del || m.k) return json({ error: "gone", message: "That message is gone." }, 404);
      if (m.from !== uid) return json({ error: "mine", message: "You can only edit your own messages." }, 403);
      if (Date.now() - (m.ts || 0) > EDITWIN) return json({ error: "late", message: "A message can only be edited for 15 minutes." }, 403);
      const text = cleanText(body.text);
      if (!text && !m.img && !m.gif) return json({ error: "empty", message: "A message can't be empty. Delete it instead." }, 400);
      if (text === String(m.text || "")) return json({ ok: true, text, ed: m.ed || 0 });
      const ts = Date.now(), eh = (Array.isArray(m.eh) ? m.eh : []).concat([{ t: String(m.text || "").slice(0, 1000), ts: m.ed || m.ts || 0 }]).slice(-5);
      await fsSet(sa, "chat/" + r.key + "/m/" + body.id, [[["text"], text], [["ed"], ts], [["eh"], eh]]);
      await fsSet(sa, "chat/" + r.key + "/m/" + mkId(), [[["k"], "ed"], [["t"], body.id], [["text"], text], [["ts"], ts]]);
      return json({ ok: true, text, ed: ts });
    }
    if (a === "pin") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (r.dm) return json({ error: "bad request", message: "Pins work in the room, clan chats and group chats." }, 400);
      if (!(r.group || admin || (r.clan && isLeader(r.clan, name)))) return json({ error: "admin", message: r.clan ? "Only admins and the clan leader can pin." : "Only admins can pin." }, 403);
      if (!rate(uid, "pin", 10, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const mp = metaPath(r.key), on = body.on !== false;
      const meta0 = (await fsGet(sa, mp)) || {}, pins0 = Array.isArray(meta0.pins) ? meta0.pins : [];
      if (!on && okId(body.id) && pins0.some((p) => p && p.id === body.id)) {
        const left = pins0.filter((p) => p && p.id !== body.id);
        await fsSet(sa, mp, [[["pins"], left], [["pin"], meta0.pin && meta0.pin.id === body.id ? (left[left.length - 1] || undefined) : meta0.pin]]);
        return json({ ok: true });
      }
      if (!on) {
        await fsSet(sa, mp, [[["pin"], undefined], [["pins"], pins0.filter((p) => p && (!meta0.pin || p.id !== meta0.pin.id))]]);
        await fsSet(sa, "chat/" + r.key + "/m/" + mkId(), [[["k"], "pin"], [["t"], ""], [["on"], false], [["ts"], Date.now()]]);
        return json({ ok: true });
      }
      if (!okId(body.id)) return json({ error: "bad request" }, 400);
      const m = await fsGet(sa, "chat/" + r.key + "/m/" + body.id);
      if (!m || m.del || m.k) return json({ error: "gone", message: "That message is gone." }, 404);
      const snip = String(m.text || (m.gif ? "GIF" : m.img ? "Photo" : "")).slice(0, 100), ts = Date.now();
      const pin = { id: body.id, name: String(m.name || "").slice(0, 30), text: snip, by: name, ts };
      await fsSet(sa, mp, [[["pin"], pin], [["pins"], pins0.filter((p) => p && p.id !== body.id).concat([pin]).slice(-25)]]);
      await fsSet(sa, "chat/" + r.key + "/m/" + mkId(), [[["k"], "pin"], [["t"], body.id], [["on"], true], [["snip"], snip], [["pn"], String(m.name || "").slice(0, 30)], [["pby"], name], [["ts"], ts]]);
      return json({ ok: true });
    }
    if (a === "search") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (!cfg.chat && !admin) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      const q = cleanText(body.q).toLowerCase().slice(0, 60), fromF = oneLine(body.from, 30).toLowerCase(), hasF = ["link", "img", "gif", "voice"].includes(String(body.has || "")) ? String(body.has) : "", sinceF = Math.max(0, Number(body.after) || 0);
      if (q.length < 2 && !fromF && !hasF && !sinceF) return json({ error: "bad request", message: "Type at least 2 letters." }, 400);
      if (!rate(uid, "srch", 2, 5000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const rows = await fsMsgs(sa, r.key, "", 300);
      const hits = rows.filter((m) => !m.k && !m.del && !(m.exp && m.exp <= Date.now())
        && (!q || String(m.text || "").toLowerCase().includes(q) || String(m.name || "").toLowerCase().includes(q))
        && (!fromF || String(m.name || "").toLowerCase().includes(fromF))
        && (!sinceF || (m.ts || 0) >= sinceF)
        && (!hasF || (hasF === "link" ? /https?:\/\//i.test(String(m.text || "")) : hasF === "img" ? !!m.img : hasF === "gif" ? !!m.gif : !!m.aud))).reverse().slice(0, 30);
      return json({ ok: true, msgs: hits.map((m) => pubMsg(m)), scanned: rows.length, more: rows.length >= 300 });
    }
    if (a === "report") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (!okId(body.id)) return json({ error: "bad request" }, 400);
      if (!rate(uid, "rep", 5, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const m = await fsGet(sa, "chat/" + r.key + "/m/" + body.id);
      if (!m || m.del || m.k) return json({ error: "gone", message: "That message is gone." }, 404);
      if (m.from === uid) return json({ error: "self", message: "That's your own message." }, 400);
      const rid = r.key + "__" + body.id;
      let why = String(body.why || ""), note = oneLine(body.note, 140);
      if (!Object.prototype.hasOwnProperty.call(REP_WHY, why)) { if (!note) note = oneLine(why, 140); why = "other"; }
      const prev = await fsGet(sa, "chatreports/" + rid), rs = (prev && prev.rs) || {};
      const ents = [[["room"], r.key], [["mid"], body.id], [["from"], m.from], [["fromName"], m.name || ""], [["text"], String(m.text || "").slice(0, 500)], [["img"], !!m.img], [["gif"], m.gif && cleanGif(m.gif) ? m.gif : ""], [["ts"], Date.now()], [["dm"], r.dm], [["clan"], r.clan ? r.clan.tag : ""], [["grp"], r.group ? r.group.name || "Group chat" : ""], [["why"], REP_WHY[why] + (note ? ": " + note : "")]];
      if (!prev || !prev.by) ents.push([["by"], uid], [["byName"], name]);
      if (rs[uid] || Object.keys(rs).length < REP_MAXRS) ents.push([["rs", uid], { w: why, n: note, nm: name, t: Date.now() }]);
      ents.push([["n"], Object.keys(Object.assign({}, rs, { [uid]: 1 })).length]);
      await fsSet(sa, "chatreports/" + rid, ents);
      if (!prev && rate("all", "reppush", 20, 60000)) await defer(notifyAdmins(sa, { kind: "rep", title: "New chat report", body: name + " reported " + (m.name || "a player") + ": " + (REP_WHY[why] || "") + (m.text ? " \u2014 " + String(m.text).replace(/\s+/g, " ").slice(0, 60) : ""), url: "?open=admin:chat", tag: "rep" }, uid));
      return json({ ok: true });
    }
    if (a === "block") {
      if (!okUid(body.peer) || body.peer === uid) return json({ error: "bad request" }, 400);
      await fsSet(sa, "chatidx/" + uid, [[["b", body.peer], body.on ? true : undefined]]);
      if (body.on) {
        await fsSet(sa, "chatidx/" + uid, [[["fr", "f", body.peer], undefined], [["fr", "i", body.peer], undefined], [["fr", "o", body.peer], undefined]]);
        await fsSet(sa, "chatidx/" + body.peer, [[["fr", "f", uid], undefined], [["fr", "i", uid], undefined], [["fr", "o", uid], undefined]]);
      }
      return json({ ok: true });
    }

    // ---------- in-app alerts ----------
    if (a === "notes") {
      if (body.clear) { await fsDelete(sa, "notes/" + uid); return json({ ok: true, items: [] }); }
      const d = (await fsGet(sa, "notes/" + uid)) || {}, e = d.e || {};
      return json({ ok: true, items: Object.keys(e).map((k) => ({ id: k, k: e[k].k || "", n: e[k].n || "", u: e[k].u || "", x: e[k].x || "", t: e[k].t || 0 })).sort((x, y) => y.t - x.t).slice(0, NOTE_KEEP) });
    }
    // ---------- profile: bio and pinned video ----------
    if (a === "profSet") {
      if (!rate(uid, "profset", 12, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      if (body.bio !== undefined && (await muteState(sa, uid))) return json({ error: "muted", message: "You're muted right now, so you can't change your bio." }, 403);
      const ents = [];
      let badge = null;
      if (body.badge !== undefined) {
        badge = String(body.badge || "");
        if (badge && !/^[a-z0-9_]{1,24}(:\d{1,2})?$/.test(badge)) return json({ error: "bad request" }, 400);
        ents.push([["badge"], badge || undefined]);
      }
      if (body.cn !== undefined) { const cn = Number(body.cn); if (![0, 1, 2].includes(cn)) return json({ error: "bad request" }, 400); ents.push([["cn"], cn || undefined]); }
      // v3: the level whose thumbnail is your profile background (empty = your hardest level, like AREDL)
      if (body.bglv !== undefined) { const v = String(body.bglv == null ? "" : body.bglv); if (v && !/^-?\d{1,14}$/.test(v)) return json({ error: "bad request" }, 400); ents.push([["bglv"], v || undefined]); }
      if (body.bio !== undefined) ents.push([["bio"], oneLine(String(body.bio == null ? "" : body.bio).replace(/[ 	]{2,}/g, " "), 300) || undefined]);
      if (body.pin !== undefined) {
        const pin = String(body.pin || "");
        if (pin) { if (!okClip(pin)) return json({ error: "bad request" }, 400); const c = await fsGet(sa, "clips/" + pin); if (!c || c.st !== "ok" || c.o !== uid) return json({ error: "forbidden", message: "You can only pin your own finished videos." }, 403); }
        ents.push([["pin"], pin || undefined]);
      }
      if (!ents.length) return json({ error: "bad request" }, 400);
      await fsSet(sa, "profx/" + uid, ents.concat([[["ts"], Date.now()]]));
      if (badge !== null) { try { await fsSet(sa, "badgesel/main", [[["e", uid], badge ? { n: name, b: badge, t: Date.now() } : undefined]]); await badgesChanged(sa); } catch (e) {} }
      const d = (await fsGet(sa, "profx/" + uid)) || {};
      return json({ ok: true, bio: String(d.bio || ""), pin: String(d.pin || ""), badge: String(d.badge || ""), cn: Number(d.cn) || 0, bglv: String(d.bglv || "") });
    }
    // v470: your own list settings, and asking the staff to delete your account
    if (a === "mySet") {
      const d = (await fsGet(sa, "profx/" + uid)) || {}, dr = await fsGet(sa, "delreq/" + uid);
      const M = await loadModel(env, new URL(request.url).origin).catch(() => null), bl = await banLog(sa, String(name).toLowerCase());
      return json({ ok: true, name, cn: Number(d.cn) || 0, delReq: dr && dr.t ? Number(dr.t) : 0, banned: !!(M && M.bans[String(name).toLowerCase()]),
        // a ban also ends when the player is put on the list team
        bans: bl.map((b) => ({ t: b.t, why: b.why, until: b.until, end: b.end || (M && M.teamTs > b.t && !M.bans[String(name).toLowerCase()] ? M.teamTs : 0) })) });
    }
    // AREDL's POST /auth/api-key: a key for the "@me" pages of the public API that lasts as long as you ask (up to a year)
    if (a === "apiKey") {
      const min = Math.floor(Number(body.min) || 0);
      if (!(min >= 1 && min <= MAX_MINUTES)) return json({ error: "bad request", message: "Enter a lifetime between 1 and " + MAX_MINUTES + " minutes." }, 400);
      if (!rate(uid, "apikey", 10, 3600000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const k = await makeKey(sa, uid, min);
      return json({ ok: true, key: k.key, exp: k.exp });
    }
    // v3: sign this account out everywhere (Firebase stops refreshing every session it has; each one ends within the hour)
    if (a === "revokeAll") {
      if (!rate(uid, "revoke", 3, 3600000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      try {
        const t = await authToken(sa);
        const r = await fetch("https://identitytoolkit.googleapis.com/v1/projects/" + sa.project_id + "/accounts:update", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + t }, body: JSON.stringify({ localId: uid, validSince: String(Math.floor(Date.now() / 1000)) }) });
        if (!r.ok) return json({ error: "revoke", message: "Couldn't log out your other sessions. Try again later." }, 502);
        await fsSet(sa, "apikeys/" + uid, [[["cut"], Date.now()]]); // every API key made before now stops working
      } catch (e) { return json({ error: "revoke", message: "Couldn't log out your other sessions. Try again later." }, 502); }
      return json({ ok: true });
    }
    if (a === "delReq") {
      if (!rate(uid, "delreq", 3, 3600000)) return json({ error: "slow", message: "You already sent a request. The staff will handle it soon." }, 429);
      const t = Date.now();
      await fsSet(sa, "delreq/" + uid, [[["n"], name], [["t"], t]]);
      try { await defer(notifyAdmins(sa, { kind: "rep", title: "Account deletion request", body: name + " asked for their account to be deleted.", url: "#/staff", tag: "del-" + uid })); } catch (e) {}
      return json({ ok: true, t });
    }
    if (a === "profClear") {
      if (!admin) return json({ error: "forbidden", message: "Admins only." }, 403);
      const tu = await uidOf(sa, oneLine(body.u, 20)); if (!tu) return json({ error: "gone", message: "No account has that name." }, 404);
      await fsSet(sa, "profx/" + tu, [[["bio"], undefined], [["ts"], Date.now()]]);
      await modLog(sa, name, "bio cleared", oneLine(body.u, 20), "");
      return json({ ok: true });
    }
    // ---------- v352: live Geometry Dash tracking, your link code ----------
    if (a === "gdLink") {
      if (!rate(uid, "gdlink", 20, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const cur = (await fsGet(sa, "gdcode/" + uid)) || {};
      if (body.off) { if (cur.code) await fsDelete(sa, "gdlink/" + cur.code); await fsDelete(sa, "gdcode/" + uid); return json({ ok: true, code: "" }); }
      if (body.peek && !/^[A-Z0-9]{20}$/.test(String(cur.code || ""))) return json({ ok: true, code: "", last: null, gd: "" });
      let code = String(cur.code || "");
      if (!/^[A-Z0-9]{20}$/.test(code) || body.reset) {
        if (code) await fsDelete(sa, "gdlink/" + code);
        code = gdNewCode();
        await fsSet(sa, "gdlink/" + code, [[["u"], uid], [["n"], name], [["t"], Date.now()]]);
        await fsSet(sa, "gdcode/" + uid, [[["code"], code]]);
      }
      const lk = (await fsGet(sa, "gdlink/" + code)) || {};
      if (lk.u !== uid) { await fsSet(sa, "gdlink/" + code, [[["u"], uid], [["n"], name], [["t"], Date.now()]]); }
      else if (lk.n !== name) await fsSet(sa, "gdlink/" + code, [[["n"], name]]);
      return json({ ok: true, code, last: lk.last || null, gd: String(lk.gd || "") });
    }
    // ---------- progress: levels you are working on, and ones you say you beat ----------
    if (a === "progSet" || a === "progDel") {
      if (!rate(uid, "prog", 40, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const lv = String(body.lv == null ? "" : body.lv); if (!okLv(lv)) return json({ error: "bad request" }, 400);
      const l = ((await fsGet(sa, "prog/" + uid)) || {}).l || {}, cur = l[lv] || null, now = Date.now();
      let p = cur && cur.p ? cur.p | 0 : 0, c = !!(cur && cur.c);
      if (a === "progDel") { p = 0; c = false; }
      else {
        if (body.p === undefined && body.c === undefined) return json({ error: "bad request" }, 400);
        if (body.p !== undefined) {
          const n = Number(body.p);
          if (!Number.isFinite(n) || n < 0) return json({ error: "bad request" }, 400);
          if (n >= 100) return json({ error: "full", message: "Got to 100%? Submit your record instead." }, 400);
          p = Math.floor(n);
        }
        if (body.c !== undefined) c = !!body.c;
        if (!cur && Object.keys(l).length >= PROG_MAX) return json({ error: "limit", message: "You can track up to " + PROG_MAX + " levels." }, 403);
      }
      if (!p && !c) { if (cur) await fsSet(sa, "prog/" + uid, [[["l", lv], undefined]]); }
      else await fsSet(sa, "prog/" + uid, [[["l", lv], Object.assign({ t: now }, p ? { p } : {}, c ? { c: true } : {})]]);
      try { await fsSet(sa, "proglv/" + lv, [[["u", uid], p ? { n: name, p, t: now } : undefined]]); } catch (e) {}
      return json({ ok: true, p, c });
    }
    // ---------- this week's challenge ----------
    if (a === "chalPost") {
      if (!rate(uid, "chalpost", 12, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      if (await muteState(sa, uid)) return json({ error: "muted", message: "You're muted right now." }, 403);
      const lv = String(body.lv == null ? "" : body.lv), n = Number(body.p); if (!okLv(lv) || !Number.isInteger(n) || n < 1 || n > 100) return json({ error: "bad request", message: "Enter a whole number from 1 to 100." }, 400);
      const c = await chalNow(sa); if (c.lv && c.lv !== lv) return json({ error: "stale", message: "This week's challenge is a different level. Reload the page." }, 409);
      let clip = "";
      if (body.clip) { clip = String(body.clip); const cl = okClip(clip) ? await fsGet(sa, "clips/" + clip) : null; if (!cl || cl.st !== "ok" || cl.o !== uid) return json({ error: "forbidden", message: "You can only attach your own finished videos." }, 403); }
      const old = c.e[uid], now = Date.now();
      if (!old && Object.keys(c.e).length >= CHAL_MAX) return json({ error: "limit", message: "This week's challenge is full." }, 403);
      if (old && n <= (old.p | 0) && (!clip || clip === old.c)) return json({ ok: true, same: true, mine: { p: old.p | 0, c: String(old.c || ""), t: old.t || 0 } });
      const best = old && n < (old.p | 0) ? old.p | 0 : n, ents = [[["e", uid], { n: name, p: best, t: old && best === (old.p | 0) ? old.t || now : now }]];
      if (clip) ents[0][1].c = clip; else if (old && old.c) ents[0][1].c = String(old.c);
      if (!c.doc.lv) ents.push([["lv"], lv]);
      await fsSet(sa, "chalw/" + c.w.key, ents);
      return json({ ok: true, mine: { p: best, c: ents[0][1].c || "", t: ents[0][1].t } });
    }
    if (a === "chalSet" || a === "chalDel") {
      if (!admin) return json({ error: "forbidden", message: "Admins only." }, 403);
      const c = await chalNow(sa);
      if (a === "chalDel") {
        const tu = await uidOf(sa, oneLine(body.n, 20)); if (!tu || !c.e[tu]) return json({ error: "gone", message: "That player has no entry this week." }, 404);
        await fsSet(sa, "chalw/" + c.w.key, [[["e", tu], undefined]]);
        await modLog(sa, name, "challenge entry removed", oneLine(body.n, 20), "");
        return json({ ok: true });
      }
      const lv = String(body.lv == null ? "" : body.lv), note = tidy(body.note, 100);
      if (lv && !okLv(lv)) return json({ error: "bad request" }, 400);
      await fsSet(sa, "chal/main", [[["wk"], c.w.key], [["lv"], lv || undefined], [["note"], note || undefined]]);
      if (lv && c.doc.lv && String(c.doc.lv) !== lv && Object.keys(c.e).length) await fsDelete(sa, "chalw/" + c.w.key);   // a different level means the old scores no longer apply
      if (lv && String(c.doc.lv || "") !== lv) await fsSet(sa, "chalw/" + c.w.key, [[["lv"], lv]]);
      await modLog(sa, name, "challenge set", lv || "automatic", note);
      return json({ ok: true });
    }
    // ---------- the community poll ----------
    if (a === "pollVote") {
      if (!rate(uid, "pollvote", 20, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const d = await fsGet(sa, "polls/main"), i = Number(body.i);
      if (!d || !d.q || String(d.id) !== String(body.id)) return json({ error: "gone", message: "That poll is over." }, 404);
      if (d.end) return json({ error: "closed", message: "This poll has closed." }, 403);
      if (!Number.isInteger(i) || i < 0 || i >= (d.o || []).length) return json({ error: "bad request" }, 400);
      await fsSet(sa, "pollv/" + d.id, [[["v", uid], i]]);
      return json({ ok: true, mine: i });
    }
    if (a === "pollSet" || a === "pollEnd") {
      if (!admin) return json({ error: "forbidden", message: "Admins only." }, 403);
      const d = await fsGet(sa, "polls/main");
      if (a === "pollEnd") {
        if (!d) return json({ ok: true });
        if (body.clear) { await fsDelete(sa, "polls/main"); try { await fsDelete(sa, "pollv/" + d.id); } catch (e) {} await modLog(sa, name, "poll removed", "", d.q); }
        else { await fsSet(sa, "polls/main", [[["end"], true]]); await modLog(sa, name, "poll closed", "", d.q); }
        return json({ ok: true });
      }
      const q = tidy(body.q, 120), seen = new Set(), o = (Array.isArray(body.o) ? body.o : []).map((x) => tidy(x, 50)).filter((x) => { const k = x.toLowerCase(); if (!x || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 5);
      if (q.length < 3 || o.length < 2) return json({ error: "bad request", message: "A poll needs a question and at least two different answers." }, 400);
      const id = mkId();
      await fsSet(sa, "polls/main", [[["id"], id], [["q"], q], [["o"], o], [["ts"], Date.now()], [["by"], name], [["end"], undefined]]);
      if (d && d.id) { try { await fsDelete(sa, "pollv/" + d.id); } catch (e) {} }
      await modLog(sa, name, "poll started", "", q);
      return json({ ok: true, id });
    }

    // ---------- suggested levels (sug/main: { e: { <id>: { n, l, u, t, by, uid, ts, v: { <uid>: 1 } } } }) ----------
    if (a === "sugAdd") {
      if (!rate(uid, "sugadd", 5, 600000)) return json({ error: "slow", message: "You are suggesting a lot. Try again in a few minutes." }, 429);
      if (await muteState(sa, uid)) return json({ error: "muted", message: "You are muted right now." }, 403);
      const n = tidy(body.n, 60), l = String(body.l == null ? "" : body.l).replace(/[^0-9]/g, "").slice(0, 10), t = tidy(body.t, 140), u = String(body.u == null ? "" : body.u).trim().slice(0, 200);
      if (n.length < 2) return json({ error: "bad request", message: "Give the level a name." }, 400);
      if (u && !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(u)) return json({ error: "bad request", message: "The video link has to be a YouTube link." }, 400);
      const e = ((await fsGet(sa, "sug/main")) || {}).e || {}, ks = Object.keys(e).filter((k) => e[k] && e[k].n);
      if (ks.length >= SUG_MAX) return json({ error: "full", message: "The suggestion list is full right now. Try again once some have been reviewed." }, 429);
      if (ks.some((k) => String(e[k].n).toLowerCase() === n.toLowerCase() || (l && String(e[k].l || "") === l))) return json({ error: "dup", message: "That level was already suggested. Vote for it instead." }, 409);
      if (ks.filter((k) => e[k].uid === uid).length >= 3) return json({ error: "limit", message: "You already have 3 open suggestions. Wait for one to be reviewed." }, 429);
      const id = mkId();
      await fsSet(sa, "sug/main", [[["e", id], { n, l, u, t, by: name, uid, ts: Date.now(), v: { [uid]: 1 } }]]);
      return json({ ok: true, id });
    }
    if (a === "sugVote") {
      if (!rate(uid, "sugvote", 40, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const id = String(body.id || ""), x = (((await fsGet(sa, "sug/main")) || {}).e || {})[id];
      if (!x || !x.n) return json({ error: "gone", message: "That suggestion is no longer there." }, 404);
      await fsSet(sa, "sug/main", [[["e", id, "v", uid], body.on ? 1 : undefined]]);
      return json({ ok: true });
    }
    if (a === "sugDel" || a === "sugPromote") {
      if (!rate(uid, "sugdel", 40, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const id = String(body.id || ""), x = (((await fsGet(sa, "sug/main")) || {}).e || {})[id];
      if (!x || !x.n) return json({ ok: true, gone: true });
      if (a === "sugPromote" && !admin) return json({ error: "forbidden", message: "Admins only." }, 403);
      if (a === "sugDel" && x.uid !== uid && !admin) return json({ error: "forbidden", message: "Only the person who suggested it, or an admin, can remove this." }, 403);
      await fsSet(sa, "sug/main", [[["e", id], undefined]]);
      if (a === "sugPromote") { await modLog(sa, name, "sugPromote", x.by, x.n); return json({ ok: true, item: { n: String(x.n), by: String(x.by || ""), l: String(x.l || ""), u: String(x.u || ""), t: String(x.t || ""), c: Object.keys(x.v || {}).length } }); }
      if (admin && x.uid !== uid) await modLog(sa, name, "sugRemove", x.by, x.n);
      return json({ ok: true });
    }
    // ---------- audit log: record and list changes made by admins ----------
    if (a === "audit") {
      if (!admin) return json({ error: "forbidden", message: "Admins only." }, 403);
      if (!rate(uid, "audit", 200, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const act = String(body.act || "");
      if (!AUDIT_ACTS.has(act)) return json({ error: "bad request" }, 400);
      await modLog(sa, name, act, tidy(body.w, 30), tidy(body.n, 80));
      defer(discordPost(env, act, tidy(body.w, 30), tidy(body.n, 80)));
      if (DC_POST[act]) {
        try {
          const ts = Date.now(), w = tidy(body.w, 30), n = tidy(body.n, 80), line = luLine(act, w, n);
          await fsSet(sa, "chat/main/m/" + mkId(), [[["k"], "lu"], [["act"], act], [["w"], w], [["n"], n], [["text"], line], [["from"], "list"], [["name"], "The Timmylist"], [["ts"], ts]]);
          await fsSet(sa, "chatmeta/main", [[["ts"], ts], [["last"], line.slice(0, 60)], [["name"], "The Timmylist"], [["from"], "list"]]);
        } catch (e) {}
      }
      return json({ ok: true });
    }
    if (a === "auditList") {
      if (!admin) return json({ error: "forbidden", message: "Admins only." }, 403);
      const ml = (await fsGet(sa, "modlog/main")) || {}, e = ml.e || {};
      const log = Object.keys(e).sort().reverse().slice(0, Math.max(10, Math.min(200, Number(body.n) || 150))).map((k) => Object.assign({ id: k }, e[k]));
      return json({ ok: true, log });
    }

    // ---------- friends: who is on the site, and what they posted ----------
    if (a === "frOnline" || a === "frHide" || a === "frFeed") {
      if (a === "frHide") {
        if (!rate(uid, "frhide", 20, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
        await fsSet(sa, "presence/" + uid, [[["ho"], body.on ? true : undefined]]);
        if (PRC.v) { const me = PRC.v.find((d) => d._id === uid); if (me) me.ho = body.on ? true : undefined; }
        return json({ ok: true, ho: !!body.on });
      }
      const idx = (await fsGet(sa, "chatidx/" + uid)) || {}, fr = frOf(idx).f;
      if (a === "frOnline") {
        if (!rate(uid, "fronline", 30, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
        if (!PRC.v || PRC.t < Date.now()) PRC = { t: Date.now() + 60000, v: await fsList(sa, "presence", 400) };
        const now = Date.now(), me = PRC.v.find((d) => d._id === uid);
        return json({ ok: true, ho: !!(me && me.ho), on: PRC.v.filter((d) => fr[d._id] && d.ts && d.ts > now - ONLINE && !d.ho).map((d) => d._id) });
      }
      if (!rate(uid, "frfeed", 20, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const names = new Set(Object.keys(fr).map((k) => String((fr[k] && fr[k].n) || "").toLowerCase()).filter(Boolean)), e = await clipIdx(sa);
      const items = Object.keys(e).filter((k) => names.has(String(e[k].by).toLowerCase())).sort((x, y) => (e[y].t || 0) - (e[x].t || 0)).slice(0, 15).map((k) => ({ id: k, by: e[k].by, ts: e[k].t || 0, lv: e[k].lv, dur: e[k].d || 0, likes: e[k].k || 0, cn: e[k].cn || 0 }));
      return json({ ok: true, items });
    }
    // ---------- friends ----------
    if (a === "frList") { const idx = (await fsGet(sa, "chatidx/" + uid)) || {}; return json({ ok: true, fr: frPub(idx) }); }
    if (a === "frReq" || a === "frAccept" || a === "frDecline" || a === "frCancel" || a === "frRemove") {
      if (!rate(uid, a === "frReq" ? "frreq" : "fract", a === "frReq" ? 20 : 60, a === "frReq" ? 3600000 : 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      let peer = body.uid ? String(body.uid) : (body.to ? await uidOf(sa, body.to) : null);
      if (!peer || !okUid(peer)) return json({ error: "nouser", message: (body.to ? String(body.to).slice(0, 20) : "That player") + " hasn't made an account on the site yet." }, 404);
      if (peer === uid) return json({ error: "bad request", message: "That's you!" }, 400);
      const mine = (await fsGet(sa, "chatidx/" + uid)) || {}, m = frOf(mine), now = Date.now();
      const done = async (state) => json({ ok: true, state, fr: frPub((await fsGet(sa, "chatidx/" + uid)) || {}) });
      if (a === "frReq") {
        const pname = await userName(sa, peer);
        if (!pname) return json({ error: "nouser", message: String(body.to || "That player").slice(0, 20) + " hasn't made an account on the site yet." }, 404);
        const theirs = (await fsGet(sa, "chatidx/" + peer)) || {}, t = frOf(theirs);
        if ((theirs.b || {})[uid]) return json({ error: "blocked", message: "You can't add this player right now." }, 403);
        if ((mine.b || {})[peer]) return json({ error: "blocked", message: "Unblock this player first." }, 403);
        if (m.f[peer]) return done("friends");
        if (m.i[peer] || t.o[uid]) { // they already asked you, so this makes you friends
          if (Object.keys(m.f).length >= FR_MAXF) return json({ error: "limit", message: "Your friends list is full." }, 403);
          await frMake(sa, uid, name, peer, pname);
          await defer(notifyUser(sa, peer, { kind: "fr", title: name + " is now your friend", body: "You're friends on The Timmylist.", url: "#/friends", tag: "fr-" + uid }));
          return done("friends");
        }
        if (m.o[peer]) return done("sent");
        if (Object.keys(m.o).length >= FR_MAXO) return json({ error: "limit", message: "You have too many requests waiting. Cancel a few first." }, 403);
        if (Object.keys(t.i).length >= FR_MAXI) return json({ error: "limit", message: "That player has too many requests waiting right now." }, 403);
        if (Object.keys(m.f).length >= FR_MAXF) return json({ error: "limit", message: "Your friends list is full." }, 403);
        await fsSet(sa, "chatidx/" + uid, [[["fr", "o", peer], { n: pname, t: now }]]);
        await fsSet(sa, "chatidx/" + peer, [[["fr", "i", uid], { n: name, t: now }]]);
        await defer(notifyUser(sa, peer, { kind: "fr", title: name + " sent you a friend request", body: "Open The Timmylist to accept or decline.", url: "#/friends", tag: "fr-" + uid }));
        return done("sent");
      }
      if (a === "frAccept") {
        if (!m.i[peer]) return done(m.f[peer] ? "friends" : "none");
        if (Object.keys(m.f).length >= FR_MAXF) return json({ error: "limit", message: "Your friends list is full." }, 403);
        const pname = String(m.i[peer].n || "") || (await userName(sa, peer)) || "Player";
        await frMake(sa, uid, name, peer, pname);
        await defer(notifyUser(sa, peer, { kind: "fr", title: name + " accepted your friend request", body: "You're friends on The Timmylist.", url: "#/friends", tag: "fr-" + uid }));
        return done("friends");
      }
      if (a === "frDecline") {
        if (!m.i[peer]) return done("none");
        await fsSet(sa, "chatidx/" + uid, [[["fr", "i", peer], undefined]]);
        await fsSet(sa, "chatidx/" + peer, [[["fr", "o", uid], undefined]]);
        return done("none");
      }
      if (a === "frCancel") {
        if (!m.o[peer]) return done("none");
        await fsSet(sa, "chatidx/" + uid, [[["fr", "o", peer], undefined]]);
        await fsSet(sa, "chatidx/" + peer, [[["fr", "i", uid], undefined]]);
        return done("none");
      }
      if (!m.f[peer]) return done("none");
      await fsSet(sa, "chatidx/" + uid, [[["fr", "f", peer], undefined]]);   // frRemove
      await fsSet(sa, "chatidx/" + peer, [[["fr", "f", uid], undefined]]);
      return done("none");
    }

    // ---------- videos: upload, like, comment, delete ----------
    if (a === "clipNew") {
      if (await muteState(sa, uid)) return json({ error: "muted", message: "You're muted right now, so you can't upload." }, 403);
      if (!rate(uid, "clipnew", 8, 3600000)) return json({ error: "slow", message: "That's a lot of uploads. Try again in a bit." }, 429);
      const sz = Math.round(Number(body.sz)), ty = String(body.ty || "").toLowerCase().split(";")[0].trim();
      if (!(sz >= 1000 && sz <= CLIP_MAX) || !CLIP_TYPES[ty]) return json({ error: "bad request", message: "That video can't be uploaded. Use an MP4, MOV or WebM under " + Math.floor(CLIP_MAX / 1048576) + " MB." }, 400);
      const n = Math.ceil(sz / CLIP_CHUNK), idx = (await fsGet(sa, "chatidx/" + uid)) || {}, have = Object.assign({}, idx.cl || {});
      for (const k of Object.keys(have)) { // unfinished uploads older than an hour are cleaned up
        const e = have[k] || {};
        if (e.st !== "ok" && Date.now() - (e.t || 0) > 3600000) { try { await clipWipe(sa, k, { n: e.n }, uid); delete have[k]; } catch (x) {} }
      }
      if (Object.keys(have).length >= CLIP_KEEP) return json({ error: "limit", message: "You already have " + CLIP_KEEP + " videos uploaded. Delete one first.", clips: Object.keys(have).map((k) => ({ id: k, t: have[k].t || 0, sz: have[k].sz || 0, lv: have[k].lv || "", st: have[k].st || "up" })) }, 403);
      const id = mkClip(), dur = clampInt(body.dur, 0, 3600), w = clampInt(body.w, 0, 8000), h = clampInt(body.h, 0, 8000), lv = /^-?\d{1,10}$/.test(String(body.lv == null ? "" : body.lv)) ? String(body.lv) : "";
      const poster = okPoster(body.p) ? body.p : "", now = Date.now();
      await fsCommit(sa, [
        wrFull(sa, "clips/" + id, { o: uid, on: name, ts: now, n, sz, ty, st: "up", dur, w, h, lv, p: poster }),
        wrUpd(sa, "chatidx/" + uid, [[["cl", id], { t: now, sz, n, lv, st: "up" }]]),
      ]);
      return json({ ok: true, id, chunk: CLIP_CHUNK, n });
    }
    if (a === "clipPut") {
      const id = String(body.id || ""), i = Number(body.i), d = body.d;
      if (!okClip(id) || !Number.isInteger(i) || i < 0 || typeof d !== "string") return json({ error: "bad request" }, 400);
      if (!rate(uid, "clipput", 240, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const c = await fsGet(sa, "clips/" + id);
      if (!c || c.o !== uid) return json({ error: "gone", message: "That upload isn't here any more." }, 404);
      if (c.st !== "up") return json({ error: "done", message: "That upload is already finished." }, 409);
      if (i >= c.n) return json({ error: "bad request" }, 400);
      const last = c.sz - CLIP_CHUNK * (c.n - 1), expect = i < c.n - 1 ? CLIP_B64 : Math.ceil(last / 3) * 4;
      if (d.length !== expect || !/^[A-Za-z0-9+/]+={0,2}$/.test(d)) return json({ error: "bad request", message: "That piece of the video was damaged. Try again." }, 400);
      if (i === 0) { // a real video starts with a known marker
        const h = atob(d.slice(0, 24)), isMp4 = h.slice(4, 8) === "ftyp", isWebm = h.charCodeAt(0) === 0x1a && h.charCodeAt(1) === 0x45 && h.charCodeAt(2) === 0xdf && h.charCodeAt(3) === 0xa3;
        if (!isMp4 && !isWebm) return json({ error: "bad request", message: "That file isn't a video we can use. Try an MP4 or WebM." }, 400);
      }
      await fsCommit(sa, [wrFull(sa, "clipd/" + id + "_" + i, { d }), wrUpd(sa, "clips/" + id, [[["g", String(i)], true]])]);
      return json({ ok: true, i });
    }
    if (a === "clipDone") {
      const id = String(body.id || "");
      if (!okClip(id)) return json({ error: "bad request" }, 400);
      const c = await fsGet(sa, "clips/" + id);
      if (!c || c.o !== uid) return json({ error: "gone", message: "That upload isn't here any more." }, 404);
      if (c.st === "ok") return json({ ok: true, id });
      const got = c.g || {}, missing = [];
      for (let i = 0; i < c.n; i++) if (!got[String(i)]) missing.push(i);
      if (missing.length) return json({ error: "incomplete", message: "Some of the video didn't arrive.", missing: missing.slice(0, 80) }, 409);
      await fsCommit(sa, [wrUpd(sa, "clips/" + id, [[["st"], "ok"], [["g"], undefined]]), wrUpd(sa, "chatidx/" + uid, [[["cl", id, "st"], "ok"]]), wrUpd(sa, CLIPIDX, [[["e", id], idxEnt(c)]])]);
      CLC.t = 0;
      return json({ ok: true, id });
    }
    if (a === "clipMine") {
      const idx = (await fsGet(sa, "chatidx/" + uid)) || {}, cl = idx.cl || {};
      return json({ ok: true, max: CLIP_KEEP, clips: Object.keys(cl).map((k) => ({ id: k, t: cl[k].t || 0, sz: cl[k].sz || 0, lv: cl[k].lv || "", st: cl[k].st || "up" })).sort((x, y) => y.t - x.t) });
    }
    if (a === "clipDel") {
      const id = String(body.id || "");
      if (!okClip(id)) return json({ error: "bad request" }, 400);
      if (!rate(uid, "clipdel", 20, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const c = await fsGet(sa, "clips/" + id);
      if (!c) { await fsSet(sa, "chatidx/" + uid, [[["cl", id], undefined]]); return json({ ok: true }); }
      if (c.o !== uid && !admin) return json({ error: "forbidden", message: "That's not your video." }, 403);
      await clipWipe(sa, id, c, c.o);
      if (c.o !== uid) await modLog(sa, name, "clip deleted", c.on, id);
      return json({ ok: true });
    }
    if (a === "clipLike") {
      const id = String(body.id || "");
      if (!okClip(id)) return json({ error: "bad request" }, 400);
      if (!rate(uid, "cliplike", 40, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const c = await fsGet(sa, "clips/" + id);
      if (!c || c.st !== "ok") return json({ error: "gone", message: "That video isn't here any more." }, 404);
      const on = !!body.on, was = !!(c.l && c.l[uid]);
      const nl = clipLikes(c) + (on && !was ? 1 : 0) - (!on && was ? 1 : 0);
      if (on !== was) { await fsSet(sa, "clips/" + id, [[["l", uid], on ? 1 : undefined]]); await clipIdxPut(sa, id, c, { k: nl }); }
      return json({ ok: true, liked: on, likes: nl });
    }
    if (a === "clipCm") {
      const id = String(body.id || ""), text = cleanText(body.text).slice(0, 300);
      if (!okClip(id) || !text) return json({ error: "bad request", message: "Write something first." }, 400);
      if (await muteState(sa, uid)) return json({ error: "muted", message: "You're muted right now, so you can't comment." }, 403);
      if (!rate(uid, "clipcm", 8, 60000) || !rate(uid, "clipcmh", 40, 3600000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const c = await fsGet(sa, "clips/" + id);
      if (!c || c.st !== "ok") return json({ error: "gone", message: "That video isn't here any more." }, 404);
      const have = await fsList(sa, "clips/" + id + "/c", CLIP_CMS + 1);
      if (have.length >= CLIP_CMS) return json({ error: "limit", message: "This video has reached its comment limit." }, 403);
      let r = "", parent = "";
      if (body.r) { // a reply always hangs off a top-level comment
        const pm = have.find((m) => m._id === String(body.r));
        if (!pm) return json({ error: "gone", message: "That comment is gone, so it can't be replied to." }, 404);
        r = pm.r || pm._id; parent = pm.u || "";
      }
      const cid = mkId(), ts = Date.now();
      await fsSet(sa, "clips/" + id + "/c/" + cid, [[["u"], uid], [["n"], name], [["t"], text], [["ts"], ts]].concat(r ? [[["r"], r]] : []));
      c.cn = have.length + 1; await fsSet(sa, "clips/" + id, [[["cn"], c.cn]]); await clipIdxPut(sa, id, c);
      await defer(cmNotify(sa, { uid, name, text, url: "#/clip/" + id, tag: id, parent, owner: c.o }));
      return json({ ok: true, cm: { id: cid, name, t: text, ts, r, own: true, can: true } });
    }
    if (a === "clipCmDel") {
      const id = String(body.id || ""), cid = String(body.cid || "");
      if (!okClip(id) || !okId(cid)) return json({ error: "bad request" }, 400);
      const c = await fsGet(sa, "clips/" + id), m = await fsGet(sa, "clips/" + id + "/c/" + cid);
      if (!c || !m) return json({ ok: true });
      if (m.u !== uid && c.o !== uid && !admin) return json({ error: "forbidden", message: "You can't delete that comment." }, 403);
      try { await thrDrop(sa, id, cid, c); } catch (e) { await fsDelete(sa, "clips/" + id + "/c/" + cid); }
      if (m.u !== uid && admin && c.o !== uid) await modLog(sa, name, "comment deleted", m.n, id);
      return json({ ok: true });
    }
    // ---------- comments on a level's page ----------
    if (a === "lvcPost" || a === "lvcDel") {
      const lv = String(body.lv == null ? "" : body.lv), id = "L" + lv;
      if (!/^-?\d{1,10}$/.test(lv)) return json({ error: "bad request" }, 400);
      const th = thrOf(id);
      if (a === "lvcDel") {
        const cid = String(body.cid || ""); if (!okId(cid)) return json({ error: "bad request" }, 400);
        const m = await fsGet(sa, th.coll + "/" + cid); if (!m) return json({ ok: true });
        if (m.u !== uid && !admin) return json({ error: "forbidden", message: "You can't delete that comment." }, 403);
        await thrDrop(sa, id, cid, null);
        if (m.u !== uid && admin) await modLog(sa, name, "comment deleted", m.n, "level " + lv);
        return json({ ok: true });
      }
      const text = cleanText(body.text).slice(0, 300);
      if (!text) return json({ error: "bad request", message: "Write something first." }, 400);
      if (await muteState(sa, uid)) return json({ error: "muted", message: "You're muted right now, so you can't comment." }, 403);
      if (!rate(uid, "clipcm", 8, 60000) || !rate(uid, "clipcmh", 40, 3600000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const have = await fsList(sa, th.coll, CLIP_CMS + 1);
      if (have.length >= CLIP_CMS) return json({ error: "limit", message: "This level's page has reached its comment limit." }, 403);
      let r = "", parent = "";
      if (body.r) {
        const pm = have.find((m) => m._id === String(body.r));
        if (!pm) return json({ error: "gone", message: "That comment is gone, so it can't be replied to." }, 404);
        r = pm.r || pm._id; parent = pm.u || "";
      }
      const cid = mkId(), ts = Date.now();
      await fsSet(sa, th.coll + "/" + cid, [[["u"], uid], [["n"], name], [["t"], text], [["ts"], ts]].concat(r ? [[["r"], r]] : []));
      await fsSet(sa, th.par, [[["cn"], have.length + 1], [["ts"], ts]]);
      await defer(cmNotify(sa, { uid, name, text, url: "#/level/" + lv, tag: "L" + lv, parent, owner: "" }));
      return json({ ok: true, cm: { id: cid, name, t: text, ts, r, own: true, can: true } });
    }
    if (a === "clipReport") {
      const id = String(body.id || ""), cm = body.cm ? String(body.cm) : "";
      if (!okThr(id) || (cm && !okId(cm)) || (!cm && id[0] === "L")) return json({ error: "bad request" }, 400);
      if (!rate(uid, "cliprep", 6, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const c = id[0] === "L" ? { on: "", o: "", lv: id.slice(1) } : await fsGet(sa, "clips/" + id);
      if (!c || (id[0] !== "L" && c.st !== "ok")) return json({ error: "gone", message: "That video isn't here any more." }, 404);
      let m = null;
      if (cm) { m = await fsGet(sa, thrOf(id).coll + "/" + cm); if (!m) return json({ error: "gone", message: "That comment is gone." }, 404); }
      if ((cm ? m.u : c.o) === uid) return json({ error: "self", message: cm ? "That's your own comment." : "That's your own video." }, 400);
      let why = String(body.why || ""), note = oneLine(body.note, 140);
      if (!Object.prototype.hasOwnProperty.call(REP_WHY, why)) { if (!note) note = oneLine(why, 140); why = "other"; }
      const rid = id + "__" + (cm || "clip"), prev = await fsGet(sa, "clipreports/" + rid), rs = (prev && prev.rs) || {};
      const ents = [[["cid"], id], [["cm"], cm], [["ts"], Date.now()], [["owner"], cm ? String(m.n || "") : String(c.on || "")], [["ou"], cm ? String(m.u || "") : String(c.o || "")], [["text"], cm ? String(m.t || "").slice(0, 300) : ""], [["lv"], String(c.lv || "")]];
      if (!prev || !prev.by) ents.push([["by"], uid], [["byName"], name], [["why"], REP_WHY[why] + (note ? ": " + note : "")]);
      if (rs[uid] || Object.keys(rs).length < REP_MAXRS) ents.push([["rs", uid], { w: why, n: note, nm: name, t: Date.now() }]);
      ents.push([["n"], Object.keys(Object.assign({}, rs, { [uid]: 1 })).length]);
      await fsSet(sa, "clipreports/" + rid, ents);
      if (!prev && rate("all", "clreppush", 20, 60000)) await defer(notifyAdmins(sa, { kind: "rep", title: cm ? "Reported comment" : "Reported video", body: name + " reported " + (cm ? String(m.n || "a player") + "'s comment" : String(c.on || "a player") + "'s video") + ": " + REP_WHY[why], url: "?open=admin:chat", tag: "rep" }, uid));
      return json({ ok: true });
    }

    // ---------- group chats ----------
    if (a === "grpCreate" || a === "grpInfo" || a === "grpAdd" || a === "grpLeave" || a === "grpKick" || a === "grpRename" || a === "grpDelete") {
      if (a === "grpCreate") {
        if (!cfg.chat) return json({ error: "off", message: "Chat is turned off right now." }, 403);
        if (await muteState(sa, uid)) return json({ error: "muted", message: "You're muted, so you can't start a group right now." }, 403);
        if (!rate(uid, "grpchk", 30, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
        const mine = (await fsGet(sa, "chatidx/" + uid)) || {};
        if (Object.keys(mine.g || {}).length >= GRP_MAXG) return json({ error: "full", message: "You're in too many groups. Leave one first." }, 403);
        const others = await grpResolve(sa, uid, body, []);
        if (!others.length) return json({ error: "bad request", message: "Pick at least one other player." }, 400);
        if (others.length + 1 > GRP_MAXM) return json({ error: "bad request", message: "A group can have up to " + GRP_MAXM + " people." }, 400);
        if (!rate(uid, "grpnew", 3, 600000)) return json({ error: "slow", message: "You've made a few groups just now. Try again in a few minutes." }, 429);
        const gid = mkGid(), ts = Date.now(), mem = { [uid]: { n: name, t: ts } };
        others.forEach((o, i) => { mem[o.uid] = { n: o.name, t: ts + i + 1 }; });
        const gname = oneLine(body.name, 30) || others.map((o) => o.name).join(", ").slice(0, 30) || "Group chat";
        await fsSet(sa, "chatgroups/" + gid, [[["name"], gname], [["owner"], uid], [["mem"], mem], [["ts"], ts]]);
        await grpSay(sa, gid, gname, mem, uid, name, name + " created the group");
        await defer(Promise.all(others.map((o) => notifyUser(sa, o.uid, { kind: "dm", title: gname, body: name + " added you to the group", url: "?open=grp:" + gid, tag: "grp-" + gid }))));
        return json({ ok: true, group: grpPub({ id: gid, name: gname, owner: uid, mem }) });
      }
      const g = await grpFor(sa, uid, body.group), gid = g.id, owner = g.owner === uid;
      if (a === "grpInfo") return json({ ok: true, group: grpPub(g) });
      if (a !== "grpLeave" && a !== "grpDelete") {
        if (!cfg.chat) return json({ error: "off", message: "Chat is turned off right now." }, 403);
        if (await muteState(sa, uid)) return json({ error: "muted", message: "You're muted right now." }, 403);
      }
      if (!rate(uid, "grpedit", 20, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      if (a === "grpAdd") {
        const add = await grpResolve(sa, uid, body, Object.keys(g.mem));
        if (!add.length) return json({ error: "bad request", message: "They're already in this group." }, 400);
        if (Object.keys(g.mem).length + add.length > GRP_MAXM) return json({ error: "bad request", message: "A group can have up to " + GRP_MAXM + " people." }, 400);
        const ts = Date.now(), mem = Object.assign({}, g.mem);
        add.forEach((o, i) => { mem[o.uid] = { n: o.name, t: ts + i }; });
        await fsSet(sa, "chatgroups/" + gid, add.map((o) => [["mem", o.uid], mem[o.uid]]));
        await grpSay(sa, gid, g.name, mem, uid, name, name + " added " + add.map((o) => o.name).join(", "));
        await defer(Promise.all(add.map((o) => notifyUser(sa, o.uid, { kind: "dm", title: g.name, body: name + " added you to the group", url: "?open=grp:" + gid, tag: "grp-" + gid }))));
        return json({ ok: true, group: grpPub(Object.assign({}, g, { mem })) });
      }
      if (a === "grpLeave") {
        const mem = Object.assign({}, g.mem); delete mem[uid];
        const rest = Object.keys(mem);
        await fsSet(sa, "chatidx/" + uid, [[["g", gid], undefined]]);
        if (!rest.length) { await fsDelete(sa, "chatgroups/" + gid); await defer(wipeRoom(sa, "grp_" + gid)); return json({ ok: true, gone: true }); }
        const ents = [[["mem", uid], undefined]]; let said = name + " left the group";
        if (owner) { const nx = grpOrder({ mem })[0]; ents.push([["owner"], nx]); said += ". " + (mem[nx].n || "Someone") + " is now the owner"; }
        await fsSet(sa, "chatgroups/" + gid, ents);
        await grpSay(sa, gid, g.name, mem, uid, name, said);
        return json({ ok: true });
      }
      if (a === "grpKick") {
        const t = String(body.uid || "");
        if (!owner) return json({ error: "admin", message: "Only the group's owner can remove people." }, 403);
        if (!okUid(t) || t === uid || !g.mem[t]) return json({ error: "bad request", message: "They aren't in this group." }, 400);
        const mem = Object.assign({}, g.mem), tn = (mem[t] && mem[t].n) || "Someone"; delete mem[t];
        await fsSet(sa, "chatgroups/" + gid, [[["mem", t], undefined]]);
        await fsSet(sa, "chatidx/" + t, [[["g", gid], undefined]]);
        await grpSay(sa, gid, g.name, mem, uid, name, name + " removed " + tn);
        return json({ ok: true, group: grpPub(Object.assign({}, g, { mem })) });
      }
      if (a === "grpRename") {
        if (!owner) return json({ error: "admin", message: "Only the group's owner can rename it." }, 403);
        const nn = oneLine(body.name, 30);
        if (!nn) return json({ error: "bad request", message: "Give the group a name." }, 400);
        if (nn === g.name) return json({ ok: true, group: grpPub(g) });
        await fsSet(sa, "chatgroups/" + gid, [[["name"], nn]]);
        await grpSay(sa, gid, nn, g.mem, uid, name, name + " renamed the group to \u201c" + nn + "\u201d");
        return json({ ok: true, group: grpPub(Object.assign({}, g, { name: nn })) });
      }
      if (a === "grpDelete") {
        if (!owner) return json({ error: "admin", message: "Only the group's owner can delete it." }, 403);
        await fsDelete(sa, "chatgroups/" + gid);
        await Promise.all(Object.keys(g.mem).map((u) => fsSet(sa, "chatidx/" + u, [[["g", gid], undefined]])));
        await defer(wipeRoom(sa, "grp_" + gid));
        return json({ ok: true, gone: true });
      }
    }

    // ---------- voice calls (signalling only; the audio goes player to player over WebRTC) ----------
    if (a === "gcInfo" || a === "gcJoin" || a === "gcSig" || a === "gcPoll" || a === "gcLeave" || a === "gcKick") {
      if (!cfg.chat && !admin) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      if (!rate(uid, "gcany", 240, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      // v318: a call can belong to a group chat, or to a room everyone can see (the Timmylist Room, a level chat, a clan chat)
      let g;
      if (body.room != null && body.room !== "") {
        const rk = String(body.room);
        if (!/^(main|lv_-?\d{1,12}|clan_[a-z0-9-]{1,40})$/.test(rk)) return json({ error: "bad request" }, 400);
        if (rk.startsWith("clan_") && !admin) { const mine = await clanOfName(sa, name); if (!mine || "clan_" + mine.id !== rk) return json({ error: "clan", message: "Only members of this clan can join its calls." }, 403); }
        g = { id: "r_" + rk, room: rk, name: rk === "main" ? "Timmylist Room" : "", mem: null };
      } else g = await grpFor(sa, uid, body.group);
      const gid = g.id, gk = "gcalls/" + gid, now = Date.now(), isMem = (u) => !g.mem || !!g.mem[u];
      if (a === "gcInfo") { const c = GCI.get(gid); if (c && c.t > now) return json(Object.assign({}, c.v, { me: c.v.uids.indexOf(uid) >= 0, uids: undefined })); }
      const d = await fsGet(sa, gk), cur = {}, dp = (d && d.p) || {};
      for (const u of Object.keys(dp)) if (isMem(u) && dp[u] && dp[u].j && dp[u].t > now - GC_STALE) cur[u] = dp[u];
      const pub = (o) => Object.keys(o).map((u) => ({ uid: u, name: (g.mem && g.mem[u] && g.mem[u].n) || String(o[u].n || ""), j: Number(o[u].j) || 0 })).sort((x, y) => x.j - y.j || (x.uid < y.uid ? -1 : 1));
      const hostOf = () => { const l = pub(cur); return l.length ? l[0].uid : ""; };
      // members see "call going on" in their chat list (refreshed once a minute by the host while the call runs)
      const markRows = async (n) => { if (!g.mem) return; const v = n > 0 ? { n, t: now } : undefined; await Promise.all(Object.keys(g.mem).map((u) => fsSet(sa, "chatidx/" + u, [[["g", gid, "cn"], v]]).catch(() => {}))); };
      const inCall = async (u, on) => { const k = String(u), last = ICW.get(k) || 0; if (on && now - last < 60000) return; if (!on && !last) return; ICW.set(k, on ? now : 0); if (ICW.size > 2000) ICW.clear(); try { await fsSet(sa, "presence/" + u, [[["ic"], on ? now : undefined]]); presPatch(u, { ic: on ? now : undefined }); } catch (e) {} };
      if (a === "gcInfo") { const v = { ok: true, n: Object.keys(cur).length, names: pub(cur).map((x) => x.name).filter(Boolean), uids: Object.keys(cur), st: Object.keys(cur).length && d.st ? Number(d.st) : 0, max: GC_MAX, host: hostOf() }; GCI.set(gid, { t: now + 10000, v }); if (GCI.size > 500) GCI.clear(); return json(Object.assign({}, v, { me: !!cur[uid], uids: undefined })); }
      GCI.delete(gid);
      if (a === "gcKick") {
        const to = String(body.to || "");
        if (!cur[uid] || !cur[to] || to === uid) return json({ error: "bad request" }, 400);
        if (await isOwnerUid(sa, to)) return json({ error: "owner", message: "You can't remove the owner from a call." }, 403);
        if (!admin && hostOf() !== uid) return json({ error: "host", message: "Only the person who started the call can remove people." }, 403);
        await fsSet(sa, gk, [[["p", to], undefined], [["kb", to], now + 60000]]);
        try { await fsDelete(sa, "gcsig/" + gid + "_" + to); } catch (e) {}
        await inCall(to, false);
        return json({ ok: true });
      }
      if (a === "gcJoin") {
        const mu = await muteState(sa, uid);
        if (mu) return json({ error: "muted", message: "You're muted, so you can't join a call right now." }, 403);
        if (d && d.kb && Number(d.kb[uid]) > now) return json({ error: "removed", message: "You were removed from this call. Try again in a minute." }, 403);
        if (!rate(uid, "gcj", 12, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
        if (!cur[uid] && Object.keys(cur).length >= GC_MAX) return json({ error: "full", message: "The call is full (" + GC_MAX + " people)." }, 409);
        const first = !Object.keys(cur).length, w = [[["p", uid], { n: name, t: now, j: (cur[uid] && body.re) ? Number(cur[uid].j) || now : now }]];
        for (const u of Object.keys(dp)) if (!cur[u] && u !== uid) w.push([["p", u], undefined]);
        if (first) { w.push([["st"], now]); w.push([["ct"], now]); }
        await fsSet(sa, gk, w);
        await inCall(uid, true);
        await defer(markRows(Object.keys(cur).length + (cur[uid] ? 0 : 1)));
        await fsSet(sa, "gcsig/" + gid + "_" + uid, [[["o"], undefined], [["a"], undefined]]);
        for (const u of Object.keys(cur)) { if (u !== uid) await fsSet(sa, "gcsig/" + gid + "_" + u, [[["o", uid], undefined], [["a", uid], undefined]]); }   // nothing left over from an earlier visit
        if (first && g.mem) {
          await grpSay(sa, gid, g.name, g.mem, uid, name, name + " started a voice call");
          await defer(Promise.all(Object.keys(g.mem).filter((u) => u !== uid).map((u) => notifyUser(sa, u, { kind: "dm", title: g.name, body: name + " started a voice call", url: "?open=grp:" + gid, tag: "gc-" + gid }))));
        }
        const peers = pub(cur).filter((x) => x.uid !== uid);
        return json({ ok: true, me: uid, peers, max: GC_MAX });
      }
      if (a === "gcPoll") {
        if (!cur[uid]) return json({ ok: true, in: false, parts: pub(cur), kicked: !!(d && d.kb && Number(d.kb[uid]) > now) });
        if (now - (Number(cur[uid].t) || 0) > 6000) { await fsSet(sa, gk, [[["p", uid, "t"], now]]); await inCall(uid, true); }   // a beat every few seconds is plenty (people count as gone after 20 s)
        if (hostOf() === uid && now - (Number(d.ct) || 0) > 180000) { await fsSet(sa, gk, [[["ct"], now]]); await defer(markRows(Object.keys(cur).length)); }
        const sg = (await fsGet(sa, "gcsig/" + gid + "_" + uid)) || {};
        return json({ ok: true, in: true, parts: pub(cur), o: sg.o || {}, a: sg.a || {}, host: hostOf() });
      }
      if (a === "gcSig") {
        const to = String(body.to || ""), k = body.k;
        if (!cur[uid] || !cur[to] || to === uid || (k !== "o" && k !== "a") || !okSdp(body.sdp)) return json({ error: "bad request" }, 400);
        await fsSet(sa, "gcsig/" + gid + "_" + to, [[[k, uid], { s: body.sdp, ts: now }]]);
        return json({ ok: true });
      }
      // gcLeave
      if (!cur[uid]) return json({ ok: true });
      const rest = Object.keys(cur).filter((u) => u !== uid), w = [[["p", uid], undefined]];
      if (!rest.length) w.push([["st"], undefined]);
      await fsSet(sa, gk, w);
      await inCall(uid, false);
      await defer(markRows(rest.length));
      try { await fsDelete(sa, "gcsig/" + gid + "_" + uid); } catch (e) {}
      for (const u of rest) await fsSet(sa, "gcsig/" + gid + "_" + u, [[["o", uid], undefined], [["a", uid], undefined]]);
      if (!rest.length && g.mem) { const dur = d && d.st ? Math.max(0, Math.round((now - Number(d.st)) / 1000)) : 0; await grpSay(sa, gid, g.name, g.mem, uid, name, "Voice call ended" + (dur ? " · " + mmss(dur) : "")); }
      return json({ ok: true });
    }
    if (a === "callStart") {
      if (!cfg.chat) return json({ error: "off", message: "Chat is turned off right now." }, 403);
      if (await muteState(sa, uid)) return json({ error: "muted", message: "You're muted, so you can't call right now." }, 403);
      const peer = String(body.peer || "");
      if (!okUid(peer) || peer === uid) return json({ error: "bad request" }, 400);
      if (!okSdp(body.offer)) return json({ error: "bad request", message: "Couldn't start the call." }, 400);
      if (!rate(uid, "call", 4, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const pn = await userName(sa, peer);
      if (!pn) return json({ error: "nouser", message: "No player with that name." }, 404);
      const theirs = (await fsGet(sa, "chatidx/" + peer)) || {}, mine = (await fsGet(sa, "chatidx/" + uid)) || {};
      if ((theirs.b && theirs.b[uid]) || (mine.b && mine.b[peer])) return json({ error: "blocked", message: "You can't call this player." }, 403);
      if (theirs.call && theirs.call.ts > Date.now() - CALLTTL) return json({ error: "busy", message: pn + " is getting another call." }, 409);
      const id = mkId(), ts = Date.now();
      await fsSet(sa, "calls/" + id, [[["from"], uid], [["to"], peer], [["fromName"], name], [["toName"], pn], [["offer"], body.offer], [["state"], "ring"], [["ts"], ts]]);
      await fsSet(sa, "chatidx/" + peer, [[["call"], { id, from: uid, name, ts }]]);
      await defer(notifyUser(sa, peer, { kind: "call", title: name + " is calling you", body: "Incoming voice call. Tap to answer.", url: "?open=call:" + id, tag: "call-" + uid }));
      return json({ ok: true, id });
    }
    if (a === "callGet" || a === "callAnswer" || a === "callEnd") {
      if (!okId(body.id)) return json({ error: "bad request" }, 400);
      const c = await fsGet(sa, "calls/" + body.id);
      if (!c) return json({ ok: true, state: "ended", reason: "gone" });
      if (c.from !== uid && c.to !== uid) return json({ error: "admin", message: "That isn't your call." }, 403);
      const stale = c.state === "ring" && Date.now() - c.ts > CALLTTL + 15000;
      if (a === "callGet") return json({ ok: true, state: stale ? "ended" : c.state, reason: stale ? "missed" : c.reason || "", offer: c.to === uid && c.state === "ring" ? c.offer : undefined, answer: c.from === uid ? c.answer : undefined, from: c.from, fromName: c.fromName, to: c.to, toName: c.toName });
      if (a === "callAnswer") {
        if (c.to !== uid || c.state !== "ring" || stale) return json({ error: "gone", message: "They hung up before you answered." }, 409);
        if (!okSdp(body.answer)) return json({ error: "bad request" }, 400);
        await fsSet(sa, "calls/" + body.id, [[["answer"], body.answer], [["state"], "active"], [["at"], Date.now()]]);
        await fsSet(sa, "chatidx/" + uid, [[["call"], undefined]]);
        return json({ ok: true });
      }
      if (c.state === "ended") { await fsDelete(sa, "calls/" + body.id); return json({ ok: true }); }
      const wasRing = c.state === "ring", callee = c.to === uid;
      let reason = ["ended", "declined", "failed", "missed"].includes(body.reason) ? body.reason : "ended";
      if (wasRing && !callee) reason = "missed"; else if (wasRing && callee && reason !== "missed") reason = "declined";
      const dur = reason === "ended" ? Math.min(Math.max(Math.round(Number(body.dur) || 0), 0), 86400) : 0;
      await fsSet(sa, "calls/" + body.id, [[["state"], "ended"], [["reason"], reason]]);
      if (wasRing) await fsSet(sa, "chatidx/" + c.to, [[["call"], undefined]]);
      const text = reason === "ended" ? (dur > 0 ? "Voice call · " + mmss(dur) : "Voice call") : reason === "missed" ? "Missed call" : reason === "declined" ? "Call declined" : "Call couldn't connect", ts = Date.now();
      const room = dmKey(c.from, c.to);
      await fsSet(sa, "chat/" + room + "/m/" + mkId(), [[["k"], "call"], [["from"], c.from], [["name"], c.fromName || ""], [["text"], text], [["dur"], dur], [["ts"], ts]]);
      await fsSet(sa, "chatidx/" + c.from, [[["c", c.to], { name: c.toName || "", ts, last: text, from: c.from }]]);
      await fsSet(sa, "chatidx/" + c.to, [[["c", c.from], { name: c.fromName || "", ts, last: text, from: c.from }]]);
      return json({ ok: true });
    }

    if (a === "ctlStop") {
      const idx = (await fsGet(sa, "chatidx/" + uid)) || {};
      if (idx.ctl) {
        await fsSet(sa, "chatidx/" + uid, [[["ctl"], undefined]]); await fsSet(sa, "presence/" + uid, [[["ctl"], undefined]]);
        if (idx.ctl.id) await fsSet(sa, "ctllog/" + idx.ctl.id, [[["end"], Date.now()], [["endBy"], "player"]]);
      }
      return json({ ok: true });
    }

    // ---------- a player's own record submissions (waiting / accepted / declined) ----------
    // ---------- v493: AREDL's "Edit Submission" - change a submission; a reviewed one goes back into the queue as pending ----------
    if (a === "subUpdate") {
      if (!rate(uid, "subupd", 12, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      if (!okPid(body.id)) return json({ error: "bad request" }, 400);
      const video = okVideo(body.video);
      if (!video) return json({ error: "bad request", message: "Enter a valid completion link." }, 400);
      const dev = oneLine(body.dev, 30), mod = oneLine(body.mod, 40), cid = String(body.cid || "").replace(/\D/g, "").slice(0, 12);
      const raw = /^https?:\/\//.test(String(body.raw || "")) ? String(body.raw).slice(0, 300) : "", notes = oneLine(body.notes, 300), ct = okTime(body.ct);
      if (!dev || !mod) return json({ error: "bad request", message: !dev ? "Select a device." : "Select a mod menu." }, 400);
      const pend = await fsGet(sa, "pending/" + body.id);
      if (pend) {
        if (String(pend.uid || "") !== uid) return json({ error: "forbidden", message: "That isn't your submission." }, 403);
        if (pend.lk) return json({ error: "locked", message: "The list team locked this submission, so it can't be edited." }, 403);
        await fsSet(sa, "pending/" + body.id, [[["video"], video], [["dev"], dev], [["mod"], mod], [["cid"], cid], [["raw"], raw], [["notes"], notes], [["ed"], Date.now()]].concat(ct ? [[["ct"], ct]] : []));
        return json({ ok: true, id: body.id, s: "pending" });
      }
      const ru = (await fsGet(sa, "recuser/" + uid)) || {}, rec = ru.d && ru.d[body.id];
      if (!rec) return json({ error: "gone", message: "That submission can't be found any more." }, 404);
      const nid = "p" + Date.now().toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join("");
      await fsSet(sa, "pending/" + nid, [[["lvl"], Number(rec.lvl)], [["user"], String(rec.u || name).slice(0, 30)], [["video"], video], [["ts"], Date.now()], [["uid"], uid], [["by"], name], [["dev"], dev], [["mod"], mod], [["cid"], cid], [["raw"], raw], [["notes"], notes], [["prev"], body.id], [["prevS"], String(rec.s || "")], [["prevR"], String(rec.r || "")], [["prevT"], Number(rec.ts) || 0], [["prevSt"], Number(rec.sts) || 0], [["prevN"], oneLine(rec.n, 300)]].concat(ct || okTime(rec.ct) ? [[["ct"], ct || okTime(rec.ct)]] : []));
      await fsSet(sa, "recuser/" + uid, [[["d", body.id, "sup"], nid]]);
      return json({ ok: true, id: nid, s: "pending" });
    }
    // AREDL's notifications (bell): { id, type: Success|Failure|Info, kind, lvl, ln, who, clan, at }, newest first, after the last "Clear all"
    if (a === "bell") {
      if (!rate(uid, "bell", 40, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      if (body.clear) { await fsSet(sa, "bellnote/" + uid, [[["c"], Date.now()]]); return json({ ok: true, items: [] }); }
      const [ru, cd, bd] = await Promise.all([fsGet(sa, "recuser/" + uid), fsGet(sa, "clannote/" + uid), fsGet(sa, "bellnote/" + uid)]);
      const cut = Number((bd || {}).c) || 0, out = [];
      const d = (ru || {}).d || {};
      for (const id of Object.keys(d)) { const r = d[id]; if (r.s === "accepted" || r.s === "declined") out.push({ id: "r" + id, type: r.s === "accepted" ? "Success" : "Failure", kind: r.s, lvl: Number(r.lvl) || 0, ln: String(r.ln || ""), at: Number(r.ts) || 0 }); }
      const ce = (cd || {}).e || {};
      for (const id of Object.keys(ce)) out.push({ id: "c" + id, type: "Success", kind: "clan", lvl: Number(ce[id].lvl) || 0, ln: String(ce[id].ln || ""), who: String(ce[id].u || ""), at: Number(ce[id].ts) || 0 });
      const be = (bd || {}).e || {};
      for (const id of Object.keys(be)) { const n = be[id]; out.push({ id: "b" + id, type: n.k === "invacc" || n.k === "mergeok" ? "Success" : n.k === "mergeno" ? "Failure" : "Info", kind: n.k, lvl: Number(n.lvl) || 0, ln: "", who: String(n.w || ""), clan: String(n.cl || ""), at: Number(n.ts) || 0 }); }
      return json({ ok: true, items: out.filter((n) => n.at > cut).sort((x, y) => y.at - x.at).slice(0, 100) });
    }
    if (a === "myRecords") {
      if (!rate(uid, "myrec", 40, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const ru = (await fsGet(sa, "recuser/" + uid)) || {}, seen = Number(ru.seen) || 0;
      const done = Object.keys(ru.d || {}).filter((id) => !ru.d[id].sup).map((id) => Object.assign({ id }, ru.d[id]));
      // where each waiting submission is in the review queue (claimed / under consideration / under review), shown like AREDL's statuses
      const qq = body.lite ? {} : (((await fsGet(sa, "staff/queue")) || {}).q || {});
      const allPend = body.lite ? [] : (await fsList(sa, "pending", 400)).sort((x, y) => (Number(x.ts) || 0) - (Number(y.ts) || 0) || String(x._id).localeCompare(String(y._id)));
      // AREDL's queue box: where each waiting submission is, how many are waiting, and how many have raw footage
      const hasRaw = (p) => /^https?:\/\//.test(String(p.raw || ""));
      const sup = body.lite ? new Set() : await supporters(sa), pri = allPend.filter((p) => inPrio(sup, p)), reg = allPend.filter((p) => !inPrio(sup, p));
      const queue = { total: reg.length, raw: reg.filter(hasRaw).length, priority: pri.length, praw: pri.filter(hasRaw).length };
      const posOf = {}; for (const l of [pri, reg]) l.forEach((p, i) => { posOf[p._id] = i + 1; });
      const waiting = allPend.filter((p) => p.uid === uid && !(ru.d && ru.d[p._id])).map((p) => ({ id: p._id, lvl: Number(p.lvl), ln: "", u: String(p.user || "").slice(0, 30), v: okVideo(p.video), s: "pending", qs: ["claimed", "consider", "review", "copy"].includes((qq[p._id] || {}).s) ? qq[p._id].s : "", r: oneLine((qq[p._id] || {}).rn, 200), qt: Number((qq[p._id] || {}).at) || 0, ts: Number(p.ts) || 0, dev: oneLine(p.dev, 30), mod: oneLine(p.mod, 40), cid: String(p.cid || "").replace(/\D/g, "").slice(0, 12), raw: /^https?:\/\//.test(String(p.raw || "")) ? String(p.raw).slice(0, 300) : "", n: oneLine(p.notes, 300), ps: String(p.prevS || ""), pr: oneLine(p.prevR, 200), pt: Number(p.prevT) || 0, pst: Number(p.prevSt) || 0, pn: oneLine(p.prevN, 300), ed: Number(p.ed) || 0, qp: posOf[p._id] || 0, pq: inPrio(sup, p) ? 1 : 0, ct: okTime(p.ct), lk: p.lk ? 1 : 0 }));
      const unseen = done.filter((i) => (i.ts || 0) > seen).length;
      if (body.mark) await fsSet(sa, "recuser/" + uid, [[["seen"], Date.now()]]);
      const items = done.concat(waiting).sort((x, y) => (y.ts || 0) - (x.ts || 0)).slice(0, REC_KEEP);
      let clan = [];
      try { const cd = (await fsGet(sa, "clannote/" + uid)) || {}, ce = cd.e || {}; clan = Object.keys(ce).map((k) => ({ id: k, lvl: Number(ce[k].lvl), ln: String(ce[k].ln || ""), u: String(ce[k].u || ""), ts: Number(ce[k].ts) || 0, s: "clan" })).sort((x, y) => y.ts - x.ts).slice(0, CLANNOTE_KEEP); } catch (e) {}
      const cunseen = clan.filter((i) => i.ts > seen).length;
      return json({ ok: true, items, clan, queue, unseen: body.mark ? 0 : unseen + cunseen });
    }

    // ---------- push alerts (every signed-in player) ----------
    if (a === "pushKey") return json({ ok: true, key: (await vapid(sa)).pub });
    if (a === "pushState") {
      const d = (await fsGet(sa, "push/" + uid)) || {}, ep = typeof body.endpoint === "string" ? body.endpoint : "";
      const nm = {}; for (const k in (d.nm || {})) if (d.nm[k] > Date.now()) nm[k] = d.nm[k];
      return json({ ok: true, devices: Object.keys(d.s || {}).length, here: !!(ep && d.s && d.s[await subId(ep)]), k: pushPrefs(d), admin, nm, qh: d.qh && d.qh.on ? { on: true, s: d.qh.s | 0, e: d.qh.e | 0, c: !!d.qh.c } : null });
    }
    if (a === "pushSub") {
      if (!rate(uid, "psub", 20, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const s = body.sub || {}, e = s.endpoint, kk = s.keys || {};
      let pk, au; try { pk = b64uBytes(String(kk.p256dh || "")); au = b64uBytes(String(kk.auth || "")); } catch (x) { pk = null; }
      if (!okEndpoint(e) || !pk || pk.length !== 65 || pk[0] !== 4 || !au || au.length !== 16) return json({ error: "bad request", message: "That device can't be used for alerts." }, 400);
      const id = await subId(e), d = (await fsGet(sa, "push/" + uid)) || {}, ents = [[["s", id], { e, p: String(kk.p256dh), a: String(kk.auth), t: Date.now(), ua: oneLine(body.ua, 60) }]];
      const old = Object.keys(d.s || {}).filter((k) => k !== id).sort((x, y) => ((d.s[x] || {}).t || 0) - ((d.s[y] || {}).t || 0));
      for (const k of old.slice(0, Math.max(0, old.length + 1 - PUSH_MAXDEV))) ents.push([["s", k], undefined]);
      if (!d.k) ents.push([["k"], { dm: true, men: true, rec: true, rep: true, fr: true, cl: true, call: true }]);
      await fsSet(sa, "push/" + uid, ents);
      return json({ ok: true, k: pushPrefs(d) });
    }
    if (a === "pushOff") {
      const d = (await fsGet(sa, "push/" + uid)) || {}, ep = typeof body.endpoint === "string" ? body.endpoint : "";
      const ids = ep ? [await subId(ep)] : Object.keys(d.s || {});
      if (ids.length) await fsSet(sa, "push/" + uid, ids.map((id) => [["s", id], undefined]));
      return json({ ok: true });
    }
    if (a === "pushPrefs") {
      const k = body.k && typeof body.k === "object" ? body.k : {}, ents = [];
      for (const kind of ["dm", "men", "rec", "rep", "fr", "cl", "call"]) if (typeof k[kind] === "boolean") ents.push([["k", kind], k[kind]]);
      if (ents.length) await fsSet(sa, "push/" + uid, ents);
      return json({ ok: true, k: pushPrefs(Object.assign({}, (await fsGet(sa, "push/" + uid)) || {})) });
    }
    if (a === "pushTest") {
      if (!rate(uid, "ptest", 3, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const n = await notifyUser(sa, uid, { kind: "test", title: "Alerts are on", body: "This is a test from The Timmylist. You'll see messages and record decisions like this one.", url: "#/", tag: "test" });
      return json({ ok: true, sent: n });
    }

    // ---------- v274: live status, mute appeals, moderator mutes ----------
    if (a === "stSet") {
      if (!rate(uid, "st", 12, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const t = modText(oneLine(body.t, 60)), lv = /^\d{1,12}$/.test(String(body.lv || "")) ? String(body.lv) : "";
      const onlyP = body.t === undefined && body.lv === undefined && body.p !== undefined;
      const ent = onlyP ? [[["n"], name]] : [[["t"], t], [["lv"], lv], [["ts"], Date.now()], [["n"], name]];
      if (body.p !== undefined) ent.push([["p"], ["dnd", "idle", "inv"].includes(String(body.p)) ? String(body.p) : ""]);
      await fsSet(sa, "status/" + uid, ent); STC.delete(uid);
      const d = (await fsGet(sa, "status/" + uid)) || {};
      STC.delete(uid);
      return json({ ok: true, st: d.t || d.lv ? { t: String(d.t || ""), lv: String(d.lv || ""), ts: d.ts } : null, p: d.p || "" });
    }
    if (a === "stGet") {
      const ids = (Array.isArray(body.uids) ? body.uids : []).map(String).filter(okUid).slice(0, 40), out = {};
      const pr = await presenceList(sa);
      await Promise.all(ids.map(async (u) => { const d = await fsGet(sa, "status/" + u), o = presOf(d, pr.find((x) => x._id === u), u === uid); if (o) out[u] = o; }));
      return json({ ok: true, st: out });
    }
    if (a === "mergeReq") {
      if (!rate(uid, "merge", 4, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const target = oneLine(body.target, 40);
      if (!target) return json({ error: "bad request", message: "Pick the player to merge with." }, 400);
      { const tu = await uidOf(sa, target), td = tu ? await fsGet(sa, "users/" + tu) : null; if (td && String(td.username || "").toLowerCase() === target.toLowerCase()) return json({ error: "account", message: "This account isn't a placeholder." }, 409); }
      if (target.toLowerCase() === String(name).toLowerCase()) return json({ error: "self", message: "That is already your name." }, 400);
      const prev = await fsGet(sa, "mergereq/" + uid);
      await fsSet(sa, "mergereq/" + uid, [[["uid"], uid], [["name"], name], [["target"], target], [["ts"], Date.now()], [["up"], Date.now()], [["st"], "pending"], [["by"], undefined], [["bn"], undefined]]);
      if (!prev || prev.target !== target) await defer(notifyAdmins(sa, { kind: "rep", title: "New merge request", body: name + " wants to be merged with " + target, url: "#/staff", tag: "merge" }, uid));
      return json({ ok: true, target });
    }
    if (a === "mergeMine") {
      const d = await fsGet(sa, "mergereq/" + uid);
      return json({ ok: true, req: d ? { target: d.target || "", ts: d.ts || 0, st: d.st || "pending" } : null });
    }
    // ---------- the players AREDL's "Select User" windows offer: placeholders (merge requests) or players with an account (clan invites) ----------
    if (a === "userPick") {
      if (!rate(uid, "upick", 20, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const accs = (await fsList(sa, "users", 1500)).map((u) => String(u.username || "")).filter(Boolean), by = (p, q) => p.toLowerCase().localeCompare(q.toLowerCase());
      if (body.kind !== "placeholder") return json({ ok: true, names: accs.sort(by) });
      const has = new Set(accs.map((n) => n.toLowerCase())), out = new Map(), put = (n) => { n = String(n || "").trim(); const k = n.toLowerCase(); if (n && !has.has(k) && !out.has(k)) out.set(k, n); };
      const M = await loadModel(env, new URL(request.url).origin);
      for (const r of M.BASE) put(r.user);
      for (const l of M.LEVELS) { put(l.verifier); put(l.publisher); for (const c of Array.isArray(l.creators) ? l.creators : []) put(typeof c === "string" ? c : c && (c.name || c.user)); }
      return json({ ok: true, names: [...out.values()].sort(by) });
    }
    // ---------- admins change a player's name (admin panel). Accounts and placeholder players; everything saved under the old name moves along ----------
    if (a === "nameList") {
      if (!admin) return json({ error: "forbidden", message: "Admins only." }, 403);
      const M = await loadModel(env, new URL(request.url).origin), out = new Map(), put = (n, acc) => { n = String(n || "").trim(); const k = n.toLowerCase(); if (n && !(out.has(k) && !acc)) out.set(k, { n, acc }); };
      for (const r of M.ALL || M.BASE) put(r.user, false);
      for (const l of M.LEVELS) { put(l.verifier, false); put(l.publisher, false); for (const c of Array.isArray(l.creators) ? l.creators : []) put(typeof c === "string" ? c : c && (c.name || c.user), false); }
      for (const u of await fsList(sa, "users", 1500)) put(u.username, true);
      return json({ ok: true, names: [...out.values()].sort((p, q) => p.n.toLowerCase().localeCompare(q.n.toLowerCase())) });
    }
    if (a === "nameSet") {
      if (!admin && !(await staffOf(sa, uid, admin)).perms.has("user_modify")) return json({ error: "forbidden", message: "Admins only." }, 403);
      if (!rate(uid, "nameset", 10, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const from0 = oneLine(body.from, 40).trim(), to = String(body.to || "").trim(), f = from0.toLowerCase(), t = to.toLowerCase(), bad = (message, code = 400) => json({ error: "name", message }, code);
      if (!from0 || !to) return bad("Pick a player and enter a new name.");
      // the account behind the name, if there is one (an old name still points at its account, that isn't a match)
      const fu = await uidOf(sa, from0), fd = fu ? await fsGet(sa, "users/" + fu) : null, tid = fd && String(fd.username || "").toLowerCase() === f ? fu : "";
      if (tid ? !/^[A-Za-z0-9_-]{3,20}$/.test(to) : !/^[^<>"`\\/\u0000-\u001f]{1,30}$/.test(to)) return bad(tid ? "Names are 3-20 characters: letters, numbers, _ or -" : "Names are 1-30 characters, without < > \" ` / or \\");
      if (["omnicost", "__unverified", "timmylist", "the timmylist"].includes(t)) return bad("That name can't be used.");
      if (tid && (await isOwnerUid(sa, tid)) && !(await isOwnerUid(sa, uid))) return bad("Only the owner can change the owner's name.", 403);
      if (t === String(OWNER_NAME).toLowerCase() && !(tid && (await isOwnerUid(sa, tid)))) return bad("That name belongs to the owner.", 403);
      const M = await loadModel(env, new URL(request.url).origin, true);
      if (!M.loaded) return bad("Couldn't read the records. Nothing was changed, try again.", 503);
      const nmOf = (c) => (typeof c === "string" ? c : c && (c.name || c.user)) || "", onList = (k) => { for (const r of M.ALL || M.BASE) if (String(r.user).toLowerCase() === k) return r.user; for (const l of M.LEVELS) for (const n of [l.verifier, l.publisher, ...(Array.isArray(l.creators) ? l.creators.map(nmOf) : [])]) if (String(n || "").toLowerCase() === k) return n; return ""; };
      const from = tid ? String(fd.username) : onList(f);
      if (!from) return bad("There is no player called " + from0 + ".", 404);
      if (from === to) return bad("That is already their name.");
      if (t !== f) {
        const d = /^[a-z0-9_-]{3,20}$/.test(t) ? await fsGet(sa, "usernames/" + t) : null, o = d && d.uid && d.uid !== tid ? await fsGet(sa, "users/" + d.uid) : null;
        if (o && String(o.username || "").toLowerCase() === t) return bad("Someone already uses the name " + o.username + ".", 409);
        if (onList(t)) return bad(onList(t) + " is already a player on the list. To put two players together, use a merge request.", 409);
        const lk = LINKS[f] && String(LINKS[f]).toLowerCase() !== f ? String(LINKS[f]) : "";
        if (tid && lk && onList(lk.toLowerCase())) return bad(from + " is linked to the player " + lk + ". Accept their merge request first, then change the name.", 409);
      }
      const [levels, soon, players, badges, clans, team, pending, avatars, bans, reqs, prof, sel, unr, adm, un] = await Promise.all([...["levels", "soon", "players", "badges", "clans", "team"].map((k) => fsGet(sa, "approved/cfg_" + k)), fsList(sa, "pending", 400), fsGet(sa, "approved/cfg_avatars"), fsGet(sa, "approved/cfg_bans"), fsList(sa, "mergereq", 200),
        tid ? fsGet(sa, "profiles/" + f) : null, tid ? fsGet(sa, "badgesel/main") : null, tid ? fsGet(sa, "chatcfg/unranked") : null, tid ? fsGet(sa, "admins/" + tid) : null, tid ? fsGet(sa, "usernames/" + f) : null]);
      const now = Date.now(), plan = planMerge({ M, docs: { levels, soon, players, badges, clans, team, pending }, from, to, by: name, now, rename: true, newId: () => "m" + mkId().replace(/[^A-Za-z0-9]/g, "") }), W = plan.writes;
      if (tid) {
        W.push(["users/" + tid, [[["username"], to], [["lower"], t]]]);
        if (t !== f) {
          // `login`: the name this account's password login was made with. The old name keeps pointing here, so nobody else can sign up with it
          W.push(["usernames/" + t, [[["uid"], tid], [["lower"], t], [["login"], String((un && un.login) || f)], [["was"], undefined]]], ["usernames/" + f, [[["was"], true]]]);
          if (prof) W.push(["profiles/" + t, Object.entries({ ...prof, ts: (+prof.ts || 0) + 1 }).map(([k, v]) => [[k], v])], ["profiles/" + f, null]); // + 1: the other data centers notice the move by the save time (store.js)
        }
        if (sel && sel.e && sel.e[tid]) W.push(["badgesel/main", [[["e", tid, "n"], to]]]);
        const ue = ["u", "p"].filter((k) => unr && unr[k] && unr[k][tid]).map((k) => [[k, tid], to]); if (ue.length) W.push(["chatcfg/unranked", ue]);
        if (adm && adm.n) W.push(["admins/" + tid, [[["n"], to]]]);
      }
      if (t !== f) {
        const av = (avatars && avatars.avatars && avatars.avatars[f]) || (!tid && M.avatars[f]) || "";
        if (av) W.push(["approved/cfg_avatars", [[["cfg"], "avatars"], [["avatars", t], av], [["avatars", f], undefined], [["ts"], now]]]);
        const bh = await fsGet(sa, "banlog/" + f); if (bh && bh.l) W.push(["banlog/" + t, [[["n"], to], [["l"], bh.l]]]);
        if (bans && bans.names && bans.names[f]) W.push(["approved/cfg_bans", [[["names", t], Object.assign({}, bans.names[f], { n: to })], [["names", f], undefined], [["ts"], now]]]);
      }
      for (const r of reqs) { const e = []; if (r._id === tid) e.push([["name"], to]); if (String(r.target || "").toLowerCase() === f && r.st !== "done") e.push([["target"], to]); if (e.length) W.push(["mergereq/" + r._id, e]); }
      if (W.length > 480) return bad("That player has too many records to change at once.", 413);
      await fsSaveAll(sa, W);
      if (tid) NAMES.delete(tid); CL.t = 0; CL.v = null;
      await Promise.all([tid && unr && ["u", "p"].some((k) => unr[k] && unr[k][tid]) ? unrankedChanged(sa) : null, tid && sel && sel.e && sel.e[tid] ? badgesChanged(sa) : null, loadModel(env, new URL(request.url).origin, true).catch(() => {})]);
      defer(Promise.all([modLog(sa, name, "rename", from, "to " + to), tid && tid !== uid ? bellAdd(sa, tid, { k: "renamed", w: to }) : null]));
      return json({ ok: true, from, to, account: !!tid, me: tid === uid, moved: plan.moved });
    }
    // ---------- merge requests, like AREDL's staff page: the list, claiming, the two players side by side, accept and deny ----------
    if (/^merge(List|Get|Claim|Unclaim|Set|Accept)$/.test(a)) {
      if (!admin) return json({ error: "forbidden", message: "Admins only." }, 403);
      const row = (x) => ({ uid: x._id || x.uid, name: x.name || "", target: x.target || "", ts: x.ts || 0, up: x.up || x.ts || 0, st: x.st || "pending", by: x.by || "", bn: x.bn || "", mine: x.by === uid });
      if (a === "mergeList") return json({ ok: true, list: (await fsList(sa, "mergereq", 200)).map(row).sort((p, q) => q.ts - p.ts) });
      if (a === "mergeClaim") { // the oldest one nobody has yet
        const all = (await fsList(sa, "mergereq", 200)).filter((x) => (x.st || "pending") === "pending").sort((p, q) => (p.ts || 0) - (q.ts || 0));
        const got = all.find((x) => x.by === uid) || all.find((x) => !x.by);
        if (!got) return json({ error: "none", message: "There are no merge requests to claim." }, 404);
        if (got.by !== uid) await fsSet(sa, "mergereq/" + got._id, [[["by"], uid], [["bn"], name], [["up"], Date.now()]]);
        return json({ ok: true, id: got._id });
      }
      const id = String(body.id || "");
      if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) return json({ error: "bad request" }, 400);
      const q = await fsGet(sa, "mergereq/" + id);
      if (!q) return json({ error: "gone", message: "That merge request no longer exists." }, 404);
      const acc = await fsGet(sa, "users/" + id), to = String((acc && acc.username) || ""), from = String(q.target || "");
      if (a === "mergeGet") {
        const o = new URL(request.url).origin, [M, tbl, tu, did] = await Promise.all([loadModel(env, o), loadPts(env, o), uidOf(sa, from), discordIdOf(sa, id).catch(() => "")]);
        const P = mergeSummary(M, tbl, to || q.name || ""), S = mergeSummary(M, tbl, from);
        P.account = !!to; P.discord = did || ""; S.account = !!tu; S.discord = tu ? await discordIdOf(sa, tu).catch(() => "") : "";
        return json({ ok: true, req: row(Object.assign({ _id: id }, q)), primary: P, secondary: S });
      }
      if (a === "mergeUnclaim") { await fsSet(sa, "mergereq/" + id, [[["by"], undefined], [["bn"], undefined], [["up"], Date.now()]]); return json({ ok: true }); }
      if (q.st === "done") return json({ error: "done", message: "This merge request was already accepted." }, 409);
      if (a === "mergeSet") { // deny
        if (body.st !== "declined") return json({ error: "bad request" }, 400);
        if (q.st !== "declined") {
          await fsSet(sa, "mergereq/" + id, [[["st"], "declined"], [["by"], undefined], [["bn"], undefined], [["dn"], name], [["up"], Date.now()]]);
          defer(Promise.all([bellAdd(sa, id, { k: "mergeno", w: from }), modLog(sa, name, "mergeNo", from, "into " + (to || q.name))]));
        }
        return json({ ok: true });
      }
      // accept: move everything, then mark it done, in one go
      if (!to) return json({ error: "no-account", message: "The account that asked for this no longer exists." }, 409);
      if (to.toLowerCase() === from.toLowerCase()) return json({ error: "self", message: "Both names are the same." }, 409);
      const M = await loadModel(env, new URL(request.url).origin, true);
      if (!M.loaded) return json({ error: "busy", message: "Couldn't read the records. Nothing was changed, try again." }, 503);
      const [levels, soon, players, badges, clans, team, pending] = await Promise.all([...["levels", "soon", "players", "badges", "clans", "team"].map((k) => fsGet(sa, "approved/cfg_" + k)), fsList(sa, "pending", 400)]);
      const now = Date.now(), plan = planMerge({ M, docs: { levels, soon, players, badges, clans, team, pending }, from, to, by: name, now, newId: () => "m" + mkId().replace(/[^A-Za-z0-9]/g, "") });
      if (plan.writes.length > 480) return json({ error: "big", message: "That player has too many records to merge at once." }, 413);
      await fsSaveAll(sa, [...plan.writes, ["mergereq/" + id, [[["st"], "done"], [["by"], undefined], [["bn"], undefined], [["dn"], name], [["up"], now], [["mv"], plan.moved]]]]);
      CL.t = 0; CL.v = null;
      await loadModel(env, new URL(request.url).origin, true).catch(() => {});
      defer(Promise.all([bellAdd(sa, id, { k: "mergeok", w: from }), modLog(sa, name, "mergeOk", from, "into " + to)]));
      return json({ ok: true, from, to, moved: plan.moved });
    }
    // ---------- v315: a clan's leader manages the clan (save details, invite, remove a member, delete); invited players accept or decline ----------
    if (a === "clanLead") {
      if (!rate(uid, "clanlead", 12, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const op = String(body.op || ""), low = (x) => String(x == null ? "" : x).trim().toLowerCase();
      // v482 renamed the player "Omnicost" to "omni" everywhere the site shows data; clan lists saved before that still say Omnicost
      const d = JSON.parse(JSON.stringify((await fsGet(sa, "approved/cfg_clans")) || {}).replace(/"Omnicost"/g, '"omni"').replace(/"omnicost"/g, '"omni"')), arr = Array.isArray(d.clans) ? d.clans.filter((k) => k && typeof k === "object") : [];
      const me = low(name), mep = playerOf(name);
      const memOf = (k) => (Array.isArray(k.members) ? k.members : []).map((m) => String(m && m.name || m));
      const invOf = (k) => (Array.isArray(k.inv) ? k.inv : []).map((m) => String(m));
      const idOf = (k) => String(k.id || slugOf(k.tag || k.name));
      const inClan = (n) => arr.find((k) => memOf(k).some((m) => low(m) === low(n) || low(m) === playerOf(n)));
      const save = async () => { await fsSet(sa, "approved/cfg_clans", [[["cfg"], "clans"], [["clans"], arr], [["ts"], Date.now()]]); CL.t = 0; CL.v = null; };
      const viceOf = (k) => (Array.isArray(k.vice) ? k.vice : []).map((m) => String(m));
      const roleIn = (k, n) => { const l = low(n), pl = playerOf(n); if (low(k.leader) === l || low(k.leader) === pl) return 2; return viceOf(k).some((m) => low(m) === l || low(m) === pl) ? 1 : 0; };
      const stamp = (k, n) => { if (!k.joined || typeof k.joined !== "object") k.joined = {}; k.joined[low(n)] = Date.now(); };
      const cleanTxt = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
      const checkClan = (b, self) => {
        const nm = cleanTxt(b.name, 101), tag = cleanTxt(b.tag, 6), desc = String(b.desc == null ? "" : b.desc).replace(/\r/g, "").trim();
        if (nm.length < 1) return "The clan name must be at least 1 character.";
        if (nm.length > 100) return "The clan name must be at most 100 characters.";
        if (tag.length < 1) return "The clan tag must be at least 1 character.";
        if (tag.length > 5) return "The clan tag must be at most 5 characters.";
        if (/[<>]/.test(tag + nm)) return "The clan name and tag can't use < or >.";
        if (desc.length > 300) return "The clan description must be at most 300 characters.";
        if (arr.some((c) => c !== self && low(c.tag) === low(tag))) return "Another clan already uses that tag.";
        return { nm, tag, desc };
      };
      // v3: the /clan page reads your clan (members, roles, join dates, open invitations) and the invitations sent to you
      if (op === "mine") {
        const k = inClan(name);
        const invites = arr.filter((c) => invOf(c).some((m) => low(m) === me)).map((c) => ({ id: idOf(c), tag: String(c.tag || ""), name: String(c.name || c.tag || ""), at: (c.invt && c.invt[me]) || 0 }));
        if (!k) return json({ ok: true, clan: null, invites });
        const joined = (k.joined && typeof k.joined === "object") ? k.joined : {};
        const members = memOf(k).map((m) => ({ name: m, role: roleIn(k, m), joined: Number(joined[low(m)]) || Number(k.ts) || 0 })).sort((a, b) => b.role - a.role || a.joined - b.joined);
        return json({ ok: true, invites, clan: { id: idOf(k), tag: String(k.tag || ""), name: String(k.name || k.tag || ""), desc: String(k.desc || ""), role: roleIn(k, name), members, inv: invOf(k).map((m) => ({ name: m, at: (k.invt && k.invt[low(m)]) || 0 })) } });
      }
      if (op === "create") {
        if (inClan(name)) return json({ error: "inclan", message: "You are already in a clan." }, 409);
        const v = checkClan(body, null);
        if (typeof v === "string") return json({ error: "bad request", message: v }, 400);
        let id = slugOf(v.tag); if (id === "pack") id = "clan"; while (arr.some((c) => idOf(c) === id)) id += "-x";
        const k = { id, tag: v.tag, name: v.nm, desc: v.desc, leader: name, members: [name], vice: [], inv: [], invt: {}, joined: {}, ts: Date.now() };
        stamp(k, name);
        for (const c of arr) if (Array.isArray(c.inv)) c.inv = invOf(c).filter((m) => low(m) !== me);
        arr.push(k);
        await save();
        return json({ ok: true, op, clan: k });
      }
      if (op === "accept" || op === "decline") {
        const k = arr.find((c) => idOf(c) === String(body.id || ""));
        if (!k || !invOf(k).some((m) => low(m) === me)) return json({ error: "noinvite", message: "That invitation is no longer there." }, 404);
        if (op === "accept") {
          if (inClan(name)) return json({ error: "inclan", message: "You are already in a clan." }, 409);
          if (memOf(k).length >= 100) return json({ error: "full", message: "That clan is full." }, 409);
          k.members = memOf(k).concat([name]);
          stamp(k, name);
          try { const by = k.invb && k.invb[me], bu = by && (await uidOf(sa, by)); if (bu) await defer(bellAdd(sa, bu, { k: "invacc", w: name, cl: k.name || k.tag })); } catch (e) {}
          for (const c of arr) if (Array.isArray(c.inv)) c.inv = invOf(c).filter((m) => low(m) !== me);
        } else k.inv = invOf(k).filter((m) => low(m) !== me);
        await save();
        return json({ ok: true, op });
      }
      const k = inClan(name);
      if (!k) return json({ error: "noclan", message: "You are not in a clan." }, 404);
      if (!k.id) k.id = idOf(k);
      const my = roleIn(k, name);
      if (op === "leave") {
        if (my === 2) return json({ error: "leader", message: "The leader can't leave the clan. Transfer leadership first." }, 400);
        k.members = memOf(k).filter((m) => low(m) !== me && low(m) !== mep);
        k.vice = viceOf(k).filter((m) => low(m) !== me && low(m) !== mep);
        await save();
        return json({ ok: true, op });
      }
      if (op === "invite") {
        if (my < 1) return json({ error: "role", message: "Only the leader and vice-leaders can invite members." }, 403);
        const who = String(body.user || "").trim(), tu = await uidOf(sa, who);
        if (!tu) return json({ error: "nouser", message: "No account with that name." }, 404);
        const tn = (await userName(sa, tu)) || who;
        if (inClan(tn)) return json({ error: "inclan", message: tn + " is already in a clan." }, 409);
        const inv = invOf(k);
        if (inv.some((m) => low(m) === low(tn))) return json({ ok: true, op, name: tn, already: true });
        if (inv.length >= 20) return json({ error: "full", message: "Too many open invitations. Wait for some to be answered." }, 409);
        k.inv = inv.concat([tn]);
        if (!k.invt || typeof k.invt !== "object") k.invt = {};
        k.invt[low(tn)] = Date.now();
        if (!k.invb || typeof k.invb !== "object") k.invb = {};
        k.invb[low(tn)] = name;
        await save();
        try { await bellAdd(sa, tu, { k: "inv", w: name, cl: k.name || k.tag }); } catch (e) {}
        try { await notifyUser(sa, tu, { kind: "cl", title: "Clan invitation", body: name + " invited you to join [" + k.tag + "] " + (k.name || k.tag), url: "#/clan", tag: "clinv-" + k.id }); } catch (e) {}
        return json({ ok: true, op, name: tn });
      }
      if (op === "kick") {
        const who = low(body.user);
        const target = memOf(k).find((m) => low(m) === who);
        if (!target) return json({ error: "nouser", message: "That player is not in the clan." }, 404);
        if (roleIn(k, target) >= my) return json({ error: "role", message: "You can only kick members below your role." }, 403);
        k.members = memOf(k).filter((m) => low(m) !== who);
        k.vice = viceOf(k).filter((m) => low(m) !== who);
        await save();
        return json({ ok: true, op });
      }
      if (my !== 2) return json({ error: "leader", message: "Only the clan leader can do that." }, 403);
      if (op === "save") {
        const v = checkClan(body, k);
        if (typeof v === "string") return json({ error: "bad request", message: v }, 400);
        if (v.nm === String(k.name || "") && v.tag === String(k.tag || "") && v.desc === String(k.desc || "")) return json({ error: "same", message: "No changes have been made." }, 400);
        k.name = v.nm; k.tag = v.tag; k.desc = v.desc;
        await save();
        return json({ ok: true, op });
      }
      if (op === "role" || op === "transfer") {
        const who = low(body.user), target = memOf(k).find((m) => low(m) === who);
        if (!target || roleIn(k, target) === 2) return json({ error: "nouser", message: "That player is not a member of the clan." }, 404);
        const rest = viceOf(k).filter((m) => low(m) !== who);
        if (op === "transfer") { k.vice = rest.concat([k.leader]); k.leader = target; }
        else k.vice = +body.role === 1 ? rest.concat([target]) : rest;
        await save();
        return json({ ok: true, op, name: target });
      }
      if (op === "uninvite") { k.inv = invOf(k).filter((m) => low(m) !== low(body.user)); await save(); return json({ ok: true, op }); }
      if (op === "delete") {
        if (memOf(k).length > 1) return json({ error: "members", message: "You cannot delete a clan unless you are the only member left in it." }, 400);
        const at = arr.indexOf(k); if (at >= 0) arr.splice(at, 1);
        await save();
        return json({ ok: true, op });
      }
      return json({ error: "bad request" }, 400);
    }
    if (a === "setUnranked") {
      if (!rate(uid, "unr", 6, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const part = !!body.on && body.full === false;
      await fsSet(sa, "chatcfg/unranked", [[["u", uid], body.on ? name : undefined], [["p", uid], part ? name : undefined]]); await unrankedChanged(sa);
      return json({ ok: true, on: !!body.on, full: !!body.on && !part, name });
    }
    if (a === "hist") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (!okId(body.id)) return json({ error: "bad request" }, 400);
      const m = await fsGet(sa, "chat/" + r.key + "/m/" + body.id);
      if (!m || m.del) return json({ error: "gone", message: "That message is gone." }, 404);
      return json({ ok: true, now: String(m.text || ""), ed: m.ed || 0, eh: Array.isArray(m.eh) ? m.eh.map((x) => ({ t: String((x && x.t) || ""), ts: (x && x.ts) || 0 })) : [] });
    }
    if (a === "pins") {
      const r = await roomFor(sa, uid, name, admin, body);
      if (r.dm) return json({ ok: true, pins: [] });
      const meta = (await fsGet(sa, metaPath(r.key))) || {}, list = Array.isArray(meta.pins) ? meta.pins.slice() : [];
      if (meta.pin && meta.pin.id && !list.some((p) => p && p.id === meta.pin.id)) list.push(meta.pin);
      return json({ ok: true, pins: list.filter(Boolean).reverse() });
    }
    if (a === "appeal") {
      const mu = await muteState(sa, uid);
      if (!mu) return json({ error: "notmuted", message: "You aren't muted." }, 400);
      if (!rate(uid, "appeal", 2, 3600000)) return json({ error: "slow", message: "You already sent an appeal. An admin will look at it." }, 429);
      const t = modText(cleanText(body.t).slice(0, 400));
      if (!t) return json({ error: "empty", message: "Say why the mute should be lifted." }, 400);
      await fsSet(sa, "chatappeal/" + uid, [[["n"], name], [["t"], t], [["ts"], Date.now()], [["until"], mu.until || 0], [["by"], String(mu.by || "")]]);
      return json({ ok: true });
    }
    if (a === "modMute") {
      if (!admin && !(cfg.mods && cfg.mods[uid])) return json({ error: "admin", message: "Only moderators can mute." }, 403);
      const target = body.uid ? String(body.uid) : await uidOf(sa, body.name);
      if (!target || !okUid(target)) return json({ error: "nouser", message: "No player with that name." }, 404);
      if (target === uid || (await isAdmin(sa, target)) || (cfg.mods && cfg.mods[target])) return json({ error: "admin", message: "You can't mute that player." }, 400);
      const hours = Math.min(Math.max(Number(body.hours) || 1, 1), admin ? 24 * 365 : 24);
      const tname = (await userName(sa, target)) || "";
      await fsSet(sa, "chatmod/" + target, [[["until"], Date.now() + hours * 3600 * 1000], [["name"], tname], [["by"], uid]]);
      MUTE.delete(target);
      await modLog(sa, name + (admin ? "" : " (mod)"), "mute", tname, hours + (hours === 1 ? " hour" : " hours"));
      return json({ ok: true });
    }

    // ---------- admin only ----------
    if (!admin) return json({ error: "admin", message: "Only admins can use this." }, 403);
    if (a === "adminList") {
      const adms = await fsList(sa, "admins", 100), own = await ownerUid(sa);
      const rows = await Promise.all(adms.map(async (x) => ({ uid: x._id, name: (await userName(sa, x._id)) || String(x.n || ""), t: x.t || 0, owner: x._id === own })));
      if (own && !rows.some((r) => r.uid === own)) rows.unshift({ uid: own, name: (await userName(sa, own)) || OWNER_NAME, t: 0, owner: true });
      rows.sort((p, q) => (q.owner ? 1 : 0) - (p.owner ? 1 : 0) || String(p.name).toLowerCase().localeCompare(String(q.name).toLowerCase()));
      return json({ ok: true, admins: rows, canEdit: await isOwnerUid(sa, uid) });
    }
    if (a === "adminSet") {
      if (!(await isOwnerUid(sa, uid))) return json({ error: "owner", message: "Only the owner can add or remove admins." }, 403);
      const target = body.uid ? String(body.uid) : await uidOf(sa, body.name);
      if (!target || !okUid(target)) return json({ error: "nouser", message: "No player with that name. They need to make an account first." }, 404);
      const tname = (await userName(sa, target)) || "", on = !!body.on;
      if (!on && (await isOwnerUid(sa, target))) return json({ error: "owner", message: "The owner can't be removed as an admin." }, 400);
      if (on) await fsSet(sa, "admins/" + target, [[["n"], tname], [["t"], Date.now()], [["by"], name]]);
      else await fsDelete(sa, "admins/" + target);
      ADM.delete(target);
      await modLog(sa, name, on ? "adminAdd" : "adminRemove", tname, "");
      return json({ ok: true });
    }
    if (a === "setLock") {
      await fsSet(sa, "chatcfg/main", [[["lock"], !!body.on]]); CFG.t = 0;
      await modLog(sa, name, body.on ? "lockOn" : "lockOff", "", "");
      return json({ ok: true, lock: !!body.on });
    }
    if (a === "setWords") {
      const ws = (Array.isArray(body.words) ? body.words : String(body.words || "").split(/[\n,]+/)).map((w) => oneLine(w, 40).toLowerCase()).filter((w) => w.length >= 2).slice(0, 200);
      await fsSet(sa, "chatcfg/main", [[["words"], ws]]); CFG.t = 0; setExtraWords(ws);
      await modLog(sa, name, "words", "", ws.length + " words");
      return json({ ok: true, words: ws });
    }
    if (a === "chatCfg") {
      const d = (await fsGet(sa, "chatcfg/main")) || {};
      return json({ ok: true, lock: !!d.lock, words: Array.isArray(d.words) ? d.words : [] });
    }
    if (a === "setMod") {
      const target = body.uid ? String(body.uid) : await uidOf(sa, body.name);
      if (!target || !okUid(target)) return json({ error: "nouser", message: "No player with that name." }, 404);
      const tname = (await userName(sa, target)) || "", on = !!body.on;
      await fsSet(sa, "chatcfg/main", [[["mods", target], on ? { n: tname, t: Date.now() } : undefined]]);
      CFG.t = 0;
      await modLog(sa, name, on ? "modAdd" : "modRemove", tname, "");
      return json({ ok: true });
    }
    if (a === "mods") {
      const d = (await fsGet(sa, "chatcfg/main")) || {}, m = d.mods || {};
      return json({ ok: true, mods: Object.keys(m).map((u) => ({ uid: u, name: String((m[u] && m[u].n) || ""), t: (m[u] && m[u].t) || 0 })) });
    }
    if (a === "appeals") {
      const rows = await fsList(sa, "chatappeal", 100);
      return json({ ok: true, items: rows.map((x) => ({ uid: x._id, name: String(x.n || ""), t: String(x.t || ""), ts: x.ts || 0, until: x.until || 0 })).sort((x, y) => y.ts - x.ts) });
    }
    if (a === "appealAct") {
      const target = String(body.uid || ""); if (!okUid(target)) return json({ error: "bad request" }, 400);
      const ap = await fsGet(sa, "chatappeal/" + target);
      if (body.lift) { await fsDelete(sa, "chatmod/" + target); MUTE.delete(target); }
      await fsDelete(sa, "chatappeal/" + target);
      await modLog(sa, name, body.lift ? "appealLift" : "appealKeep", (ap && ap.n) || "", "");
      return json({ ok: true });
    }
    if (a === "recDecide") return json(await recDecideCore(sa, body, uid, name, defer, { token: env.DISCORD_BOT_TOKEN, env, origin: new URL(request.url).origin }));
    if (a === "clipReports") {
      const raw = await fsList(sa, "clipreports", 200);
      if (body.lite) return json({ ok: true, open: raw.length });
      const reports = raw.sort((x, y) => (y.ts || 0) - (x.ts || 0)).map((x) => { const rs = Object.keys(x.rs || {}).map((k) => ({ w: x.rs[k].w || "other", n: x.rs[k].n || "", nm: x.rs[k].nm || "", t: x.rs[k].t || 0 })).sort((p, q) => p.t - q.t); return { id: x._id, cid: x.cid || "", cm: x.cm || "", owner: x.owner || "", ou: x.ou || "", text: x.text || "", lv: x.lv || "", why: x.why || "", ts: x.ts || 0, by: x.byName || "", n: Math.max(rs.length, x.n || 0, 1), rs }; });
      return json({ ok: true, reports });
    }
    if (a === "clipRepAct") {
      const rid = String(body.rid || ""), act = String(body.act || "");
      if (!/^(c[a-z0-9]{11}|L-?\d{1,10})__(clip|\d{13}-[a-z0-9]{1,6})$/.test(rid) || !["dismiss", "del", "delmute"].includes(act)) return json({ error: "bad request" }, 400);
      const rep = await fsGet(sa, "clipreports/" + rid);
      if (!rep) return json({ error: "gone", message: "That report is already handled." }, 404);
      if (act === "dismiss") { await fsDelete(sa, "clipreports/" + rid); await modLog(sa, name, "dismiss", rep.owner, "video report"); return json({ ok: true }); }
      const id = rep.cid, c = id[0] === "L" ? null : await fsGet(sa, "clips/" + id);
      if (rep.cm) {
        try { await thrDrop(sa, id, rep.cm, c); } catch (e) { await fsDelete(sa, thrOf(id).coll + "/" + rep.cm); }
        await fsDelete(sa, "clipreports/" + rid);
        await modLog(sa, name, "comment deleted", rep.owner, rep.text ? String(rep.text).replace(/\s+/g, " ").slice(0, 60) : "");
      } else {
        if (c) await clipWipe(sa, id, c, c.o); else await fsDelete(sa, "clipreports/" + rid);
        await modLog(sa, name, "clip deleted", rep.owner, id);
      }
      if (act === "delmute" && okUid(rep.ou) && !(await isAdmin(sa, rep.ou))) {
        const hours = Math.min(Math.max(Number(body.hours) || 24, 1), 24 * 365), tname = (await userName(sa, rep.ou)) || rep.owner || "";
        await fsSet(sa, "chatmod/" + rep.ou, [[["until"], Date.now() + hours * 3600 * 1000], [["name"], tname], [["by"], uid]]);
        MUTE.delete(rep.ou);
        await modLog(sa, name, "mute", tname, hours >= 48 && hours % 24 === 0 ? hours / 24 + " days" : hours + (hours === 1 ? " hour" : " hours"));
      }
      return json({ ok: true });
    }
    if (a === "mod") {
      const raw = await fsList(sa, "chatreports", 200);
      if (body.lite) return json({ ok: true, open: raw.length });
      const reports = raw.sort((x, y) => (y.ts || 0) - (x.ts || 0)).map((x) => { const rs = Object.keys(x.rs || {}).map((k) => ({ w: x.rs[k].w || "other", n: x.rs[k].n || "", nm: x.rs[k].nm || "", t: x.rs[k].t || 0 })).sort((p, q) => p.t - q.t); return Object.assign({}, x, { id: x._id, rs, n: Math.max(rs.length, x.n || 0, 1) }); });
      const muted = (await fsList(sa, "chatmod", 200)).filter((x) => x.until && x.until > Date.now()).map((x) => ({ uid: x._id, name: x.name || "", until: x.until }));
      const ml = (await fsGet(sa, "modlog/main")) || {}, log = Object.keys(ml.e || {}).sort().reverse().slice(0, 30).map((k) => Object.assign({ id: k }, ml.e[k]));
      return json({ ok: true, reports, muted, settings: cfg, log });
    }
    if (a === "modDel") {
      if (!okRep(body.report)) return json({ error: "bad request" }, 400);
      const rep = await fsGet(sa, "chatreports/" + body.report);
      if (!rep) return json({ error: "gone", message: "That report is already handled." }, 404);
      await removeMsg(sa, rep.room, rep.mid);
      await unpinIf(sa, rep.room, [rep.mid]);
      await fsDelete(sa, "chatreports/" + body.report);
      await modLog(sa, name, "del", rep.fromName, rep.text ? String(rep.text).replace(/\s+/g, " ").slice(0, 60) : "");
      return json({ ok: true });
    }
    if (a === "repimg") {
      if (!okRep(body.report)) return json({ error: "bad request" }, 400);
      const rep = await fsGet(sa, "chatreports/" + body.report);
      if (!rep || !rep.img) return json({ error: "gone", message: "No image." }, 404);
      const d = await fsGet(sa, "chatimg/" + rep.mid);
      return d ? json({ ok: true, data: d.data }) : json({ error: "gone", message: "Image not found." }, 404);
    }
    if (a === "dismiss") {
      if (!okRep(body.report)) return json({ error: "bad request" }, 400);
      const rep = await fsGet(sa, "chatreports/" + body.report);
      await fsDelete(sa, "chatreports/" + body.report);
      if (rep) await modLog(sa, name, "dismiss", rep.fromName, "");
      return json({ ok: true });
    }
    // ---------- v319: remove a player from the list (or bring them back). approved/cfg_bans: { cfg, names: { key: { n, t, by } }, ts } ----------
    if (a === "banSet") {
      const nm = oneLine(body.name, 30), key = String(body.key || nm).trim().toLowerCase().slice(0, 40), on = !!body.on, why = oneLine(body.why, 300), now = Date.now(), until = Number(body.until) > now ? Math.round(Number(body.until)) : 0;
      if (!nm || !key || /[.`/]/.test(key)) return json({ error: "bad request", message: "Type a player name." }, 400);
      if (on && Number(body.until) > 0 && !until) return json({ error: "bad request", message: "The expiration date must be in the future." }, 400);
      if (!rate(uid, "banset", 30, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      if (on) {
        const tu = await uidOf(sa, nm);
        if (key === OWNER_NAME || nm.toLowerCase() === OWNER_NAME || (tu && (await isOwnerUid(sa, tu)))) return json({ error: "owner", message: "You can't remove the owner from the list." }, 403);
        if (tu && (await isAdmin(sa, tu)) && !(await isOwnerUid(sa, uid))) return json({ error: "admin", message: "Only the owner can remove an admin from the list." }, 403);
      }
      // the history the player sees in their settings: a new ban ends the one before it, like on AREDL
      const hist = (await banLog(sa, key)).map((b) => (b.end ? b : Object.assign({}, b, { end: now })));
      if (on) hist.unshift({ t: now, why, until, by: name, end: 0 });
      await fsSet(sa, "approved/cfg_bans", [[["cfg"], "bans"], [["names", key], on ? { n: nm, t: now, by: name, ...(why ? { why } : {}), ...(until ? { until } : {}) } : undefined], [["ts"], now]]);
      await fsSet(sa, "banlog/" + key, [[["n"], nm], [["l"], JSON.stringify(hist.slice(0, 30))]]);
      await modLog(sa, name, on ? "banAdd" : "banRemove", nm, why);
      await loadModel(env, new URL(request.url).origin, true).catch(() => {}); // the site shows it right away
      return json({ ok: true, key, on });
    }
    if (a === "mute") {
      const target = body.uid ? String(body.uid) : await uidOf(sa, body.name);
      if (!target || !okUid(target)) return json({ error: "nouser", message: "No player with that name." }, 404);
      if (await isOwnerUid(sa, target)) return json({ error: "owner", message: "You can't mute the owner." }, 400);
      if ((await isAdmin(sa, target)) && !(await isOwnerUid(sa, uid))) return json({ error: "admin", message: "Only the owner can mute an admin." }, 400);
      const hours = Math.min(Math.max(Number(body.hours) || 24, 1), 24 * 365);
      const tname = (await userName(sa, target)) || "";
      await fsSet(sa, "chatmod/" + target, [[["until"], Date.now() + hours * 3600 * 1000], [["name"], tname], [["by"], uid]]);
      MUTE.delete(target);
      await modLog(sa, name, "mute", tname, hours >= 48 && hours % 24 === 0 ? hours / 24 + " days" : hours + (hours === 1 ? " hour" : " hours"));
      return json({ ok: true });
    }
    if (a === "unmute") {
      if (!okUid(body.uid)) return json({ error: "bad request" }, 400);
      const was = await fsGet(sa, "chatmod/" + body.uid);
      await fsDelete(sa, "chatmod/" + body.uid); MUTE.delete(body.uid);
      await modLog(sa, name, "unmute", (was && was.name) || (await userName(sa, body.uid)) || "", "");
      return json({ ok: true });
    }
    if (a === "settings") {
      const sl = body.slow === undefined ? undefined : Number(body.slow);
      if (sl !== undefined && !SLOWS.includes(sl)) return json({ error: "bad request", message: "Pick one of the slow mode choices." }, 400);
      await fsSet(sa, "chatcfg/main", [[["chat"], body.chat !== false], [["images"], body.images !== false]].concat(sl === undefined ? [] : [[["slow"], sl]]));
      CFG = { v: null, t: 0 };
      await modLog(sa, name, "settings", "", "chat " + (body.chat !== false ? "on" : "off") + ", photos " + (body.images !== false ? "on" : "off") + (sl === undefined ? "" : ", slow " + (sl ? sl + "s" : "off")));
      return json({ ok: true });
    }
    if (a === "purge") {
      const target = body.uid ? String(body.uid) : await uidOf(sa, body.name);
      if (!target || !okUid(target)) return json({ error: "nouser", message: "No player with that name." }, 404);
      if (await isOwnerUid(sa, target)) return json({ error: "owner", message: "You can't do this to the owner." }, 400);
      if ((await isAdmin(sa, target)) && !(await isOwnerUid(sa, uid))) return json({ error: "admin", message: "Only the owner can do this to an admin." }, 400);
      const r = await roomFor(sa, uid, name, admin, body);
      if (r.dm || r.group) return json({ error: "bad request" }, 400);
      if (!rate(uid, "purge", 4, 60000)) return json({ error: "slow", message: "Slow down a little." }, 429);
      const hours = Math.min(Math.max(Number(body.hours) || 24, 1), 168), since = Date.now() - hours * 3600 * 1000;
      const rows = await fsMsgs(sa, r.key, "", 300), mine = rows.filter((m) => m.from === target && !m.k && !m.del && (m.ts || 0) > since).slice(-80);
      for (let i = 0; i < mine.length; i += 8) await Promise.all(mine.slice(i, i + 8).map((m) => removeMsg(sa, r.key, m.id)));
      if (mine.length) await unpinIf(sa, r.key, mine.map((m) => m.id));
      await modLog(sa, name, "purge", (await userName(sa, target)) || "", mine.length + " message" + (mine.length === 1 ? "" : "s"));
      return json({ ok: true, removed: mine.length });
    }
    if (a === "ctlList") {
      if (!PL.v || PL.t < Date.now()) {
        const [docs, adms] = await Promise.all([fsList(sa, "presence", 400), AL.v && AL.t > Date.now() ? Promise.resolve(null) : fsList(sa, "admins", 100)]);
        if (adms) AL = { t: Date.now() + 60000, v: new Set(adms.map((x) => x._id)) };
        PL = { t: Date.now() + 60000, v: docs.filter((d) => d.ts && d.ts > Date.now() - ONLINE && !AL.v.has(d._id) && d._id !== uid).sort((x, y) => String(x.name).toLowerCase() < String(y.name).toLowerCase() ? -1 : 1).map((d) => ({ uid: d._id, name: d.name || "", r: typeof d.r === "string" ? d.r : "other", sc: d.sc || 0, vw: d.vw || 0, th: d.th || "dark", ts: d.ts, ctl: d.ctl && d.ctl.exp > Date.now() ? { by: d.ctl.by || "", ok: !!d.ctl.ok } : null })) };
      }
      return json({ ok: true, users: PL.v, now: Date.now() });
    }
    if (a === "ctlStart" || a === "ctlSend" || a === "ctlEnd") {
      const t = String(body.uid || "");
      if (!okUid(t)) return json({ error: "bad request" }, 400);
      if (t === uid) return json({ error: "self", message: "That's you." }, 400);
      if (!rate(uid, "ctl", 90, 10000)) return json({ error: "rate", message: "Slow down a little." }, 429);
      if (a === "ctlStart") {
        if (await isAdmin(sa, t)) return json({ error: "admin", message: "You can't control another admin." }, 403);
        const pres = await fsGet(sa, "presence/" + t);
        if (!pres || !(pres.ts > Date.now() - ONLINE)) return json({ error: "offline", message: "They aren't online right now." }, 404);
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), exp = Date.now() + CTLTTL;
        await fsSet(sa, "chatidx/" + t, [[["ctl"], { id, by: uid, byName: name, exp, seq: 0, q: [], ok: false }]]);
        await fsSet(sa, "presence/" + t, [[["ctl"], { id, by: name, exp, ok: false }]]);
        await fsSet(sa, "ctllog/" + id, [[["by"], uid], [["byName"], name], [["to"], t], [["toName"], pres.name || ""], [["start"], Date.now()]]);
        PL = { t: 0, v: null };
        return json({ ok: true, id });
      }
      const idx = (await fsGet(sa, "chatidx/" + t)) || {}, ctl = idx.ctl;
      if (a === "ctlEnd") {
        if (ctl) {
          await fsSet(sa, "chatidx/" + t, [[["ctl"], undefined]]); await fsSet(sa, "presence/" + t, [[["ctl"], undefined]]);
          if (ctl.id) await fsSet(sa, "ctllog/" + ctl.id, [[["end"], Date.now()], [["endBy"], "admin"]]);
        }
        PL = { t: 0, v: null };
        return json({ ok: true });
      }
      if (!ctl || ctl.by !== uid || !(ctl.exp > Date.now())) return json({ error: "ended", message: "That session isn't active any more." }, 409);
      const cmd = cleanCmd(body.cmd);
      if (!cmd) return json({ error: "bad request", message: "That action isn't allowed." }, 400);
      const seq = (ctl.seq || 0) + 1, q = (ctl.q || []).concat([{ n: seq, c: cmd }]).slice(-8);
      await fsSet(sa, "chatidx/" + t, [[["ctl", "seq"], seq], [["ctl", "q"], q], [["ctl", "exp"], Date.now() + CTLTTL]]);
      return json({ ok: true, seq });
    }
    return json({ error: "bad request" }, 400);
  } catch (e) {
    if (e && e.http) return json({ error: e.err, message: e.msg }, e.http);
    return json({ error: "server", message: "Something went wrong. Please try again.", detail: String((e && e.message) || e).slice(0, 100) }, 500);
  }
}
