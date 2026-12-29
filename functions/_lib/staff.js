// The admin panel's own reads and saves (app/src/routes/staff.*). Every action checks a permission, checks what it was given, saves in one go,
// and is written to the activity log. `H` holds the database helpers of api/social.js; an action gets
//   { sa, env, origin, uid, name, admin, st (roles and permissions), body, defer, need(permission) } and answers with an object.
// Documents used here:
//   pending/<id>, staff/queue, recuser/<uid>, staff/decisions   submissions (see api/social.js)
//   subhist/<id>   { h: "[...]" , pn, rn, uid }                   the history and notes of a submission after it was decided
//   approved/*     records and the list's saved edits            (see _lib/data.js)
import { loadModel, loadPts, isPlat, ptsOf } from "./data.js";
import { mergeSummary, planMerge } from "./merge.js";
import { LIST_FIELDS } from "./store.js";
import { catalog } from "./badges.js";
import { okColor, tierIn, tiersOn } from "./tiers.js";
import { bountyState } from "./bounties.js";

const low = (s) => String(s == null ? "" : s).trim().toLowerCase();
const arr = (v) => (Array.isArray(v) ? v : []);
const nameOf = (c) => String((typeof c === "string" ? c : c && (c.name || c.user)) || "").trim();
const DAY = 86400000;
const TO_STATUS = { pending: "Pending", claimed: "Claimed", consider: "UnderConsideration", review: "UnderReview", copy: "CopyReview", accepted: "Accepted", declined: "Denied" };
const FROM_STATUS = Object.fromEntries(Object.entries(TO_STATUS).map(([k, v]) => [v, k]));

export function staffActions(H) {
  const { fail, fsReplace, fsPage, fsGet, fsSet, fsList, fsDelete, fsSaveAll, fsEdit, oneLine, okVideo, okTime, okUid, okPid, uidOf, userName, isAdmin, isOwnerUid, rolesDoc, rolesChanged, modLog, auditPost, banLog, recDecideCore, bellAdd, discordIdOf, supporters, inPrio, mkId, sid, rate, slugOf, lvlInfoPub, LINKS, PERMS, clansChanged, adminsChanged, namesChanged, ownerUid, readUnranked, unrankedChanged, MODLOG_KEEP } = H;
  const bad = (message, code = 400, error = "bad request") => fail(code, error, message);
  const lim = (s, n) => String(s == null ? "" : s).replace(/\r/g, "").trim().slice(0, n);
  const slow = (c, what, n = 60) => { if (!rate(c.uid, "ad" + what, n, 60000)) throw fail(429, "slow", "Slow down a little."); };
  const model = (c, fresh) => loadModel(c.env, c.origin, fresh);
  /** after something on the list was saved: the site shows it right away */
  const refresh = async (c) => { await loadModel(c.env, c.origin, true).catch(() => {}); };
  const playerName = (acc) => LINKS[low(acc)] || acc;
  const levelRef = (l, id, ln) => (l ? { id: l.id, name: l.name, position: l.rank > 0 ? l.rank : null, legacy: !!l.legacy, platformer: isPlat(l), level_id: +l.id > 0 ? +l.id : null, requires_raw_footage: !!l.rawreq } : { id: Number(id) || 0, name: ln || "Removed level", position: null, gone: true });
  const lvOf = (M, id) => M.lvById.get(id) || M.lvById.get(Number(id)) || M.lvById.get(String(id)) || null;
  const user = (n, uid, username) => (n || username ? { name: String(n || username), ...(username && username !== n ? { username: String(username) } : {}), ...(uid ? { uid: String(uid) } : {}) } : null);
  const needRow = (M, l, plat) => !!l && isPlat(l) === plat;
  /** what people are called now. Submissions, shifts and decisions keep the name of the day they were made, but names can be changed (AREDL stores the account there).
      list: [uid, name][] -> (uid, name) => { name: on the list, username: of the account, uid } */
  async function namer(c, list) {
    const acc = new Map(), old = new Map(), real = (u) => okUid(u) && !String(u).startsWith("noacc_");
    await Promise.all([...new Set(list.map(([u]) => String(u || "")).filter(real))].map(async (u) => { const n = await userName(c.sa, u); if (n) acc.set(u, n); }));
    await Promise.all([...new Set(list.filter(([u, n]) => n && !acc.has(String(u || ""))).map(([, n]) => low(n)))].slice(0, 80).map(async (n) => { const u = await uidOf(c.sa, n).catch(() => null), now = u ? await userName(c.sa, u) : ""; if (now) old.set(n, [u, now]); }));
    return (uid, name) => { const a = acc.get(String(uid || "")); if (a) return user(playerName(a), uid, a); const o = old.get(low(name)); return o ? user(playerName(o[1]), o[0], o[1]) : name ? user(playerName(name), real(uid) ? uid : "") : null; };
  }

  // ---------- submissions ----------
  const queueDoc = async (c) => ((await fsGet(c.sa, "staff/queue")) || {}).q || {};
  /** Admin > Submission Settings: how often "Claim a submission" takes from all submissions (100 = always) instead of only those without raw footage, and from the supporters' queue first */
  const claimSettings = (sw, list) => { const x = ((sw || {}).cl || {})[list] || {}, n = (v) => (Number.isFinite(Number(v)) && v !== null && v !== undefined && v !== "" ? Math.max(0, Math.min(100, Math.round(Number(v)))) : 100); return { full: n(x.full), prio: n(x.prio), by: String(x.bn || "") }; };
  /** "claimed it" -> Claimed: what the short texts of older history entries meant */
  const oldStatus = (x) => (/Consideration/.test(x) ? "UnderConsideration" : /Under Review/.test(x) ? "UnderReview" : /unclaimed|back to Pending/.test(x) ? "Pending" : /claimed it|to Claimed/.test(x) ? "Claimed" : "");
  // where a submission is now: { where: "pending" | "decided", d: its details (the same names for both), status, q, uid }
  const details = (p) => ({ lvl: Number(p.lvl), user: String(p.user || p.u || ""), video: okVideo(p.video || p.v), raw: okVideo(p.raw), dev: p.dev === "Mobile" ? "Mobile" : "PC", mod: String(p.mod || ""), cid: String(p.cid || ""), ct: okTime(p.ct), notes: String(p.notes || p.n || ""), lk: !!p.lk, ts: Number(p.sts || p.ts) || 0 });
  async function findSub(c, id, uidHint) {
    const s = await findSub0(c, id, uidHint); if (!s) return s;
    s.acc = s.uid && !s.uid.startsWith("noacc_") ? await userName(c.sa, s.uid) : ""; if (s.acc) s.d.user = playerName(s.acc); return s;
  }
  async function findSub0(c, id, uidHint) {
    if (!okPid(id)) throw bad("That isn't a submission.");
    const p = await fsGet(c.sa, "pending/" + id);
    if (p) { const q = (await queueDoc(c))[id] || null; return { id, where: "pending", d: details(p), raw: p, by: String(p.by || ""), uid: okUid(p.uid) ? String(p.uid) : "", status: TO_STATUS[(q && q.s) || "pending"] || "Pending", q, hist: null }; }
    let u = okUid(uidHint) ? String(uidHint) : "", hist = await fsGet(c.sa, "subhist/" + id);
    if (!u && hist) u = String(hist.uid || "");
    let doc = u ? await fsGet(c.sa, "recuser/" + u) : null;
    if (!(doc && doc.d && doc.d[id])) { const all = await fsList(c.sa, "recuser", 1800); doc = all.find((x) => x.d && x.d[id]) || null; u = doc ? doc._id : ""; }
    const r = doc && doc.d && doc.d[id]; if (!r) return null;
    return { id, where: "decided", d: details(Object.assign({}, r, { ts: r.sts || r.ts })), raw: r, by: "", uid: u, status: TO_STATUS[r.s] || "Denied", q: null, hist };
  }
  const histList = (x) => { try { const l = JSON.parse(String((x && x.h) || "[]")); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  // AREDL's history rows, newest first: { t, status, user_notes, reviewer_notes, private_notes, reviewer, locked, ...details }
  function historyOf(s, who) {
    const p = s.raw, own = { mobile: s.d.dev === "Mobile", mod: s.d.mod, cid: s.d.cid, ct: s.d.ct, video: s.d.video, raw: s.d.raw }, rows = [];
    const o = s.q && s.q.o ? details(s.q.o) : null, first = o ? { mobile: o.dev === "Mobile", mod: o.mod, cid: o.cid, ct: o.ct, video: o.video, raw: o.raw } : own;
    if (p.prevS) { if (p.prevSt) rows.push({ t: +p.prevSt, status: "Pending", user_notes: String(p.prevN || ""), ...first }); rows.push({ t: +p.prevT || 0, status: p.prevS === "accepted" ? "Accepted" : "Denied", reviewer_notes: String(p.prevR || ""), ...first }); }
    rows.push({ t: s.d.ts, status: "Pending", user_notes: s.d.notes, ...first });
    let st = "Pending", cur = first, lk = !!(o ? o.lk : s.where === "pending" && !(s.q && s.q.h || []).some((e) => e.d) && s.d.lk);
    for (const e of s.q ? arr(s.q.h) : histList(s.hist)) {
      if (e.d) { const d = details(Object.assign({}, e.d)); cur = { mobile: d.dev === "Mobile", mod: d.mod, cid: d.cid, ct: d.ct, video: d.video, raw: d.raw }; lk = d.lk; }
      st = e.s || oldStatus(String(e.x || "")) || st;
      rows.push({ t: +e.t || 0, status: st, reviewer_notes: String(e.rn || ""), private_notes: String(e.pn || ""), reviewer: st === "Pending" && !e.s ? null : who(e.by, e.bn), locked: lk, ...cur });
    }
    if (s.where === "decided" && !(s.hist && histList(s.hist).some((e) => e.s === s.status))) rows.push({ t: +p.ts || 0, status: s.status, reviewer_notes: String(p.r || ""), private_notes: String((s.hist || {}).pn || ""), reviewer: who("", p.by), ...own });
    return rows.reverse();
  }
  const subRow = (M, sup, id, p, q, who) => {
    const d = details(p), l = lvOf(M, d.lvl);
    return { id, uid: okUid(p.uid) ? String(p.uid) : "", created: d.ts, updated: Math.max(d.ts, Number(p.ed) || 0, Number(q && q.at) || 0), status: TO_STATUS[(q && q.s) || "pending"] || "Pending", level: levelRef(l, d.lvl), user: who(p.uid, d.user), reviewer: q && q.by ? who(q.by, q.bn) : null, mobile: d.dev === "Mobile", ct: d.ct, video: d.video, raw: !!d.raw, priority: inPrio(sup, p), notes: [d.notes, q && q.rn, q && q.pn].filter(Boolean).join("\n") };
  };
  const decidedRow = (M, sup, id, r, uid, who) => { const d = details(Object.assign({}, r, { ts: r.sts || r.ts })), l = lvOf(M, d.lvl); return { id, uid, created: d.ts, updated: Number(r.ts) || d.ts, status: TO_STATUS[r.s] || "Denied", level: levelRef(l, d.lvl, String(r.ln || "")), user: who(uid, d.user), reviewer: who("", r.by), mobile: d.dev === "Mobile", ct: d.ct, video: d.video, raw: !!d.raw, priority: inPrio(sup, { user: d.user }), notes: [d.notes, r.r].filter(Boolean).join("\n") }; };
  const allPending = async (c) => (await fsList(c.sa, "pending", 1800)).filter((p) => p.lvl != null).sort((x, y) => (x.ts || 0) - (y.ts || 0));
  const record = (M, lvl, u) => (M.ALL || M.BASE).find((r) => Number(r.lvl) === Number(lvl) && low(r.user) === low(u)) || null;
  /** the shift somebody is in right now, with how many submissions they decided in it */
  const shiftNow = async (c, sd, dec) => {
    const now = Date.now(), k = Object.keys(sd.s || {}).filter((id) => sd.s[id].u === c.uid && sd.s[id].a <= now && sd.s[id].b > now && !sd.s[id].x).sort((p, q) => sd.s[p].a - sd.s[q].a)[0];
    return k ? shiftOut(k, sd.s[k], dec) : null;
  };
  // staff/shifts: { s: { <id>: { u, n, a (start), b (end), g (target), c and st: completed count and status typed in by the staff, r: the weekly shift it comes from } },
  //                 w: { <id>: { u, n, d (0 = Monday), h, z (time zone), len (hours), g, at } } }
  const shiftOut = (id, s, dec, who = (u, n) => user(n, u)) => {
    const now = Date.now(), done = s.c != null ? Number(s.c) || 0 : Object.values(dec).filter((d) => d && d.u === s.u && d.t >= s.a && d.t <= s.b).length, goal = Number(s.g) || 0;
    return { id, user: who(s.u, s.n), start: s.a, end: s.b, done, goal, status: s.x ? "Excused" : s.st || (goal && done >= goal ? "Completed" : s.b > now ? "Running" : !goal ? "Completed" : "Expired") };
  };
  /** submissions somebody claimed more than two hours ago without deciding go back in the queue */
  async function releaseClaims(c) {
    let n = 0; const now = Date.now();
    await fsEdit(c.sa, "staff/queue", (doc) => {
      const q = (doc && doc.q) || {}, old = Object.keys(q).filter((id) => q[id] && q[id].s === "claimed" && Number(q[id].at) < now - 120 * 60000); n = old.length; if (!n) return null;
      return old.flatMap((id) => [[["q", id, "s"], "pending"], [["q", id, "by"], ""], [["q", id, "bn"], ""], [["q", id, "at"], now], [["q", id, "vq"], false], [["q", id, "h"], arr(q[id].h).concat([{ t: now, s: "Pending" }]).slice(-20)]]);
    });
    return n;
  }
  const zoneOff = (z, t) => { try { const p = {}; for (const x of new Intl.DateTimeFormat("en-US", { timeZone: z || "UTC", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(t))) p[x.type] = Number(x.value); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(t / 1000) * 1000) / 60000); } catch (e) { return 0; } };
  /** weekly shifts made with the old panel have no time zone, and their days count from Sunday */
  const plan = (w) => (w.z ? w : Object.assign({}, w, { d: ((Number(w.d) || 0) + 6) % 7, z: "UTC" }));
  /** when a weekly shift starts on the day (in its own time zone) that the time `t` falls on, or 0 when it isn't on that weekday */
  const startOn = (w, t) => { const l = new Date(t + zoneOff(w.z, t) * 60000); return startOnDay(w, Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate())); };
  /** the same for a calendar day, given as its midnight in UTC */
  const startOnDay = (w0, d) => { const w = plan(w0); if ((new Date(d).getUTCDay() + 6) % 7 !== Number(w.d)) return 0; const g = d + ((Number(w.h) || 0) * 60 + (Number(w.m) || 0)) * 60000; return g - zoneOff(w.z, g - zoneOff(w.z, g) * 60000) * 60000; };
  const fromWeekly = (id, w, a) => ["r_" + id + "_" + a.toString(36), { u: w.u, n: w.n || "", a, b: a + (Number(w.len) || 1) * 3600000, g: Number(w.g) || 0, r: id }];
  /** the planned shifts that have started since the last look become real shifts (AREDL does that every night) */
  async function catchUp(c, sd) {
    const now = Date.now(), add = []; if (!sd) return {}; const s = (sd.s = sd.s || {});
    for (const id of Object.keys(sd.w || {})) { const w = sd.w[id]; for (let k = 0; k < 8; k++) { const a = startOn(w, now - k * DAY); if (!a || a > now) continue; const [sid2, v] = fromWeekly(id, w, a); if (a >= (Number(w.at) || now) - 3600000 && !s[sid2] && !arr(sd.gone).includes(sid2)) { s[sid2] = v; add.push([["s", sid2], v]); } break; } }
    if (add.length) await fsSet(c.sa, "staff/shifts", add).catch(() => {});
    return sd;
  }

  const ACT = {
    // ---------- the frame around every page: what is waiting, whether submissions are open, your shift ----------
    async adGetHome(c) {
      const see = (p) => c.st.perms.has(p), M = await model(c);
      const rev = see("submission_review"), [pend, merges, sw, sd0, dd, qd] = await Promise.all([rev ? allPending(c) : [], see("merge_review") ? fsList(c.sa, "mergereq", 200) : [], fsGet(c.sa, "staff/switch"), rev ? fsGet(c.sa, "staff/shifts") : null, rev ? fsGet(c.sa, "staff/decisions") : null, rev ? queueDoc(c) : {}]);
      const sd = sd0 ? await catchUp(c, sd0) : null;
      if (rev && Object.values(qd).some((x) => x && x.s === "claimed" && Number(x.at) < Date.now() - 120 * 60000)) await c.defer(releaseClaims(c));
      return { counts: { submissions: pend.filter((p) => lvOf(M, p.lvl)).length, merges: merges.filter((x) => (x.st || "pending") === "pending").length }, open: settingsOf(sw), shift: sd ? await shiftNow(c, sd, (dd || {}).d || {}) : null, me: user(playerName(c.name), c.uid, c.name) };
    },
    async adGetSubs(c) {
      c.need("submission_review");
      const [M, pend, q, sup, done] = await Promise.all([model(c), allPending(c), queueDoc(c), supporters(c.sa), fsList(c.sa, "recuser", 1800)]);
      const have = new Set(pend.map((p) => p._id)), old = done.flatMap((u) => Object.keys(u.d || {}).map((id) => [id, u.d[id], u._id])).filter(([id, r]) => r && !r.sup && !have.has(id) && (r.s === "accepted" || r.s === "declined"));
      const who = await namer(c, [...pend.flatMap((p) => { const x = q[p._id]; return [[p.uid, p.user || p.u], ...(x && x.by ? [[x.by, x.bn]] : [])]; }), ...old.flatMap(([, r, u]) => [[u, r.user || r.u], ["", r.by]])]);
      const rows = [...pend.map((p) => subRow(M, sup, p._id, p, q[p._id], who)), ...old.map(([id, r, u]) => decidedRow(M, sup, id, r, u, who))];
      return { rows };
    },
    async adGetSub(c) {
      c.need("submission_review");
      const id = String(c.body.id || ""), s = await findSub(c, id, c.body.uid); if (!s) throw fail(404, "gone", "That submission no longer exists.");
      const [M, sup, li, pend, did] = await Promise.all([model(c), supporters(c.sa), fsGet(c.sa, "levelinfo/" + s.d.lvl).catch(() => null), allPending(c), s.uid ? discordIdOf(c.sa, s.uid).catch(() => "") : ""]);
      const l = lvOf(M, s.d.lvl), mine = (M.ALL || M.BASE).filter((r) => low(r.user) === low(s.d.user)), have = record(M, s.d.lvl, s.d.user), info = lvlInfoPub(li || {}, true);
      // the queue: the ones nobody has claimed yet, those of supporters first
      let queue = null;
      if (s.where === "pending" && !(s.q && s.q.by)) { const qs = await queueDoc(c), pri = inPrio(sup, s.raw), line = pend.filter((p) => !(qs[p._id] && qs[p._id].by) && inPrio(sup, p) === pri && needRow(M, lvOf(M, p.lvl), !!l && isPlat(l))), at = line.findIndex((p) => p._id === id); if (at >= 0) queue = { position: at + 1, priority: pri }; }
      // the same video from somebody else
      const v = s.d.video, dupes = v ? [...pend.filter((p) => p._id !== id && okVideo(p.video) === v && low(p.user) !== low(s.d.user) && !(s.uid && p.uid === s.uid)).map((p) => ({ id: p._id, level: levelRef(lvOf(M, p.lvl), p.lvl), user: user(p.user, p.uid, p.by), created: Number(p.ts) || 0 })), ...(M.ALL || M.BASE).filter((r) => r.video === v && low(r.user) !== low(s.d.user)).map((r) => ({ record: r.lvl + "~" + low(r.user), level: levelRef(lvOf(M, r.lvl), r.lvl), user: user(r.user), created: Number(r.at) || 0 }))].slice(0, 10) : [];
      const pn = s.where === "pending" ? (s.q && s.q.pn) || "" : (s.hist || {}).pn || "", rn = s.where === "pending" ? (s.q && s.q.rn) || "" : String(s.raw.r || "");
      const who = await namer(c, [[s.uid, s.d.user], [(s.q || {}).by, (s.q || {}).bn], ["", s.where === "decided" ? s.raw.by : ""], ...(s.q ? arr(s.q.h) : histList(s.hist)).map((e) => [e.by, e.bn])]);
      return { sub: { id, uid: s.uid, created: s.d.ts, status: s.status, decided: s.where === "decided", level: levelRef(l, s.d.lvl, String(s.raw.ln || "")), user: Object.assign(who(s.uid, s.d.user) || user("Unknown"), did ? { discord: did } : {}), video: s.d.video, raw: s.d.raw, mobile: s.d.dev === "Mobile", mod: s.d.mod, cid: s.d.cid, ct: s.d.ct, user_notes: s.d.notes, locked: s.d.lk, reviewer_notes: rn, private_notes: pn, reviewer: s.where === "pending" ? (s.q && s.q.by ? who(s.q.by, s.q.bn) : null) : who("", s.raw.by) },
        history: historyOf(s, who), records: mine.length, existing: have ? { id: have.lvl + "~" + low(have.user) } : null, dupes, queue, notes: info.notes.filter((n) => n.k !== "other"), updates: info.updates, own: !!s.uid && s.uid === c.uid };
    },
    // the review form and the "Edit submission" sheet: { id, uid?, status?, reviewer_notes?, private_notes?, d?: the details, delete_record? }
    async adSubSave(c) {
      c.need("submission_review"); slow(c, "sub");
      const { sa, body, uid, name } = c, id = String(body.id || ""), s = await findSub(c, id, body.uid);
      if (!s) throw fail(404, "gone", "That submission no longer exists.");
      if (!c.admin && s.uid && s.uid === uid) throw bad("You cannot edit your own submission.", 403, "own");
      // AREDL's rule: without the "non self claimed" permission only what you claimed yourself, and raw footage needs its own permission
      if ((!c.st.perms.has("submission_edit_non_self_claimed") && (s.status !== "Claimed" || !s.q || s.q.by !== uid)) || (s.d.raw && !c.st.perms.has("submission_edit_with_raw_footage"))) throw bad(s.q && s.q.by && s.q.by !== uid ? (s.q.bn || "Someone") + " already claimed this submission." : "You do not have permission to edit this submission.", 403, "perm");
      const viaQueue = s.where === "pending" && s.q && s.q.vq && s.q.by === uid ? 1 : 0;
      const to = body.status === undefined ? s.status : String(body.status); if (!FROM_STATUS[to]) throw bad("Select a status.");
      const rn = body.reviewer_notes === undefined ? undefined : oneLine(body.reviewer_notes, 200), pn = body.private_notes === undefined ? undefined : lim(body.private_notes, 1000);
      const M = await model(c), l = lvOf(M, s.d.lvl), now = Date.now(), final = to === "Accepted" || to === "Denied", was = s.d, d = Object.assign({}, was);
      if (body.d && typeof body.d === "object") {
        const x = body.d, video = okVideo(x.video), raw = lim(x.raw, 400);
        if (!video) throw bad("Enter a valid completion link."); if (raw && !okVideo(raw)) throw bad("Enter a valid raw footage link.");
        Object.assign(d, { video: video.slice(0, 300), raw: raw.slice(0, 300), dev: x.mobile ? "Mobile" : "PC", mod: oneLine(x.mod, 40), cid: String(x.cid == null ? "" : x.cid).replace(/\D/g, "").slice(0, 12), ct: okTime(x.ct), lk: !!x.locked });
        if (!d.mod) throw bad("No valid mod menu selected.");
        if (l && isPlat(l) && !d.ct) throw bad("Completion time is required for platformer submissions.");
      }
      const changed = ["video", "raw", "dev", "mod", "cid", "ct", "lk"].some((k) => d[k] !== was[k]), store = { video: d.video, raw: d.raw, dev: d.dev, mod: d.mod, cid: d.cid, ct: d.ct, lk: d.lk };
      const oldRn = s.where === "pending" ? (s.q && s.q.rn) || "" : String(s.raw.r || ""), oldPn = (s.where === "pending" ? s.q && s.q.pn : (s.hist || {}).pn) || "", nRn = rn === undefined ? oldRn : rn, nPn = pn === undefined ? oldPn : pn;
      if (to === s.status && !changed && nRn === oldRn && nPn === oldPn && !body.delete_record) return { same: true };
      if (to === "Accepted" && !l) throw bad("This level is no longer on the list, so this submission can only be denied.", 409);
      const step = Object.assign({ t: now, bn: name, by: uid, s: to }, nRn ? { rn: nRn } : {}, nPn ? { pn: nPn } : {}, changed ? { d: store } : {});
      const hist = (s.where === "pending" ? arr(s.q && s.q.h) : histList(s.hist)).concat([step]).slice(-20), keepHist = async (u) => fsSet(sa, "subhist/" + id, [[["uid"], u], [["h"], JSON.stringify(hist)], [["rn"], nRn], [["pn"], nPn], [["ts"], now]]);
      const orig = s.where === "pending" && changed && !(s.q && s.q.o) ? { o: { video: was.video, raw: was.raw, dev: was.dev, mod: was.mod, cid: was.cid, ct: was.ct, lk: was.lk } } : {};

      if (!final) {
        const q = { s: FROM_STATUS[to], at: now, h: hist, rn: nRn, pn: nPn, pnb: nPn ? (nPn !== oldPn ? name : (s.q && s.q.pnb) || name) : "", by: to === "Pending" ? "" : uid, bn: to === "Pending" ? "" : name, vq: to !== "Pending" && !!viaQueue, ...orig };
        const W = [["staff/queue", Object.keys(q).map((k) => [["q", id, k], q[k]])]];
        if (s.where === "pending") { if (changed) W.push(["pending/" + id, Object.keys(store).map((k) => [[k], store[k]])]); }
        else { // a decided submission goes back in the queue
          W.push(["pending/" + id, [[["lvl"], was.lvl], [["user"], was.user], [["uid"], s.uid.startsWith("noacc_") ? "" : s.uid], [["by"], (s.uid && !s.uid.startsWith("noacc_") && (await userName(sa, s.uid))) || was.user], [["ts"], was.ts || now], [["notes"], was.notes], ...Object.keys(store).map((k) => [[k], store[k]])]], ["recuser/" + s.uid, [[["d", id], undefined]]], ["subhist/" + id, null]);
          const dd = ((await fsGet(sa, "staff/decisions")) || {}).d || {}; if (dd[id]) W.push(["staff/decisions", [[["d", id], undefined], [["d", "x_" + id.slice(-20) + "_" + now.toString(36)], dd[id]]]]); // the statistics keep the first decision
        }
        if (to === "UnderConsideration" && s.status !== to) { const e = [["d", "u_" + id.slice(-20) + "_" + now.toString(36)], { u: uid, n: name, s: "consider", t: now, l: Number(was.lvl) || 0, q: viaQueue }], at = W.find((w) => w[0] === "staff/decisions"); if (at) at[1].push(e); else W.push(["staff/decisions", [e]]); }
        await fsSaveAll(sa, W);
        if (to === "UnderConsideration" && s.status !== to && s.uid) await c.defer(bellAdd(sa, s.uid, { k: "uc", lvl: was.lvl }));
        if (s.where === "decided") await c.defer(modLog(sa, name, "subReopen", was.user, (l && l.name) || "", { list: listOf(l), diff: { status: [s.status, to] } }));
        return {};
      }
      // accepted or denied
      const again = s.where === "decided" && s.status === to, tuid = s.uid || "noacc_" + low(was.user).replace(/[^a-z0-9_-]/g, "_");
      if (to === "Accepted" && (!again || changed)) await fsSaveAll(sa, [["approved/s" + sid(), [[["lvl"], was.lvl], [["user"], oneLine(was.user, 30)], [["video"], d.video], [["ts"], now], [["by"], name], [["dev"], d.dev === "Mobile" ? "Mobile" : "PC"], ...(d.ct ? [[["ct"], d.ct]] : []), ...(was.ts ? [[["sa"], was.ts]] : [])]]]);
      const src = { lvl: was.lvl, user: was.user, uid: s.uid, by: s.by || was.user, video: d.video, raw: d.raw, dev: d.dev, mod: d.mod, cid: d.cid, ct: d.ct, notes: was.notes, ts: was.ts };
      if (again) await fsSet(sa, "recuser/" + tuid, [[["d", id, "r"], nRn], ...(changed ? [[["d", id, "v"], d.video], [["d", id, "raw"], d.raw], [["d", id, "dev"], d.dev], [["d", id, "mod"], d.mod], [["d", id, "cid"], d.cid], [["d", id, "ct"], d.ct || undefined]] : [])]);
      else await recDecideCore(sa, { id, decision: FROM_STATUS[to], reason: nRn, ln: (l && l.name) || "" }, uid, name, c.defer, c.bot, { src, pn: nPn, tuid, q: viaQueue });
      if (s.where === "pending") { await fsDelete(sa, "pending/" + id); await fsSet(sa, "staff/queue", [[["q", id], undefined]]).catch(() => {}); }
      await keepHist(tuid);
      if (to === "Denied" && body.delete_record && record(M, was.lvl, was.user)) { const r = record(M, was.lvl, was.user); await fsSaveAll(sa, [["approved/r" + sid(), [[["rm"], true], [["lvl"], r.lvl], [["user"], r.user], [["ts"], now + 1], [["by"], name]]]]); }
      if (!again) await c.defer(auditPost(c, to === "Accepted" ? "recAccept" : "recDecline", was.user, (l && l.name) || "", { list: listOf(l), diff: { status: [s.status, to], ...(nRn ? { reviewer_notes: ["", nRn] } : {}) } }));
      await refresh(c);
      return { decided: to };
    },
    async adSubClaim(c) { // AREDL's "Claim a submission": chance decides (Admin > Submission Settings) between the supporters' queue and the normal one, and between all submissions and those without raw footage
      c.need("submission_review"); slow(c, "claim", 20); const list = c.body.list === "platformer" ? "platformer" : "classic", now = Date.now();
      const [M, pend, sup, sw] = await Promise.all([model(c), allPending(c), supporters(c.sa), fsGet(c.sa, "staff/switch")]), set = claimSettings(sw, list), rawOk = c.st.perms.has("submission_edit_with_raw_footage"), full = rawOk && Math.random() * 100 < set.full, prio = Math.random() * 100 < set.prio; let got = null;
      const mine = pend.filter((p) => needRow(M, lvOf(M, p.lvl), list === "platformer") && String(p.uid || "") !== c.uid); // never your own
      await fsEdit(c.sa, "staff/queue", (doc) => {
        const q = (doc && doc.q) || {}, st = (p) => (q[p._id] && q[p._id].s) || "pending", inQueue = (p, all) => (all ? st(p) === "pending" || st(p) === "review" : st(p) === "pending" && !p.raw), next = (all, pr) => mine.find((p) => inQueue(p, all) && !!inPrio(sup, p) === pr); got = null;
        for (const pr of [prio, !prio]) { got = next(full, pr) || (rawOk && !full ? next(true, pr) : null) || null; if (got) break; }
        if (!got) return null; const id = got._id, h = arr((q[id] || {}).h).concat([{ t: now, bn: c.name, by: c.uid, s: "Claimed" }]).slice(-20);
        return [[["q", id, "s"], "claimed"], [["q", id, "by"], c.uid], [["q", id, "bn"], c.name], [["q", id, "at"], now], [["q", id, "vq"], true], [["q", id, "h"], h]];
      });
      if (!got) throw fail(404, "none", "There are no submissions to claim.");
      return { id: got._id };
    },
    async adSubAdd(c) { // "Create submission": one for somebody else
      c.need("submission_review"); c.need("submission_edit_non_self_claimed"); slow(c, "subadd", 30);
      const { sa, body, name } = c, M = await model(c), l = lvOf(M, body.lvl); if (!l) throw bad("No level selected.");
      const who = oneLine(body.user, 30).trim(); if (!who) throw bad("No submitter selected.");
      const video = okVideo(body.video), raw = lim(body.raw, 400), mod = oneLine(body.mod, 40), ct = okTime(body.ct), plat = isPlat(l), status = FROM_STATUS[body.status] ? String(body.status) : "Pending";
      if (!video) throw bad("No completion video URL provided."); if (raw && !okVideo(raw)) throw bad("Enter a valid raw footage link."); if (!mod) throw bad("No valid mod menu selected."); if (plat && !ct) throw bad("Completion time is required for platformer submissions.");
      const u = (await uidOf(sa, who)) || (await accountOfPlayer(c, who)), id = "p" + sid() + sid().slice(-4);
      await fsSet(sa, "pending/" + id, [[["lvl"], l.id], [["user"], who], [["video"], video], [["ts"], Date.now()], [["uid"], u || ""], [["by"], (u && (await userName(sa, u))) || who], [["dev"], body.mobile ? "Mobile" : "PC"], [["mod"], mod], [["cid"], String(body.cid == null ? "" : body.cid).replace(/\D/g, "").slice(0, 12)], [["raw"], raw.slice(0, 300)], [["notes"], ""], [["lk"], !!body.locked], ...(ct ? [[["ct"], ct]] : [])]);
      await c.defer(modLog(sa, name, "subAdd", who, l.name, { list: listOf(l) }));
      if (status !== "Pending" || body.reviewer_notes) await ACT.adSubSave(Object.assign({}, c, { body: { id, status, reviewer_notes: body.reviewer_notes || "" } }));
      return { id };
    },
    async adSubDel(c) {
      c.need("submission_review"); c.need("submission_edit_non_self_claimed"); slow(c, "subdel", 60);
      const { sa } = c, id = String(c.body.id || ""), s = await findSub(c, id, c.body.uid); if (!s) return { gone: true };
      const M = await model(c), l = lvOf(M, s.d.lvl);
      if (s.where === "pending") await fsSaveAll(sa, [["pending/" + id, null], ["staff/queue", [[["q", id], undefined]]]]);
      else await fsSaveAll(sa, [["recuser/" + s.uid, [[["d", id], undefined]]], ["subhist/" + id, null]]);
      await c.defer(modLog(sa, c.name, "subDel", s.d.user, (l && l.name) || "", { list: listOf(l), diff: { status: [s.status, "Deleted"] } }));
      return {};
    },
  };
  const listOf = (l) => (l && isPlat(l) ? "platformer" : "classic");
  // an account whose player has another name ("Peedinmynockets" is "zZephyrGMD" on the list)
  async function accountOfPlayer(c, player) { for (const acc of Object.keys(LINKS)) if (low(LINKS[acc]) === low(player)) { const u = await uidOf(c.sa, acc); if (u) return u; } return ""; }
  function settingsOf(sw) { const s = sw || {}, one = (k) => ({ open: (s[k] !== undefined ? s[k] : s.open) !== false }); return { classic: one("oc").open, platformer: one("op").open, why: String(s.why || "") }; }

  // ---------- records ----------
  const recId = (r) => r.lvl + "~" + low(r.user);
  const recBy = (M, id) => { const i = String(id || "").indexOf("~"); return i > 0 ? record(M, String(id).slice(0, i), String(id).slice(i + 1)) : null; };
  const recRow = (M, r) => { const l = lvOf(M, r.lvl); return { id: recId(r), level: levelRef(l, r.lvl), user: user(r.user), created: +r.cr || +r.at || 0, updated: +r.up || +r.at || 0, achieved: +r.at || 0, mobile: r.dev === "Mobile", ct: +r.ct || 0, ct_verified: r.cv !== false, video: String(r.video || ""), hidden: !!r.hv, verification: !!l && low(l.verifier) === low(r.user) }; };
  /** what the records form sends: checked, in the names the records are saved with */
  const recIn = (b, l) => {
    const v = lim(b.video, 400); if (v && !okVideo(v)) throw bad("Enter a valid completion link.");
    const ct = okTime(b.ct); if (isPlat(l) && !ct) throw bad("Completion time is required for platformer records.");
    const at = Math.round(Number(b.achieved) || 0); if (at && (at < 0 || at > Date.now() + DAY)) throw bad("The achieved date can't be in the future.");
    return { video: v.slice(0, 300), dev: b.mobile ? "Mobile" : "PC", ct, at, hv: !!b.hidden, cv: b.ct_verified !== false };
  };
  const verifierWrites = (M, l, name, on) => { // "Verification": this record is the level's verification
    const mine = low(l.verifier) === low(name); if (on === mine) return [];
    return levelPatch(M, l, { verifier: on ? name : "" });
  };
  /** saves some fields of a level: [["approved/cfg_levels", entries]] */
  const levelPatch = (M, l, p) => { const k = String(l._k), at = M.addedKeys && M.addedKeys.has(k) ? "added" : "patch"; return [["approved/cfg_levels", [[["cfg"], "levels"], ...Object.keys(p).map((f) => [[at, k, f], p[f]]), [["ts"], Date.now()]]]]; };
  Object.assign(ACT, {
    async adGetRecs(c) { c.need("record_modify"); const M = await model(c); return { rows: (M.ALL || M.BASE).filter((r) => lvOf(M, r.lvl)).map((r) => recRow(M, r)) }; },
    async adGetRec(c) {
      c.need("record_modify"); const M = await model(c), r = recBy(M, c.body.id); if (!r) throw fail(404, "gone", "That record no longer exists.");
      const u = (await uidOf(c.sa, r.user)) || (await accountOfPlayer(c, r.user)), [did, acc, ru] = u ? await Promise.all([discordIdOf(c.sa, u).catch(() => ""), userName(c.sa, u), fsGet(c.sa, "recuser/" + u)]) : ["", "", null];
      const d = (ru && ru.d) || {}, sub = Object.keys(d).filter((k) => !d[k].sup && d[k].s === "accepted" && Number(d[k].lvl) === Number(r.lvl)).sort((a, b) => d[b].ts - d[a].ts)[0] || "", row = recRow(M, r);
      return { record: Object.assign(row, { user: Object.assign(user(r.user, u, acc), did ? { discord: did } : {}), submission: sub }), own: u === c.uid };
    },
    async adRecSave(c) { // { id } changes a record, { lvl, user } makes one
      c.need("record_modify"); slow(c, "rec", 60);
      const { sa, body, name } = c, M = await model(c, true); if (!M.loaded) throw fail(503, "busy", "Couldn't read the records. Nothing was changed, try again.");
      const old = body.id ? recBy(M, body.id) : null; if (body.id && !old) throw fail(404, "gone", "That record no longer exists.");
      const l = lvOf(M, old ? old.lvl : body.lvl); if (!l) throw bad("No level selected.");
      const who = old ? old.user : oneLine(body.user, 30).trim(); if (!who) throw bad("No submitter selected.");
      if (!old && record(M, l.id, who)) throw bad(who + " already has a record on " + l.name + ".", 409);
      const v = recIn(body, l), now = Date.now(), W = [], add = (e) => W.push(["approved/s" + sid() + W.length, [[["lvl"], l.id], [["user"], who], [["by"], name], ...e]]);
      if (!old) add([[["video"], v.video], [["ts"], now], [["dev"], v.dev], ...(v.ct ? [[["ct"], v.ct]] : []), ...(v.at ? [[["at"], v.at]] : []), ...(v.hv ? [[["hv"], true]] : []), ...(v.cv ? [] : [[["cv"], false]])]);
      else {
        add([[["video"], v.video], ...(v.video ? [] : [[["nv"], true]]), [["ts"], now], [["dev"], v.dev], [["hv"], v.hv], ...(v.ct ? [[["ct"], v.ct]] : []), ...(body.ct_verified === undefined ? [] : [[["cv"], v.cv]])]);
        if (v.at && v.at !== (+old.at || 0)) add([[["dt"], true], [["at"], v.at], [["ts"], now + 1]]);
      }
      if (body.verification !== undefined) W.push(...verifierWrites(M, l, who, !!body.verification));
      await fsSaveAll(sa, W); await refresh(c);
      const was = old && recRow(M, old), diff = {}; for (const [k, a, b] of old ? [["video_url", was.video, v.video], ["mobile", was.mobile, v.dev === "Mobile"], ["completion_time", was.ct, v.ct || was.ct], ["completion_time_verified", was.ct_verified, body.ct_verified === undefined ? was.ct_verified : v.cv], ["achieved_at", was.achieved, v.at || was.achieved], ["hide_video", was.hidden, v.hv], ["is_verification", was.verification, body.verification === undefined ? was.verification : !!body.verification]] : []) if (a !== b) diff[k] = [k === "achieved_at" && a ? new Date(a).toISOString() : a, k === "achieved_at" && b ? new Date(b).toISOString() : b];
      await c.defer(old ? modLog(sa, name, "recEdit", who, l.name, { list: listOf(l), diff }) : auditPost(c, "recAdd", who, l.name, { list: listOf(l), diff: { video_url: [null, v.video] } }));
      return { id: l.id + "~" + low(who) };
    },
    async adRecDel(c) {
      c.need("record_modify"); slow(c, "recdel", 60);
      const M = await model(c, true), r = recBy(M, c.body.id); if (!r) return { gone: true };
      const l = lvOf(M, r.lvl), now = Date.now(), W = [["approved/r" + sid(), [[["rm"], true], [["lvl"], r.lvl], [["user"], r.user], [["ts"], now], [["by"], c.name]]]];
      // AREDL: the submission it came from is denied
      const u = (await uidOf(c.sa, r.user)) || (await accountOfPlayer(c, r.user)), d = u ? ((await fsGet(c.sa, "recuser/" + u)) || {}).d || {} : {};
      for (const k of Object.keys(d)) if (d[k].s === "accepted" && !d[k].sup && Number(d[k].lvl) === Number(r.lvl)) W.push(["recuser/" + u, [[["d", k, "s"], "declined"], [["d", k, "by"], c.name], [["d", k, "ts"], now], [["d", k, "r"], "This record was removed by the list team."]]]);
      await fsSaveAll(c.sa, W); await refresh(c);
      await c.defer(modLog(c.sa, c.name, "recRemove", r.user, (l && l.name) || "", { list: listOf(l), diff: { video_url: [String(r.video || ""), null] } }));
      return {};
    },
    async adRecBulk(c) { // many at once: { rows: [{ user, lvl, video }] }
      c.need("record_modify"); slow(c, "bulk", 6);
      const M = await model(c, true), rows = arr(c.body.rows).slice(0, 200), W = [], seen = new Set(), now = Date.now(); let dup = 0;
      for (const x of rows) {
        const l = lvOf(M, x && x.lvl), who = oneLine(x && x.user, 30).trim(); if (!l || !who) continue; const k = l.id + "~" + low(who);
        if (record(M, l.id, who) || seen.has(k)) { dup++; continue; } seen.add(k);
        W.push(["approved/b" + sid() + W.length, [[["lvl"], l.id], [["user"], who], [["video"], okVideo(x.video)], [["ts"], now + W.length], [["by"], c.name]]]);
      }
      if (W.length) { await fsSaveAll(c.sa, W); await refresh(c); await c.defer(modLog(c.sa, c.name, "recAdd", W.length + (W.length === 1 ? " record" : " records"), "added at once")); }
      return { added: W.length, dup };
    },
  });
  // ---------- merges: a player asks for a placeholder's records to become theirs, or the staff put two players together ----------
  const mergeRow = (x, c, who) => ({ id: x._id, primary: who(x._id, x.name), secondary: user(x.target || ""), created: Number(x.ts) || 0, updated: Number(x.up || x.ts) || 0, status: x.st === "declined" ? "Denied" : x.st === "done" ? "Accepted" : x.by ? "Claimed" : "Pending", claimer: x.by ? who(x.by, x.bn) : null, mine: x.by === c.uid }), mergeNames = (c, l) => namer(c, l.flatMap((x) => [[x._id, x.name], ...(x.by ? [[x.by, x.bn]] : [])]));
  const summary = async (c, M, tbl, name, u) => { const s = mergeSummary(M, tbl, name), acc = u || (await uidOf(c.sa, name)) || (await accountOfPlayer(c, name)); return Object.assign(s, { username: acc ? await userName(c.sa, acc) : name, placeholder: !acc, discord: acc ? await discordIdOf(c.sa, acc).catch(() => "") : "", banned: !!M.bans[low(name)] }); };
  /** moves everything `from` has to `to`; `more`: other documents saved together with it */
  async function mergeInto(c, from, to, more) {
    if (low(from) === low(to)) throw bad("Both names are the same.", 409);
    const M = await model(c, true); if (!M.loaded) throw fail(503, "busy", "Couldn't read the records. Nothing was changed, try again.");
    const [levels, soon, players, badges, clans, team, pending] = await Promise.all([...["levels", "soon", "players", "badges", "clans", "team"].map((k) => fsGet(c.sa, "approved/cfg_" + k)), fsList(c.sa, "pending", 400)]);
    const now = Date.now(), plan = planMerge({ M, docs: { levels, soon, players, badges, clans, team, pending }, from, to, by: c.name, now, newId: () => "m" + mkId().replace(/[^A-Za-z0-9]/g, "") });
    if (plan.writes.length > 480) throw bad("That player has too many records to merge at once.", 413);
    await fsSaveAll(c.sa, [...plan.writes, ...(more ? more(plan, now) : [])]); clansChanged(); await refresh(c);
    return plan.moved;
  }
  const mergeReq = async (c) => { const id = String(c.body.id || ""); if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) throw bad("That isn't a merge request."); const q = await fsGet(c.sa, "mergereq/" + id); if (!q) throw fail(404, "gone", "That merge request no longer exists."); return Object.assign({ _id: id }, q); };
  Object.assign(ACT, {
    async adGetMerges(c) { c.need("merge_review"); const l = await fsList(c.sa, "mergereq", 400), who = await mergeNames(c, l); return { rows: l.map((x) => mergeRow(x, c, who)).sort((a, b) => b.updated - a.updated) }; },
    async adGetMerge(c) {
      c.need("merge_review"); const q = await mergeReq(c), [M, tbl] = await Promise.all([model(c), loadPts(c.env, c.origin)]), acc = await userName(c.sa, q._id);
      const [primary, secondary] = await Promise.all([summary(c, M, tbl, playerName(acc || q.name || ""), q._id), summary(c, M, tbl, String(q.target || ""))]);
      return { request: mergeRow(q, c, await mergeNames(c, [q])), primary, secondary, account: !!acc };
    },
    async adGetSummary(c) { c.need("direct_merge"); const [M, tbl] = await Promise.all([model(c), loadPts(c.env, c.origin)]), n = oneLine(c.body.name, 40).trim(); if (!n) throw bad("Select a user."); return { user: await summary(c, M, tbl, n) }; },
    async adMergeClaim(c) { // the oldest one nobody has yet
      c.need("merge_review"); const all = (await fsList(c.sa, "mergereq", 400)).filter((x) => (x.st || "pending") === "pending").sort((a, b) => (a.ts || 0) - (b.ts || 0)), got = all.find((x) => x.by === c.uid) || all.find((x) => !x.by);
      if (!got) throw fail(404, "none", "There are no merge requests to claim.");
      if (got.by !== c.uid) await fsSet(c.sa, "mergereq/" + got._id, [[["by"], c.uid], [["bn"], c.name], [["up"], Date.now()]]);
      return { id: got._id };
    },
    async adMergeUnclaim(c) { c.need("merge_review"); const q = await mergeReq(c); await fsSet(c.sa, "mergereq/" + q._id, [[["by"], undefined], [["bn"], undefined], [["up"], Date.now()]]); return {}; },
    async adMergeReject(c) {
      c.need("merge_review"); const q = await mergeReq(c); if (q.st === "done") throw bad("This merge request was already accepted.", 409, "done"); if (q.st === "declined") return {};
      await fsSet(c.sa, "mergereq/" + q._id, [[["st"], "declined"], [["by"], undefined], [["bn"], undefined], [["dn"], c.name], [["up"], Date.now()]]);
      await c.defer(Promise.all([bellAdd(c.sa, q._id, { k: "mergeno", w: q.target }), modLog(c.sa, c.name, "mergeNo", q.target, "into " + q.name)])); return {};
    },
    async adMergeAccept(c) {
      c.need("merge_review"); slow(c, "merge", 10); const q = await mergeReq(c); if (q.st === "done") throw bad("This merge request was already accepted.", 409, "done");
      const acc = await userName(c.sa, q._id); if (!acc) throw bad("The account that asked for this no longer exists.", 409, "no-account");
      const moved = await mergeInto(c, String(q.target || ""), acc, (plan, now) => [["mergereq/" + q._id, [[["st"], "done"], [["by"], undefined], [["bn"], undefined], [["dn"], c.name], [["up"], now], [["mv"], plan.moved]]]]);
      await c.defer(Promise.all([bellAdd(c.sa, q._id, { k: "mergeok", w: q.target }), modLog(c.sa, c.name, "mergeOk", q.target, "into " + acc)])); return { moved };
    },
    async adMergeDirect(c) {
      c.need("direct_merge"); slow(c, "merge", 10); const to = oneLine(c.body.primary, 40).trim(), from = oneLine(c.body.secondary, 40).trim(); if (!to || !from) throw bad("Select both users.");
      if (await uidOf(c.sa, from)) throw bad(from + " has an account. Only a placeholder can be merged into another user.", 409);
      const moved = await mergeInto(c, from, to); await c.defer(modLog(c.sa, c.name, "mergeOk", from, "into " + to)); return { moved };
    },
  });
  // ---------- users: accounts, and placeholder players who only have a name on the list ----------
  // approved/cfg_people { names: { <lowercase name>: { n, t, by, bio } } }: placeholders made here (they may have no records yet)
  async function everyone(c) {
    const [M, accs, un] = await Promise.all([model(c), fsList(c.sa, "users", 1800), readUnranked(c.sa).catch(() => ({ v: [], p: [] }))]), out = new Map(), count = {};
    for (const r of M.ALL || M.BASE) { const k = low(r.user); count[k] = (count[k] || 0) + 1; }
    const full = new Set(un.v.map(low)), part = new Set(un.p.map(low)), put = (name, more) => {
      const k = low(name); if (!k || k === "__unverified" || out.has(k)) return false;
      const pl = M.players[k] || {}, cl = arr(M.clans).find((x) => arr(x.members).some((m) => low(nameOf(m)) === k)), acc = low((more && more.username) || name);
      out.set(k, Object.assign({ name: String(name), country: pl.cc || "us", clan: cl ? { id: String(cl.id || slugOf(cl.tag || cl.name)), tag: String(cl.tag || ""), name: String(cl.name || cl.tag || "") } : null, created_at: 0, status: M.bans[k] ? 3 : full.has(acc) || full.has(k) ? (part.has(acc) || part.has(k) ? 1 : 2) : 0, placeholder: true, picture: /^(data:image|https?:|\/)/.test(M.avatars[k] || "") ? "1" : "", records: count[k] || 0 }, more)); return true;
    };
    // an account whose player has another name on the list is shown under the player's name, unless that name has its own account
    const names = new Set(accs.map((a) => low(a.username)));
    for (const a of accs) { if (!a.username) continue; const pn = playerName(a.username), more = { uid: a._id, created_at: Number(a.ts) || 0, placeholder: false }; put(low(pn) !== low(a.username) && !names.has(low(pn)) ? pn : a.username, Object.assign(more, low(pn) !== low(a.username) && !names.has(low(pn)) ? { username: a.username } : {})); }
    for (const k of Object.keys(M.people || {})) put(M.people[k].n || k, { created_at: Number(M.people[k].t) || 0 });
    for (const r of M.ALL || M.BASE) put(r.user);
    for (const l of M.LEVELS) { put(l.verifier); put(l.publisher); for (const x of arr(l.creators)) put(nameOf(x)); }
    for (const x of arr(M.clans)) for (const m of arr(x.members)) put(nameOf(m));
    for (const k of Object.keys(M.bans)) put(M.bans[k].name || k);
    return [...out.values()].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  }
  const findUser = async (c, name) => { const k = low(name), l = await everyone(c), u = l.find((x) => low(x.name) === k) || l.find((x) => low(x.username) === k); if (!u) throw fail(404, "gone", "There is no user called " + oneLine(name, 40) + "."); return u; };
  const bansOf = async (c, name) => { const k = low(name), raw = await fsGet(c.sa, "banlog/" + k), l = await banLog(c.sa, k); let notes = {}; try { for (const b of JSON.parse(String((raw || {}).l || "[]"))) if (b && b.sn) notes[b.t] = String(b.sn); } catch (e) { /* none */ } return l.map((b) => Object.assign(b, { notes: notes[b.t] || "" })); };
  const saveBans = (name, l) => ["banlog/" + low(name), [[["n"], name], [["l"], JSON.stringify(l.slice(0, 30).map((b) => ({ t: b.t, why: b.why, until: b.until, by: b.by, end: b.end, ...(b.notes ? { sn: b.notes } : {}) })))]]];
  /** nobody but the owner bans or deletes an admin, and nobody the owner */
  const guard = async (c, u, what) => { if (!u.uid) return; if (await isOwnerUid(c.sa, u.uid)) throw bad("You can't " + what + " the owner.", 403, "owner"); if ((await isAdmin(c.sa, u.uid)) && !(await isOwnerUid(c.sa, c.uid))) throw bad("Only the owner can " + what + " an admin.", 403, "admin"); };
  Object.assign(ACT, {
    async adGetUsers(c) { return { users: await everyone(c) }; },
    async adGetUser(c) {
      const u = await findUser(c, c.body.name), M = await model(c), [px, prof, rd, did] = await Promise.all([u.uid ? fsGet(c.sa, "profx/" + u.uid) : null, u.uid ? fsGet(c.sa, "profiles/" + low(u.username || u.name)) : null, rolesOf(c), u.uid ? discordIdOf(c.sa, u.uid).catch(() => "") : ""]);
      return { user: Object.assign(u, did ? { discord: did } : {}), description: u.uid ? String((px || {}).bio || "") : String(((M.people || {})[low(u.name)] || {}).bio || ""), roles: rd.filter((r) => r.users.some((x) => low(x.name) === low(u.name))), own_picture: /^(data:image|https:)/.test(String((prof || {}).avatar || "")), bans: c.st.perms.has("user_ban") ? await bansOf(c, u.name) : [] };
    },
    async adUserAdd(c) {
      if (!c.st.perms.has("placeholder_create")) c.need("user_modify"); slow(c, "useradd", 30);
      const n = String(c.body.name || "").trim(); if (!/^[^<>"`\\/\u0000-\u001f.]{1,30}$/.test(n)) throw bad("Names are 1-30 characters, without < > \" ` . / or \\");
      if ((await everyone(c)).some((u) => low(u.name) === low(n) || low(u.username) === low(n))) throw bad("There already is a user called " + n + ".", 409, "taken");
      await fsSet(c.sa, "approved/cfg_people", [[["cfg"], "people"], [["names", low(n)], { n, t: Date.now(), by: c.name }], [["ts"], Date.now()]]);
      await refresh(c); await c.defer(modLog(c.sa, c.name, "userAdd", n, "", {})); return { user: { name: n } };
    },
    async adUserSave(c) { // { name, description, country, roles: [role ids], picture: a picture, "" to take it off }
      c.need("user_modify"); slow(c, "user", 40); const u = await findUser(c, c.body.name), M = await model(c), k = low(u.name), now = Date.now(), W = [], b = c.body, diff = {};
      if (b.country !== undefined) {
        const cc = low(b.country), was = M.players[k] || {}; if (cc && !/^[a-z]{2}$/.test(cc)) throw bad("Select a country.");
        if ((cc || "us") !== (was.cc || "us")) { const o = Object.assign({}, was, { t: now }); delete o.state; delete o.flag; if (cc && cc !== "us") o.cc = cc; else delete o.cc; W.push(["approved/cfg_players", [[["cfg"], "players"], [["players", k], o], [["ts"], now], [["by"], c.name]]]); diff.country = [was.cc || "us", cc || "us"]; }
      }
      if (b.description !== undefined) {
        const bio = oneLine(b.description, 300); if (u.uid) { const was = String(((await fsGet(c.sa, "profx/" + u.uid)) || {}).bio || ""); if (was !== bio) { W.push(["profx/" + u.uid, [[["bio"], bio || undefined]]]); diff.description = [was, bio]; } }
        else { const p = (M.people || {})[k] || {}; if (String(p.bio || "") !== bio) { W.push(["approved/cfg_people", [[["cfg"], "people"], [["names", k], Object.assign({ n: u.name, t: now, by: c.name }, p, bio ? { bio } : { bio: undefined })], [["ts"], now]]]); diff.description = [String(p.bio || ""), bio]; } }
      }
      if (b.picture !== undefined) {
        const pic = String(b.picture || ""); if (pic && !(/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(pic) && pic.length < 60000)) throw bad("That picture can't be used. Try a smaller one.");
        W.push(["approved/cfg_avatars", [[["cfg"], "avatars"], [["avatars", k], pic || undefined], [["ts"], now]]]); diff.picture = ["", pic ? "changed" : "removed"];
      }
      if (W.length) { // one entry per document: two changes of the same one are put together
        const by = new Map(); for (const [p, e] of W) by.set(p, (by.get(p) || []).filter((x) => x[0][0] !== "ts" && x[0][0] !== "cfg").concat(e)); await fsSaveAll(c.sa, [...by]);
      }
      if (Array.isArray(b.roles)) { const ch = await setRolesOf(c, u, b.roles.map(String)); if (ch) diff.roles = ch; }
      if (Object.keys(diff).length) { await refresh(c); await c.defer(modLog(c.sa, c.name, "userEdit", u.name, "", { diff })); }
      return {};
    },
    async adUserDel(c) { // placeholders only: their records (not verifications), country, picture, badges and clan place go
      c.need("user_modify"); slow(c, "userdel", 10); const u = await findUser(c, c.body.name), k = low(u.name); if (u.uid) throw bad(u.name + " has an account, so they can't be deleted here.", 409);
      const M = await model(c, true), [cl, tm] = await Promise.all([fsGet(c.sa, "approved/cfg_clans"), fsGet(c.sa, "approved/cfg_team")]), now = Date.now();
      const mine = (M.ALL || M.BASE).filter((r) => low(r.user) === k), kept = mine.filter((r) => { const l = lvOf(M, r.lvl); return l && low(l.verifier) === k; });
      const W = mine.filter((r) => !kept.includes(r)).map((r, i) => ["approved/r" + sid() + i, [[["rm"], true], [["lvl"], r.lvl], [["user"], r.user], [["ts"], now], [["by"], c.name]]]);
      W.push(["approved/cfg_people", [[["cfg"], "people"], [["names", k], undefined], [["ts"], now]]], ["approved/cfg_players", [[["cfg"], "players"], [["players", k], undefined], [["ts"], now]]], ["approved/cfg_avatars", [[["cfg"], "avatars"], [["avatars", k], undefined], [["ts"], now]]], ["approved/cfg_badges", [[["cfg"], "badges"], [["grants", k], undefined], [["ts"], now]]]);
      const clans = arr((cl || {}).clans); if (clans.some((x) => arr(x.members).some((m) => low(nameOf(m)) === k))) W.push(["approved/cfg_clans", [[["cfg"], "clans"], [["clans"], clans.map((x) => Object.assign({}, x, { members: arr(x.members).filter((m) => low(nameOf(m)) !== k), vice: arr(x.vice).filter((m) => low(nameOf(m)) !== k) }))], [["ts"], now]]]);
      const team = arr((tm || {}).team); if (team.some((t) => arr(t.names).some((n) => low(n) === k))) W.push(["approved/cfg_team", [[["cfg"], "team"], [["team"], team.map((t) => Object.assign({}, t, { names: arr(t.names).filter((n) => low(n) !== k) })).filter((t) => t.names.length)], [["ts"], now]]]);
      if (W.length > 480) throw bad("That user has too many records to delete at once.", 413);
      await fsSaveAll(c.sa, W); clansChanged(); await refresh(c); await c.defer(modLog(c.sa, c.name, "userDel", u.name, "", { diff: { records: [mine.length, kept.length] } })); return { kept: kept.length };
    },
    // bans: { name, reason, notes, until } starts one (it ends the one before), { name, t, reason, notes } changes one, adBanRevoke ends it
    async adBanAdd(c) {
      c.need("user_ban"); slow(c, "ban", 30); const u = await findUser(c, c.body.name), now = Date.now(), why = oneLine(c.body.reason, 300), until = Math.round(Number(c.body.until) || 0); await guard(c, u, "ban");
      if (!why) throw bad("Enter a ban reason."); if (until && until <= now) throw bad("The expiration date must be in the future.");
      const l = (await bansOf(c, u.name)).map((b) => (b.end ? b : Object.assign({}, b, { end: now }))); l.unshift({ t: now, why, until, by: c.name, end: 0, notes: lim(c.body.notes, 500) });
      await fsSaveAll(c.sa, [["approved/cfg_bans", [[["cfg"], "bans"], [["names", low(u.name)], { n: u.name, t: now, by: c.name, why, hold: true, ...(until ? { until } : {}) }], [["ts"], now]]], saveBans(u.name, l)]);
      const mine = (await allPending(c)).filter((p) => (u.uid && p.uid === u.uid) || low(p.user) === low(u.name)).slice(0, 40), why2 = "This submission has been automatically denied because this player has been list banned.", D2 = [], R2 = new Map();
      for (const p of mine) { const d = details(p), l2 = lvOf(await model(c), d.lvl), t = okUid(p.uid) ? String(p.uid) : "noacc_" + low(d.user).replace(/[^a-z0-9_-]/g, "_"); R2.set(t, [...(R2.get(t) || []), [["d", p._id], { lvl: d.lvl, ln: (l2 && l2.name) || "", u: d.user, v: d.video, s: "declined", r: why2, ts: now, by: c.name, sts: d.ts, dev: d.dev, mod: d.mod, cid: d.cid, raw: d.raw, n: d.notes, ...(d.ct ? { ct: d.ct } : {}) }]]); D2.push(["pending/" + p._id, null]); }
      if (mine.length) await fsSaveAll(c.sa, [...[...R2].map(([t, e]) => ["recuser/" + t, e]), ...D2, ["staff/queue", mine.map((p) => [["q", p._id], undefined])]]);
      await refresh(c); await c.defer(modLog(c.sa, c.name, "banAdd", u.name, why, { diff: { reason: [null, why], expires_at: [null, until ? new Date(until).toISOString() : "Permanent"] } })); return {};
    },
    async adBanEdit(c) {
      c.need("user_ban"); slow(c, "ban", 30); const u = await findUser(c, c.body.name), l = await bansOf(c, u.name), b = l.find((x) => x.t === Number(c.body.t)), why = oneLine(c.body.reason, 300); if (!b) throw fail(404, "gone", "That ban no longer exists."); if (!why) throw bad("Enter a ban reason."); await guard(c, u, "ban");
      const was = b.why; b.why = why; b.notes = lim(c.body.notes, 500); const W = [saveBans(u.name, l)]; if (!b.end) W.push(["approved/cfg_bans", [[["cfg"], "bans"], [["names", low(u.name), "why"], why], [["ts"], Date.now()]]]);
      await fsSaveAll(c.sa, W); await refresh(c); await c.defer(modLog(c.sa, c.name, "banEdit", u.name, why, { diff: { reason: [was, why] } })); return {};
    },
    async adBanRevoke(c) {
      c.need("user_ban"); slow(c, "ban", 30); const u = await findUser(c, c.body.name), l = await bansOf(c, u.name), now = Date.now(); await guard(c, u, "ban");
      await fsSaveAll(c.sa, [["approved/cfg_bans", [[["cfg"], "bans"], [["names", low(u.name)], undefined], [["ts"], now]]], saveBans(u.name, l.map((b) => (b.end ? b : Object.assign({}, b, { end: now }))))]);
      await refresh(c); await c.defer(modLog(c.sa, c.name, "banRemove", u.name, "", {})); return {};
    },
  });

  // ---------- roles: staff/roles gives the permissions, approved/cfg_team is what the home page and the profiles show ----------
  const LEVELS_OF = { leader: 90, developer: 80, "head moderator": 70, moderator: 60, helper: 40, supporter: 10 }, one = (r) => low(r).replace(/s$/, "").replace(/^owner$/, "leader");
  /** every role: { id, name, level, hidden, users, perms, inherits } and, first, the admins */
  async function rolesOf(c) {
    const [rd, tm, adms] = await Promise.all([rolesDoc(c.sa, true), fsGet(c.sa, "approved/cfg_team"), fsList(c.sa, "admins", 100)]), M = await model(c), out = [], used = new Set();
    const who = async (uid) => { const n = await userName(c.sa, uid); return n ? user(playerName(n), uid, n) : rd.nm[uid] ? user(rd.nm[uid], uid) : null; };
    const team = arr(tm ? tm.team : M.team).filter((t) => t && t.role), merge = (a, b) => { const l = [...a]; for (const x of b) if (x && !l.some((y) => low(y.name) === low(x.name))) l.push(x); return l; };
    for (const id of Object.keys(rd.r)) {
      const r = rd.r[id], t = team.find((x) => one(x.role) === one(r.n)); if (t) used.add(t);
      const m = await Promise.all(Object.keys(rd.m).filter((u) => rd.m[u] && rd.m[u][id]).map(who));
      out.push({ id, name: String(r.n || ""), level: Number(r.k) || 1, hidden: !!r.hide || !t, users: merge(m.filter(Boolean), t ? arr(t.names).map((n) => user(n)) : []), perms: arr(r.p).filter((x) => PERMS.includes(x)), inherits: r.inh && rd.r[r.inh] ? r.inh : null });
    }
    for (const t of team) if (!used.has(t)) out.push({ id: "t:" + one(t.role), name: String(t.role), level: LEVELS_OF[one(t.role)] || 30, hidden: false, users: arr(t.names).filter(Boolean).map((n) => user(n)), perms: [], inherits: null });
    const own = await ownerUid(c.sa), ids = [...new Set([...(own ? [own] : []), ...adms.map((a) => a._id)])];
    out.push({ id: "admin", name: "Admin", level: 100, hidden: true, users: merge([], (await Promise.all(ids.map(who))).filter(Boolean)), perms: [...PERMS], inherits: null, fixed: true });
    return out.sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  }
  /** saves one role in both places; `old`: how it was */
  async function roleWrites(c, old, r) {
    const rd = await rolesDoc(c.sa, true), now = Date.now(), team = arr(((await fsGet(c.sa, "approved/cfg_team")) || {}).team).filter((t) => t && t.role), W = [], id = !old || old.id.startsWith("t:") ? (r ? "r" + sid() : "") : old.id;
    const E = [], accs = new Map(); if (r) for (const u of r.users) { const x = u.uid || (await uidOf(c.sa, u.username || u.name)) || (await accountOfPlayer(c, u.name)); if (x) accs.set(x, u.username || u.name); }
    if (r) E.push([["r", id], { n: r.name, c: "#3478f6", k: r.level, hide: r.hidden, p: r.perms, ...(r.inherits ? { inh: r.inherits } : {}) }]); else if (id) E.push([["r", id], undefined]);
    for (const x of Object.keys(rd.m)) if (rd.m[x] && rd.m[x][id] && !accs.has(x)) E.push([["m", x, id], undefined]);
    for (const [x, n] of accs) { if (!(rd.m[x] && rd.m[x][id])) E.push([["m", x, id], 1]); E.push([["nm", x], n]); }
    if (E.length) W.push(["staff/roles", E]);
    const at = old ? team.findIndex((t) => one(t.role) === one(old.name)) : -1, next = team.slice();
    if (!r || r.hidden || !r.users.length) { if (at >= 0) next.splice(at, 1); } else { const t = { role: r.name, names: r.users.map((u) => u.name) }; if (at >= 0) next[at] = t; else next.push(t); }
    if (JSON.stringify(next) !== JSON.stringify(team)) W.push(["approved/cfg_team", [[["cfg"], "team"], [["team"], next], [["ts"], now]]]);
    if (W.length) await fsSaveAll(c.sa, W); rolesChanged(); return id;
  }
  /** a user's roles, from the "Edit User" sheet. Roles at or above your own stay as they are */
  async function setRolesOf(c, u, ids) {
    const all = await rolesOf(c), has = (r) => r.users.some((x) => low(x.name) === low(u.name)), ch = all.filter((r) => !r.fixed && has(r) !== ids.includes(r.id)); if (!ch.length) return null;
    c.need("role_assign"); if (ch.some((r) => r.level >= c.st.rank)) throw bad("You can only assign roles below your highest role.", 403, "rank");
    for (const r of ch) await roleWrites(c, r, Object.assign({}, r, { users: has(r) ? r.users.filter((x) => low(x.name) !== low(u.name)) : [...r.users, u] }));
    return [all.filter(has).map((r) => r.name).join(", "), all.filter((r) => (r.fixed ? has(r) : ids.includes(r.id))).map((r) => r.name).join(", ")];
  }
  Object.assign(ACT, {
    async adGetRoles(c) { return { roles: await rolesOf(c), rank: c.st.rank, owner: c.st.owner }; },
    async adRoleSave(c) { // { id?, name, level, hidden, users: [names], perms, inherits }
      slow(c, "role", 30); const all = await rolesOf(c), b = c.body, old = b.id ? all.find((r) => r.id === b.id) : null; if (b.id && !old) throw fail(404, "gone", "That role no longer exists.");
      const full = c.st.perms.has("role_modify"); if (!full || Array.isArray(b.users)) c.need("role_assign"); if (!old) c.need("role_modify");
      const names = Array.isArray(b.users) ? [...new Map(b.users.map((n) => [low(n), oneLine(n, 40).trim()])).values()].filter(Boolean) : null, people = names ? await everyone(c) : [];
      const users = names ? names.map((n) => { const u = people.find((x) => low(x.name) === low(n)); return u ? user(u.name, u.uid, u.username) : user(n); }) : old ? old.users : [];
      if (old && old.fixed) { // the admins
        if (!c.st.owner) throw bad("Only the owner can add or remove admins.", 403, "owner");
        const add = users.filter((u) => !old.users.some((x) => low(x.name) === low(u.name))), del = old.users.filter((u) => !users.some((x) => low(x.name) === low(u.name)));
        for (const u of add) if (!u.uid) throw bad(u.name + " needs an account before they can be an admin.", 409); for (const u of del) if (await isOwnerUid(c.sa, u.uid)) throw bad("The owner can't be removed as an admin.", 400, "owner");
        if (add.length + del.length) await fsSaveAll(c.sa, [...add.map((u) => ["admins/" + u.uid, [[["n"], u.username || u.name], [["t"], Date.now()], [["by"], c.name]]]), ...del.map((u) => ["admins/" + u.uid, null])]);
        for (const u of [...add, ...del]) adminsChanged(u.uid); for (const u of add) await modLog(c.sa, c.name, "adminAdd", u.name, ""); for (const u of del) await modLog(c.sa, c.name, "adminRemove", u.name, ""); return { id: "admin" };
      }
      if (old && old.level >= c.st.rank) throw bad("You can only edit roles below your highest role.", 403, "rank");
      const r = full ? { name: oneLine(b.name, 40).replace(/[,:|]/g, " ").trim(), level: Math.floor(Number(b.level)), hidden: !!b.hidden, perms: arr(b.perms).filter((p) => PERMS.includes(p)), inherits: b.inherits && b.inherits !== b.id && all.some((x) => x.id === b.inherits && !x.fixed && !x.id.startsWith("t:")) ? String(b.inherits) : null, users } : Object.assign({}, old, { users });
      if (!r.name) throw bad("No role description provided."); if (!(r.level >= 0 && r.level <= 99)) throw bad("The privilege level has to be between 0 and 99."); if (r.level >= c.st.rank) throw bad("The privilege level has to be below your own (" + Math.min(c.st.rank - 1, 99) + " or lower).", 403, "rank");
      if (one(r.name) === "admin" || all.some((x) => x !== old && one(x.name) === one(r.name))) throw bad("There already is a role called " + r.name + ".", 409, "taken");
      if (!c.admin) for (const p of r.perms) if (!c.st.perms.has(p) && !(old && old.perms.includes(p))) throw bad("You can't give a permission you don't have yourself.", 403, "perm");
      for (let x = r.inherits, n = 0; x; x = (all.find((y) => y.id === x) || {}).inherits) if (x === b.id || ++n > 8) throw bad("A role can't inherit from itself.");
      const id = await roleWrites(c, old, r); await refresh(c);
      const diff = {}; for (const k of ["name", "level", "hidden"]) if (!old || old[k] !== r[k]) diff[k] = [old ? old[k] : null, r[k]]; if (!old || old.perms.join() !== r.perms.join()) diff.permissions = [old ? old.perms : [], r.perms]; const nn = (l) => l.map((u) => u.name); if (!old || nn(old.users).join() !== nn(r.users).join()) diff.users = [old ? nn(old.users) : [], nn(r.users)];
      await c.defer(modLog(c.sa, c.name, old ? "roleEdit" : "roleAdd", r.name, "", { diff })); return { id };
    },
    async adRoleDel(c) {
      c.need("role_modify"); slow(c, "role", 30); const old = (await rolesOf(c)).find((r) => r.id === c.body.id); if (!old) return { gone: true }; if (old.fixed || old.level >= c.st.rank) throw bad("You can only delete roles below your highest role.", 403, "rank"); if (old.users.length) throw bad("To delete a role, remove all users first.", 409);
      await roleWrites(c, old, null); await refresh(c); await c.defer(modLog(c.sa, c.name, "roleDel", old.name, "", {})); return {};
    },
  });
  /** changes one of the saved lists (packs, clans, soon): `fn` gets a copy and gives the new one back; two people saving at once don't undo each other */
  async function editList(c, key, start, fn) {
    let res = null;
    await fsEdit(c.sa, "approved/cfg_" + key, async (doc) => { const l = JSON.parse(JSON.stringify(doc && Array.isArray(doc[key]) ? doc[key] : start()).replace(/"Omnicost"/g, '"omni"').replace(/"omnicost"/g, '"omni"')); res = await fn(l); return res ? [[["cfg"], key], [[key], res], [["ts"], Date.now()]] : null; });
    return res;
  }

  // ---------- clans ----------
  const clanId = (k) => String(k.id || slugOf(k.tag || k.name)), memsOf = (k) => arr(k.members).map(nameOf).filter(Boolean), clanStart = (M) => () => arr(M.clans);
  const clanRole = (k, n) => (low(k.leader) === low(n) ? 2 : arr(k.vice).some((m) => low(nameOf(m)) === low(n)) ? 1 : 0);
  const clanOut = (k) => ({ id: clanId(k), tag: String(k.tag || ""), name: String(k.name || k.tag || ""), description: String(k.desc || ""), created_at: Number(k.ts) || 0, members: memsOf(k).map((n) => ({ name: n, role: clanRole(k, n), joined: Number((k.joined || {})[low(n)]) || Number(k.ts) || 0 })).sort((a, b) => b.role - a.role || a.joined - b.joined) });
  const clanCheck = (b, all, self) => {
    const nm = oneLine(b.name, 101).trim(), tag = oneLine(b.tag, 6).trim(), desc = lim(b.description, 301);
    if (!nm || nm.length > 100) throw bad("The clan name must be 1 to 100 characters."); if (!tag || tag.length > 5) throw bad("The clan tag must be 1 to 5 characters."); if (/[<>]/.test(nm + tag)) throw bad("The clan name and tag can't use < or >."); if (desc.length > 300) throw bad("The clan description must be at most 300 characters.");
    if (all.some((k) => k !== self && low(k.tag) === low(tag))) throw bad("Another clan already uses that tag.", 409, "taken"); return { nm, tag, desc };
  };
  Object.assign(ACT, {
    async adGetClans(c) { const M = await model(c); return { clans: arr(M.clans).filter((k) => k && typeof k === "object").map(clanOut) }; },
    async adClanSave(c) { // { id?, name, tag, description }
      c.need("clan_modify"); slow(c, "clan", 30); const M = await model(c), b = c.body; let id = "", was = null, now = null;
      await editList(c, "clans", clanStart(M), (l) => {
        const k = b.id ? l.find((x) => clanId(x) === b.id) : null; if (b.id && !k) throw fail(404, "gone", "That clan no longer exists."); const v = clanCheck(b, l, k); was = k && clanOut(k);
        if (k) { k.id = clanId(k); Object.assign(k, { name: v.nm, tag: v.tag, desc: v.desc }); now = clanOut(k); id = k.id; return l; }
        id = slugOf(v.tag); if (id === "pack") id = "clan"; while (l.some((x) => clanId(x) === id)) id += "-x";
        l.push({ id, tag: v.tag, name: v.nm, desc: v.desc, leader: "", members: [], vice: [], inv: [], invt: {}, joined: {}, ts: Date.now() }); return l;
      });
      clansChanged(); await refresh(c); const diff = {}; for (const k of ["name", "tag", "description"]) { const a = was ? was[k] : null, z = now ? now[k] : k === "description" ? lim(b[k], 300) : oneLine(b[k], 100).trim(); if (a !== z) diff[k] = [a, z]; }
      await c.defer(modLog(c.sa, c.name, was ? "clanEdit" : "clanAdd", oneLine(b.name, 60), "", { diff })); return { id };
    },
    async adClanDel(c) { c.need("clan_modify"); slow(c, "clan", 30); const M = await model(c); let k = null; await editList(c, "clans", clanStart(M), (l) => { k = l.find((x) => clanId(x) === c.body.id); return k ? l.filter((x) => x !== k) : null; }); if (k) { clansChanged(); await refresh(c); await c.defer(modLog(c.sa, c.name, "clanDel", k.name || k.tag, "", { diff: { members: [memsOf(k), null] } })); } return {}; },
    async adClanMember(c) { // { id, name, op: "add" | "kick" | "role", role: 0 member, 1 vice-leader, 2 leader }
      c.need("clan_modify"); slow(c, "clan", 60); const M = await model(c), b = c.body, n = oneLine(b.name, 40).trim(), op = String(b.op || ""); if (!n || !["add", "kick", "role"].includes(op)) throw bad("Select a user."); let k = null, was = 0;
      await editList(c, "clans", clanStart(M), (l) => {
        k = l.find((x) => clanId(x) === b.id); if (!k) throw fail(404, "gone", "That clan no longer exists."); k.id = clanId(k); const mem = memsOf(k), has = mem.some((m) => low(m) === low(n)), vice = arr(k.vice).map(nameOf).filter((m) => low(m) !== low(n)); was = clanRole(k, n);
        if (op === "add") {
          const other = l.find((x) => memsOf(x).some((m) => low(m) === low(n))); if (other) throw bad(n + (other === k ? " is already in this clan." : " is already in the clan " + (other.name || other.tag) + "."), 409, "inclan"); if (mem.length >= 100) throw bad("That clan is full.", 409, "full");
          k.members = [...mem, n]; k.joined = Object.assign({}, k.joined, { [low(n)]: Date.now() }); for (const x of l) if (Array.isArray(x.inv)) x.inv = x.inv.filter((m) => low(nameOf(m)) !== low(n)); if (!k.leader) k.leader = n; return l;
        }
        if (!has) throw fail(404, "gone", n + " is not in this clan.");
        if (op === "kick") { k.members = mem.filter((m) => low(m) !== low(n)); k.vice = vice; if (was === 2) { k.leader = nameOf(vice[0]) || k.members[0] || ""; k.vice = k.vice.filter((m) => low(m) !== low(k.leader)); } return l; }
        const role = Math.floor(Number(b.role)); if (!(role >= 0 && role <= 2)) throw bad("Select a role."); if (role === was) return null;
        if (role === 2) { const old = k.leader; k.leader = mem.find((m) => low(m) === low(n)); k.vice = vice; if (old && low(old) !== low(n) && mem.some((m) => low(m) === low(old))) k.vice = [...k.vice.filter((m) => low(m) !== low(old)), old]; } // the leader before becomes a vice-leader
        else { if (was === 2) throw bad("Make someone else the leader first.", 409); k.vice = role === 1 ? [...vice, n] : vice; }
        return l;
      });
      clansChanged(); await refresh(c); const R = ["Member", "Vice-Leader", "Leader"];
      await c.defer(modLog(c.sa, c.name, op === "add" ? "clanMemAdd" : op === "kick" ? "clanMemDel" : "clanMemEdit", n, k.name || k.tag, { diff: { role: [op === "add" ? null : R[was], op === "kick" ? null : op === "add" ? "Member" : R[Number(b.role)]] } })); return {};
    },
  });
  // ---------- shifts ----------
  const weekly = (id, w0, name, w = plan(w0)) => ({ id, user: name(w.u, w.n), weekday: Number(w.d) || 0, hour: Number(w.h) || 0, zone: w.z || "UTC", duration: Number(w.len) || 1, target: Number(w.g) || 0 });
  const seesAll = (c) => c.st.perms.has("shift_manage"), mayShift = (c) => { if (!seesAll(c) && !c.st.perms.has("shift_create_own")) c.need("submission_review"); };
  const who = async (c, name) => { if (!name || low(name) === low(c.name) || low(name) === low(playerName(c.name))) return { uid: c.uid, name: playerName(c.name) }; c.need("shift_manage"); const u = await findUser(c, name); if (!u.uid) throw bad(u.name + " needs an account to have shifts.", 409); return { uid: u.uid, name: u.name }; };
  const num = (v, a, b, what) => { const n = Math.ceil(Number(v)); if (!(n >= a && n <= b)) throw bad("The " + what + " has to be between " + a + " and " + b + "."); return n; };
  Object.assign(ACT, {
    async adGetShifts(c) {
      mayShift(c); const [sd0, dd] = await Promise.all([fsGet(c.sa, "staff/shifts"), fsGet(c.sa, "staff/decisions")]), sd = await catchUp(c, sd0 || {}), dec = (dd || {}).d || {}, name = await namer(c, [...Object.values(sd.s || {}), ...Object.values(sd.w || {})].map((x) => [x.u, x.n]));
      return { shifts: Object.keys(sd.s || {}).filter((id) => seesAll(c) || sd.s[id].u === c.uid).map((id) => shiftOut(id, sd.s[id], dec, name)).sort((a, b) => b.start - a.start), recurring: Object.keys(sd.w || {}).map((id) => weekly(id, sd.w[id], name)) };
    },
    async adShiftStart(c) { // "Start shift": { user?, length (hours), target }
      mayShift(c); slow(c, "shift", 20); const u = await who(c, c.body.user), len = num(c.body.length, 1, 23, "length"), g = num(c.body.target, 1, 1000, "target count"), now = Date.now(), hour = 3600000;
      await fsSet(c.sa, "staff/shifts", [[["s", "s" + sid()], { u: u.uid, n: u.name, a: now, b: Math.ceil((now + len * hour) / hour) * hour, g }]]);
      await c.defer(modLog(c.sa, c.name, "shiftAdd", u.name, "", { diff: { length: [null, len], target_count: [null, g] } })); return {};
    },
    async adShiftSave(c) { // "Edit shift": { id, user, status, completed }
      c.need("shift_manage"); slow(c, "shift", 60); const id = String(c.body.id || ""), sd = (await fsGet(c.sa, "staff/shifts")) || {}, s0 = (sd.s || {})[id]; if (!s0) throw fail(404, "gone", "That shift no longer exists.");
      const u = await who(c, c.body.user), st = String(c.body.status || ""), n = num(c.body.completed, 0, 10000, "completed count"), dd = ((await fsGet(c.sa, "staff/decisions")) || {}).d || {}, was = shiftOut(id, s0, dd); if (!["Running", "Completed", "Expired", "Excused"].includes(st)) throw bad("No status selected.");
      const v = Object.assign({}, s0, { u: u.uid, n: u.name }); delete v.x; if (st !== was.status) v.st = st; if (n !== was.done) v.c = n; await fsSet(c.sa, "staff/shifts", [[["s", id], v]]);
      await c.defer(modLog(c.sa, c.name, "shiftEdit", u.name, "", { diff: { user: [was.user && was.user.name, u.name], status: [was.status, st], completed_count: [was.done, n] } })); return {};
    },
    async adShiftDel(c) {
      c.need("shift_manage"); slow(c, "shift", 60); const id = String(c.body.id || ""), sd = (await fsGet(c.sa, "staff/shifts")) || {}, s0 = (sd.s || {})[id]; if (!s0) return { gone: true };
      await fsSet(c.sa, "staff/shifts", [[["s", id], undefined], ...(s0.r ? [[["gone"], arr(sd.gone).concat([id]).slice(-60)]] : [])]); await c.defer(modLog(c.sa, c.name, "shiftDel", s0.n, "", {})); return {};
    },
    async adRecurSave(c) { // a weekly shift: { id?, user?, weekday (0 = Monday), hour, zone, duration, target }
      if (!seesAll(c)) c.need("shift_create_own"); slow(c, "shift", 30); const b = c.body, u = await who(c, b.user), sd = (await fsGet(c.sa, "staff/shifts")) || {}, old = b.id && (sd.w || {})[b.id] ? plan(sd.w[b.id]) : null; if (b.id && !old) throw fail(404, "gone", "That shift no longer exists."); if (old && old.u !== c.uid) c.need("shift_manage");
      const z = String(b.zone || "UTC"); try { new Intl.DateTimeFormat("en-US", { timeZone: z }); } catch (e) { throw bad("Select a timezone."); }
      const d = num(b.weekday, 0, 6, "weekday"), h = num(b.hour, 0, 23, "start hour"), len = num(b.duration, 1, 168, "duration"), g = num(b.target, 1, 1000, "target count"), id = b.id || "w" + sid();
      await fsSet(c.sa, "staff/shifts", [[["w", id], { u: u.uid, n: u.name, d, h, m: 0, z, len, g, at: old ? Number(old.at) || Date.now() : Date.now() }]]);
      await c.defer(modLog(c.sa, c.name, old ? "recurEdit" : "recurAdd", u.name, "", { diff: { weekday: [old ? old.d : null, d], start_hour: [old ? old.h : null, h], duration: [old ? old.len : null, len], target_count: [old ? old.g || 0 : null, g] } })); return { id };
    },
    async adRecurDel(c) { if (!seesAll(c)) c.need("shift_create_own"); const id = String(c.body.id || ""), w = (((await fsGet(c.sa, "staff/shifts")) || {}).w || {})[id]; if (!w) return { gone: true }; if (w.u !== c.uid) c.need("shift_manage"); await fsSet(c.sa, "staff/shifts", [[["w", id], undefined]]); await c.defer(modLog(c.sa, c.name, "recurDel", w.n, "", {})); return {}; },
  });
  // ---------- tags ----------
  // approved/cfg_tags { classic: [{ name, category, description }], platformer: [...] }; without it the tags AREDL started with. A level keeps the names of its tags.
  const CATEGORIES = ["Version", "Length", "Gamemode", "Gameplay", "Other"], hasTag = (l, n) => arr(l.tags).some((t) => low(t) === low(n));
  const tagLevels = (M, plat, n) => M.LEVELS.filter((l) => isPlat(l) === plat && hasTag(l, n));
  async function saveTags(c, M, list, fn) {
    await fsEdit(c.sa, "approved/cfg_tags", (doc) => {
      const all = {}; for (const k of ["classic", "platformer"]) all[k] = (doc && Array.isArray(doc[k]) ? doc[k] : M.tags[k]).map((t) => ({ name: String(t.name), category: String(t.category || "Other"), description: String(t.description || "") }));
      all[list] = fn(all[list]); return [[["cfg"], "tags"], [["classic"], all.classic], [["platformer"], all.platformer], [["ts"], Date.now()]];
    });
  }
  const levelWrites = (M, list) => { const ents = [[["cfg"], "levels"], [["ts"], Date.now()]]; for (const [l, p] of list) ents.push(...levelPatch(M, l, p)[0][1].filter((e) => e[0][0] !== "cfg" && e[0][0] !== "ts")); return ents; };
  Object.assign(ACT, {
    async adGetTags(c) { // { list }: the Tags page; without it: every tag, for the level windows
      if (!c.body.list) { if (!["level_tags_modify", "tag_modify"].some((p) => c.st.perms.has(p))) c.need("level_modify"); const M = await model(c); return { classic: M.tags.classic, platformer: M.tags.platformer }; }
      c.need("tag_modify"); const M = await model(c), plat = c.body.list === "platformer"; return { tags: M.tags[plat ? "platformer" : "classic"].map((t) => ({ name: t.name, category: t.category, description: t.description || "", levels: tagLevels(M, plat, t.name).length })), categories: CATEGORIES };
    },
    async adTagSave(c) { // { list, was?: its name before, name, category, description }
      c.need("tag_modify"); slow(c, "tag", 60); const M = await model(c), b = c.body, list = b.list === "platformer" ? "platformer" : "classic", n = oneLine(b.name, 41).trim(), cat = CATEGORIES.includes(b.category) ? b.category : "Other", desc = lim(b.description, 300), was = b.was ? M.tags[list].find((t) => low(t.name) === low(b.was)) : null;
      if (!n) throw bad("Tag name is required."); if (n.length > 40) throw bad("Tag names are at most 40 characters."); if (/[,<>]/.test(n)) throw bad("Tag names can't have commas."); if (b.was && !was) throw fail(404, "gone", "That tag no longer exists.");
      if (M.tags[list].some((t) => t !== was && low(t.name) === low(n))) throw bad("Tag names must be unique within this list.", 409, "taken");
      const v = { name: n, category: cat, description: desc }; await saveTags(c, M, list, (l) => { const i = was ? l.findIndex((t) => low(t.name) === low(was.name)) : -1; if (i < 0) return [...l, v]; const o = l.slice(); o[i] = v; return o; });
      const lv = was && was.name !== n ? tagLevels(M, list === "platformer", was.name) : []; if (lv.length) await fsSet(c.sa, "approved/cfg_levels", levelWrites(M, lv.map((l) => [l, { tagstr: arr(l.tags).map((t) => (low(t) === low(was.name) ? n : t)).join(", ") }])));
      await refresh(c); const diff = {}; for (const k of ["name", "category", "description"]) if (!was || (was[k] || "") !== v[k]) diff[k] = [was ? was[k] || "" : null, v[k]]; await c.defer(modLog(c.sa, c.name, was ? "tagEdit" : "tagAdd", n, "", { list, diff })); return {};
    },
    async adTagDel(c) {
      c.need("tag_modify"); slow(c, "tag", 60); const M = await model(c), list = c.body.list === "platformer" ? "platformer" : "classic", was = M.tags[list].find((t) => low(t.name) === low(c.body.name)); if (!was) return { gone: true };
      await saveTags(c, M, list, (l) => l.filter((t) => low(t.name) !== low(was.name))); const lv = tagLevels(M, list === "platformer", was.name); if (lv.length) await fsSet(c.sa, "approved/cfg_levels", levelWrites(M, lv.map((l) => [l, { tagstr: arr(l.tags).filter((t) => low(t) !== low(was.name)).join(", ") }])));
      await refresh(c); await c.defer(modLog(c.sa, c.name, "tagDel", was.name, "", { list, diff: { category: [was.category, null], description: [was.description || "", null] } })); return {};
    },
  });

  // ---------- statistics ----------
  // counted from staff/decisions: { d: { <key>: { u, n (who), s: "accepted" | "declined" | "consider", t, l (level), q: 1 claimed through the queue, 0 opened directly } } }, the newest 3000
  Object.assign(ACT, {
    async adGetStats(c) {
      const all = c.st.perms.has("submission_see_other_reviewer_statistics"); if (!all) c.need("submission_see_statistics");
      const [M, dd, qd, pend, done, rl] = await Promise.all([model(c), fsGet(c.sa, "staff/decisions"), queueDoc(c), allPending(c), all ? fsList(c.sa, "recuser", 1800) : [], rolesOf(c)]);
      const d = ((dd || {}).d) || {}, name = await namer(c, [[c.uid, c.name], ...Object.values(d).map((x) => [(x || {}).u, (x || {}).n])]), who = [], at = new Map(), seen = new Map();
      const idx = (u, n) => {
        const was = u + " " + n; if (seen.has(was)) return seen.get(was); const p = name(u, n) || { name: "Unknown" }, k = low(p.name); let i = at.get(k);
        if (i === undefined) { const rs = rl.filter((r) => r.users.some((x) => (x.uid && x.uid === p.uid) || low(x.name) === k)); i = who.push({ uid: p.uid || u, name: p.name, ...(p.username ? { username: p.username } : {}), staff: rs.some((r) => r.fixed || r.perms.length || r.inherits), roles: rs.map((r) => ({ id: r.id, name: r.name })), last: 0 }) - 1; at.set(k, i); }
        seen.set(was, i); return i;
      };
      idx(c.uid, c.name); const mine = low((name(c.uid, c.name) || {}).name);
      const rows = []; for (const k in d) { const x = d[k]; if (!x || !x.t || (!all && low((name(x.u, x.n) || {}).name) !== mine)) continue; const i = idx(x.u, x.n); if (x.t > who[i].last) who[i].last = x.t; rows.push([x.t, i, x.s === "accepted" ? 0 : x.s === "consider" ? 2 : 1, Number(x.l) || 0, x.q === 1 ? 1 : x.q === 0 ? 0 : null]); }
      const subs = pend.map((p) => [Number(p.ts) || 0, Number(p.lvl) || 0]); for (const u of done) for (const k in u.d || {}) { const r = u.d[k]; if (r && Number(r.sts)) subs.push([Number(r.sts), Number(r.lvl) || 0]); }
      const count = (l) => { const m = new Map(); for (const x of l) m.set(x, (m.get(x) || 0) + 1); return [...m]; };
      return { all, me: c.uid, who, rows: rows.sort((a, b) => b[0] - a[0]), subs, queue: count(pend.filter((p) => { const st = (qd[p._id] || {}).s || "pending"; return st === "pending" || st === "review"; }).map((p) => Number(p.lvl))), records: count((M.ALL || M.BASE).filter((r) => lvOf(M, r.lvl)).map((r) => Number(r.lvl))) };
    },
  });
  // ---------- admin: submission settings, maintenance, the activity log and backups ----------
  const listSet = (sw, list) => Object.assign(claimSettings(sw, list), { open: settingsOf(sw)[list] });
  const adminsOnly = (c) => { if (!c.admin) throw fail(403, "admin", "Only admins can do that."); };
  Object.assign(ACT, {
    async adGetSettings(c) { c.need("submission_status_manage"); const sw = await fsGet(c.sa, "staff/switch"); return { classic: listSet(sw, "classic"), platformer: listSet(sw, "platformer") }; },
    async adSettingsSave(c) { // { list, open?, full?, prio? }
      c.need("submission_status_manage"); slow(c, "set", 30); const b = c.body, list = b.list === "platformer" ? "platformer" : "classic", sw = (await fsGet(c.sa, "staff/switch")) || {}, was = listSet(sw, list), now = Date.now(), diff = {}, E2 = [];
      for (const k of ["full", "prio"]) if (b[k] !== undefined && b[k] !== null) { const n = Math.round(Number(b[k])); if (!(n >= 0 && n <= 100)) throw bad("Claim percentages must be between 0 and 100"); if (n !== was[k]) { E2.push([["cl", list, k], n]); diff[k === "full" ? "full_queue_percentage" : "priority_percentage"] = [was[k], n]; } }
      if (b.open !== undefined && !!b.open !== was.open) { const plat = list === "platformer", other = settingsOf(sw)[plat ? "classic" : "platformer"]; E2.push([[plat ? "op" : "oc"], !!b.open], [[plat ? "oc" : "op"], other], [["open"], !!b.open || other], [["log", String(now)], { o: !!b.open, bn: c.name, w: "", t: now, l: plat ? "p" : "c" }]); diff.enabled = [was.open, !!b.open]; }
      if (!E2.length) return listSet(sw, list);
      E2.push([["cl", list, "bn"], c.name], [["by"], c.uid], [["bn"], c.name], [["at"], now]); await fsSet(c.sa, "staff/switch", E2); await c.defer(modLog(c.sa, c.name, "subSettings", "Submission settings", "", { list, diff })); return {};
    },
    async adGetLog(c) { c.need("view_audit_log"); const e = ((await fsGet(c.sa, "modlog/main")) || {}).e || {}, who = await namer(c, Object.values(e).map((x) => ["", x.by])); return { log: Object.keys(e).sort().reverse().map((k) => Object.assign({ id: k }, e[k], { by: (who("", e[k].by) || {}).name || "" })) }; },
    async adCleanup(c) {
      c.need("maintenance_run"); slow(c, "maint", 6); const now = Date.now(), old = now - 30 * DAY, W = []; let notes = 0;
      for (const coll of ["bellnote", "clannote"]) for (const d of await fsList(c.sa, coll, 1800)) { const dead = Object.keys(d.e || {}).filter((k) => Number((d.e[k] || {}).ts) < old); if (dead.length) { W.push([coll + "/" + d._id, dead.map((k) => [["e", k], undefined])]); notes += dead.length; } }
      for (let i = 0; i < W.length; i += 400) await fsSaveAll(c.sa, W.slice(i, i + 400));
      const claims = await releaseClaims(c), [sd0, dd, bd] = await Promise.all([fsGet(c.sa, "staff/shifts"), fsGet(c.sa, "staff/decisions"), fsGet(c.sa, "approved/cfg_bans")]), sd = (await catchUp(c, sd0 || {})) || {}, ents = []; let shifts = 0;
      for (const id of Object.keys(sd.s || {})) { const s = sd.s[id]; if (s.st || s.x || s.b > now) continue; const o = shiftOut(id, s, (dd || {}).d || {}); ents.push([["s", id, "st"], o.status], [["s", id, "c"], o.done]); if (o.status === "Expired") shifts++; }
      if (ents.length) await fsSet(c.sa, "staff/shifts", ents);
      const names = (bd || {}).names || {}, out = Object.keys(names).filter((k) => Number(names[k].until) > 0 && Number(names[k].until) <= now).slice(0, 15);
      if (out.length) { const B = [["approved/cfg_bans", [[["cfg"], "bans"], ...out.map((k) => [["names", k], undefined]), [["ts"], now]]]]; for (const k of out) B.push(saveBans(names[k].n || k, await bansOf(c, k))); await fsSaveAll(c.sa, B); await refresh(c); }
      return { notes, claims, shifts, bans: out.length };
    },
    async adShiftsMake(c) { // the planned shifts of one day, for the days before and after it too where their time zone puts them there
      c.need("maintenance_run"); slow(c, "maint", 6); const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(c.body.date || new Date().toISOString().slice(0, 10))); if (!m) throw bad("Select a date."); const d = Date.UTC(+m[1], +m[2] - 1, +m[3]); if (Math.abs(d - Date.now()) > 400 * DAY) throw bad("Pick a day in the next or last year.");
      const sd = (await fsGet(c.sa, "staff/shifts")) || {}, all = Object.values(sd.s || {}), ents = [];
      for (const id of Object.keys(sd.w || {})) { const w = sd.w[id]; for (const k of [-1, 0, 1]) { const a = startOnDay(w, d + k * DAY); if (!a) continue; if (!all.some((s) => s.u === w.u && s.a === a)) { const [i, v] = fromWeekly(id, w, a); ents.push([["s", i], v]); } } }
      if (ents.length) await fsSet(c.sa, "staff/shifts", ents); return { created: ents.length, date: m[0] };
    },
    async adStatsMake(c) { // decisions from before the statistics existed (or that are missing) are read from the submissions themselves
      c.need("maintenance_run"); slow(c, "maint", 6); const [done, dd] = await Promise.all([fsList(c.sa, "recuser", 1800), fsGet(c.sa, "staff/decisions")]), have = ((dd || {}).d) || {}, ents = [], ids = new Map(), all = [];
      for (const u of done) for (const id of Object.keys(u.d || {})) { const r = u.d[id]; if (r && r.by && Number(r.ts) && (r.s === "accepted" || r.s === "declined") && !(have[id] && have[id].u)) all.push([id, r]); }
      all.sort((a, b) => b[1].ts - a[1].ts); const room = Math.max(0, 3000 - Object.keys(have).length);
      for (const [id, r] of all.slice(0, Math.min(room, 1500))) { const n = String(r.by); if (!ids.has(n)) ids.set(n, ids.size < 30 ? (await uidOf(c.sa, n)) || "name:" + low(n) : "name:" + low(n)); ents.push([["d", id], { u: ids.get(n), n, s: r.s, t: Number(r.ts), l: Number(r.lvl) || 0 }]); }
      for (let i = 0; i < ents.length; i += 300) await fsSet(c.sa, "staff/decisions", ents.slice(i, i + 300)); return { added: ents.length };
    },
    // a backup is every saved change of the list (collection "approved"), page by page, then the uploaded level pictures one by one
    async adGetBackup(c) { adminsOnly(c); slow(c, "bak", 60); const p = await fsPage(c.sa, "approved", [...LIST_FIELDS, "by"], String(c.body.page || "")); return { docs: p.docs, next: p.next }; },
    async adGetPicture(c) { adminsOnly(c); slow(c, "bakimg", 400); const k = String(c.body.k || ""); if (!/^-?\d{1,12}$/.test(k)) throw bad("Not a level."); const d = await fsGet(c.sa, "approved/cfg_img_" + k); return { doc: d }; },
    async adRestore(c) { // { put: { id: data }, del: [ids] }, at most 300 at a time; the last call has `last`
      adminsOnly(c); slow(c, "restore", 400); const put = c.body.put && typeof c.body.put === "object" ? c.body.put : {}, del = arr(c.body.del).map(String), ids = Object.keys(put).concat(del); if (ids.length > 300) throw bad("That is too much at once."); if (ids.some((i) => !/^[A-Za-z0-9_-]{1,120}$/.test(i))) throw bad("This backup has something in it that can't be restored.");
      if (ids.length) await fsReplace(c.sa, [...Object.keys(put).map((i) => ["approved/" + i, put[i]]), ...del.map((i) => ["approved/" + i, null])]);
      if (c.body.last) { clansChanged(); await refresh(c); await c.defer(modLog(c.sa, c.name, "restore", "Backup from " + oneLine(c.body.from, 30), "", { diff: { changed: [null, Number(c.body.n) || ids.length] } })); } return {};
    },
  });
  // ---------- levels ----------
  // approved/cfg_levels: order [keys], patch { key: { field: value } } (levels that came with the site), added { key: level }, removed [keys], gone { key: { at, by, lv? } } (what a removed
  // level was like, to put it back), idmap { key: its ID now }, oldids { an ID in between: key }, cl [the changelog]. A level's key is its first ID (negative: it had none).
  const POS = (l) => (l.legacy ? "Legacy" : l.unverified ? "Pending" : "MainList"), onMain = (x, plat) => isPlat(x) === plat && !x.legacy && !x.unverified, mainOf = (L, plat) => L.filter((x) => onMain(x, plat)), COPY_TYPES = ["BugFix", "GlobedCopy", "Ldm", "StartPos", "Other"];
  const songId = (l) => { const m = /listen\/(\d+)/.exec(String(l.songUrl || "")) || /^Newgrounds (\d+)$/i.exec(String(l.song || "").trim()); return m ? Number(m[1]) : null; }, songName = (l) => (/^Newgrounds \d+$/i.test(String(l.song || "").trim()) ? "" : String(l.song || ""));
  const copyTypes = (t) => String(t || "").split(/\s*[,/]\s*/).map((x) => COPY_TYPES.find((y) => low(y) === low(x).replace(/[^a-z]/g, "")) || (x ? "Other" : "")).filter((x, i, a) => x && a.indexOf(x) === i);
  const levelOut = (l, n) => ({
    id: l.id, key: String(l._k), name: String(l.name || ""), status: l.goneAt !== undefined ? "Removed" : POS(l), position: l.rank > 0 ? l.rank : null, platformer: isPlat(l), description: String(l.desc || ""), level_id: +l.id > 0 ? +l.id : null, verifier: String(l.verifier || ""), publisher: String(l.publisher || ""),
    creators: arr(l.creators).map(nameOf).filter(Boolean), tags: arr(l.tags).map(String), song: songId(l), song_name: songName(l), requires_raw_footage: !!l.rawreq, nlw_tier: String(l.nlw || ""), nlw_tier_estimate: String(l.nlwe || ""), edel: l.edel === "" || l.edel == null ? null : +l.edel, edel_pending: !!l.edelp, gddl: l.gddl === "" || l.gddl == null ? null : +l.gddl,
    copies: arr(l.copies).map((x) => (x && typeof x === "object" ? x : { id: x })).filter((x) => /^\d+$/.test(String(x.id))).map((x) => ({ id: +x.id, types: copyTypes(x.t), notes: String(x.n || ""), by: String(x.by || ""), status: x.b ? "Banned" : "Allowed", published: !x.h })), records: n || 0, ...(l.goneAt ? { gone_at: l.goneAt, gone_by: l.goneBy } : {}),
  });
  /** changes the levels: `fn(S)` works on the list as it is saved right now. S.L: the levels in order, S.put: fields of one level, S.log: a changelog entry */
  async function editLevels(c, fn, also) {
    let M = await model(c), out = null, S = null; const day = /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(String(c.body.day || "")) && Math.abs(Date.parse(c.body.day) - Date.now()) < 2 * DAY ? c.body.day : new Date().toLocaleDateString("en-US");
    await fsEdit(c.sa, "approved/cfg_levels", async (doc) => {
      const d = doc || {}; if ((+d.ts || 0) !== M.levelsTs) M = await model(c, true); // somebody else saved something since the list was read
      const cl = []; S = { M, d, L: M.LEVELS.slice(), ents: [[["cfg"], "levels"]], log: (e) => cl.push(Object.assign(e, { d: day })), put: (l, f) => { const at = M.addedKeys.has(String(l._k)) ? "added" : "patch"; for (const k of Object.keys(f)) S.ents.push([[at, String(l._k), k], f[k]]); } };
      out = await fn(S); if (!out) return null;
      return [...S.ents, [["order"], S.L.map((l) => l._k)], [["ts"], Date.now()], ...(cl.length ? [[["cl"], arr(d.cl).concat(cl)]] : [])];
    }, also && (() => also(S)));
    if (out) await refresh(c); return out;
  }
  const lvIn = (S, id) => S.L.find((l) => String(l.id) === String(id)) || null, pair = (l) => (l ? { id: l.id, n: l.name } : null), needLv = (S, id) => { const l = lvIn(S, id); if (!l) throw fail(404, "gone", "That level is no longer on the list."); return l; };
  /** puts a level that isn't in the order (any more) where it belongs; gives back its position */
  function place(S, l, status, pos) {
    const plat = isPlat(l), main = mainOf(S.L, plat), first = (f) => S.L.findIndex((x) => isPlat(x) === plat && f(x)); let i, p = 0;
    if (status === "MainList") { p = Math.max(1, Math.min(main.length + 1, pos || main.length + 1)); i = p <= main.length ? S.L.indexOf(main[p - 1]) : main.length ? S.L.indexOf(main[main.length - 1]) + 1 : first((x) => x.legacy || x.unverified); }
    else i = first((x) => x.legacy); // the top of the legacy list; pending levels come right before it
    S.L.splice(i < 0 ? S.L.length : i, 0, l); return p;
  }
  /** the ranked levels next to it, for the changelog: the one it is above of, and the one it is below of */
  const near = (S, l) => { const m = mainOf(S.L, isPlat(l)), i = m.indexOf(l); return { above: pair(m[i + 1]), below: pair(m[i - 1]) }; };
  const NLW = ["Merciless", "Excruciating", "Inexorable", "Catastrophic", "Terrifying", "Relentless", "Remorseless", "Extreme", "Insane", "Very Hard", "Hard", "Medium", "Easy", "Beginner", "Fuck"], NLWE = ["Top 75", "Top 150", ...NLW, "2P", "Unknown"];
  const okName = (n, what) => { const v = oneLine(n, 40).trim(); if (/[<>]/.test(v)) throw bad("The " + what + " can't use < or >."); return v; };
  /** the fields of the level editor, checked; only what was sent */
  function levelFields(b, M, plat) {
    const f = {}, has = (k) => b[k] !== undefined, num = (v, a, z, what) => { if (v === null || v === "") return ""; const n = Number(v); if (!(n >= a && n <= z)) throw bad(what + " has to be between " + a + " and " + z + "."); return Math.round(n * 100) / 100; };
    if (has("name")) { f.name = oneLine(b.name, 61).trim(); if (!f.name) throw bad("No level name provided."); if (f.name.length > 60) throw bad("Level names are at most 60 characters."); }
    if (has("description")) f.desc = lim(b.description, 1000);
    if (has("verifier")) { f.verifier = okName(b.verifier, "verifier"); if (!f.verifier) throw bad("No verifier selected."); }
    if (has("publisher")) f.publisher = okName(b.publisher, "publisher");
    if (has("creators")) f.creators = arr(b.creators).map((n) => okName(n, "creators")).filter((n, i, a) => n && a.findIndex((x) => low(x) === low(n)) === i).slice(0, 60);
    if (has("tags")) { const all = M.tags[plat ? "platformer" : "classic"]; f.tagstr = arr(b.tags).map((t) => (all.find((x) => low(x.name) === low(t)) || {}).name || String(t).replace(/[,<>]/g, " ").trim()).filter((t, i, a) => t && a.indexOf(t) === i).slice(0, 12).join(", "); }
    if (has("song") || has("song_name")) { const id = b.song === null || b.song === "" || b.song === undefined ? 0 : Math.round(Number(b.song)); if (!(id >= 0)) throw bad("The song ID must be a number."); f.song = oneLine(b.song_name, 60).trim() || (id ? "Newgrounds " + id : ""); f.songUrl = id ? "https://www.newgrounds.com/audio/listen/" + id : ""; }
    if (has("requires_raw_footage")) f.rawreq = !!b.requires_raw_footage;
    if (has("nlw_tier")) f.nlw = NLW.includes(b.nlw_tier) ? b.nlw_tier : ""; if (has("nlw_tier_estimate")) f.nlwe = NLWE.includes(b.nlw_tier_estimate) ? b.nlw_tier_estimate : "";
    if (has("edel")) f.edel = num(b.edel, 0, 100, "The enjoyment"); if (has("edel_pending")) f.edelp = !!b.edel_pending && f.edel !== ""; if (has("gddl")) f.gddl = num(b.gddl, 0, 100, "The GDDL tier");
    return f;
  }
  const okPic = (p) => { const v = String(p || ""); if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) || v.length > 800000) throw bad("That picture can't be used. Try a smaller one."); return v; };
  const SHOWN = { desc: "description", tagstr: "tags", rawreq: "requires_raw_footage", nlw: "nlw_tier", nlwe: "nlw_tier_estimate", edel: "edel_enjoyment", edelp: "is_edel_pending", gddl: "gddl_tier", songUrl: "song_url", legacy: "legacy", unverified: "pending" };
  const lvDiff = (l, f) => { const o = {}; for (const k of Object.keys(f)) { const was = k === "tagstr" ? arr(l.tags).join(", ") : l[k], a = was === undefined || was === null || was === false ? "" : was, z = f[k] === false ? "" : f[k]; if (JSON.stringify(a) !== JSON.stringify(z)) o[SHOWN[k] || k] = [typeof f[k] === "boolean" ? !!was : a, f[k]]; } return o; };
  const videoWrite = (id, who, video, by, x) => ["approved/s" + sid(), [[["lvl"], id], [["user"], who], [["video"], video], [["ts"], Date.now()], [["by"], by], ...(x.mobile ? [[["dev"], "Mobile"]] : []), ...(x.ct ? [[["ct"], x.ct]] : [])]];
  Object.assign(ACT, {
    async adGetLevels(c) {
      if (!["level_modify", "level_tags_modify", "level_custom_copies_modify", "level_updates_modify", "level_notes_modify"].some((p) => c.st.perms.has(p))) c.need("level_modify");
      const M = await model(c), n = new Map(); for (const r of M.BASE) n.set(r.lvl, (n.get(r.lvl) || 0) + 1);
      return { levels: M.LEVELS.map((l) => levelOut(l, n.get(l.id))), removed: c.st.perms.has("level_modify") ? M.removed.map((l) => levelOut(l)) : [] };
    },
    async adLevelAdd(c) { // { list, status, position, level_id, ...fields, picture?, verification: { video, mobile, ct }, day }
      c.need("level_modify"); slow(c, "lvladd", 20); const b = c.body, plat = b.list === "platformer", status = String(b.status || ""), v = b.verification || {}, video = okVideo(v.video), ct = okTime(v.ct); if (!["MainList", "Legacy", "Pending"].includes(status)) throw bad("Select a status.");
      if (v.video && !video) throw bad("Enter a valid verification video."); if (!video && status !== "Pending") throw bad("The verification video is required."); const pic = b.picture ? okPic(b.picture) : "", newId = b.level_id === null || b.level_id === undefined || b.level_id === "" ? 0 : Math.round(Number(b.level_id)); if (newId && !(newId > 0 && newId < 1e10)) throw bad("The level ID must be a number.");
      const f = levelFields(b, await model(c), plat); if (!f.name) throw bad("No level name provided."); if (!f.verifier) throw bad("No verifier selected."); if (plat && video && !ct) throw bad("Completion time is required for platformer levels.");
      const r = await editLevels(c, (S) => {
        const keys = [...S.M.LEVELS, ...S.M.removed].map((l) => +l._k).concat(arr(S.d.removed).map(Number), Object.keys(S.d.gone || {}).map(Number)), k = newId || Math.min(0, ...keys) - 1;
        if (S.M.LEVELS.some((l) => l.id === k || +l._k === k)) throw bad("That level ID is already on the list.", 409, "taken"); if (keys.includes(k)) throw bad("That level was on the list before. Put it back from the Removed levels instead.", 409, "removed");
        const l = Object.assign({ name: "", verifier: "", publisher: "", song: "", songUrl: "", face: "", desc: "", creators: [], tagstr: "", ver: "", size: "", created: Date.now() }, f, { mode: plat ? "plat" : "", legacy: status === "Legacy", unverified: status === "Pending" }); if (!l.creators.length && l.publisher) l.creators = [l.publisher];
        const lv = Object.assign({}, l, { _k: k, id: k }), p = place(S, lv, status, Math.round(Number(b.position)) || 0); S.ents.push([["added", String(k)], l]);
        if (status === "MainList") S.log({ k: "placed", id: k, n: l.name, from: null, to: p, ...near(S, lv), ...(plat ? { plat: true } : {}) });
        return { id: k, p, l };
      }, () => []);
      const W = []; if (video) W.push(videoWrite(r.id, f.verifier, video, c.name, { mobile: v.mobile, ct: plat ? ct : 0 })); if (pic) W.push(["approved/cfg_img_" + r.id, [[["cfg"], "img"], [["k"], r.id], [["img"], pic], [["ts"], Date.now()]]]);
      if (W.length) { await fsSaveAll(c.sa, W); await refresh(c); }
      await c.defer(auditPost(c, "lvlAdd", r.l.name, r.p ? "#" + r.p : status === "Legacy" ? "the legacy list" : "the pending list", { list: plat ? "platformer" : "classic", diff: Object.fromEntries(Object.entries({ status, position: r.p || null, level_id: newId || null, verifier: r.l.verifier, publisher: r.l.publisher, creators: r.l.creators, tags: r.l.tagstr, song: r.l.song, description: r.l.desc }).filter(([, x]) => x !== null && x !== "" && !(Array.isArray(x) && !x.length)).map(([k, x]) => [k, [null, x]])) }));
      return { id: r.id };
    },
    async adLevelSave(c) { // { id, level_id?, ...fields, picture? }
      const b = c.body, only = Object.keys(b).filter((k) => !["a", "id", "tags", "day"].includes(k)).length === 0; if (!only) c.need("level_modify"); if (b.tags !== undefined) c.need("level_tags_modify"); slow(c, "lvl", 60);
      const M0 = await model(c), l0 = lvOf(M0, b.id); if (!l0) throw fail(404, "gone", "That level is no longer on the list."); const plat = isPlat(l0), f = levelFields(b, M0, plat), pic = b.picture ? okPic(b.picture) : "";
      const newId = b.level_id === undefined ? l0.id : b.level_id === null || b.level_id === "" ? (l0.id > 0 ? 0 : l0.id) : Math.round(Number(b.level_id)); if (!newId) throw bad("Level ID is required."); if (newId !== l0.id && !(newId > 0 && newId < 1e10)) throw bad("The level ID must be a number.");
      const move = newId !== l0.id, diff = lvDiff(l0, f); if (move) diff.level_id = [l0.id > 0 ? l0.id : null, newId]; if (pic) diff.thumbnail = ["", "changed"]; if (!Object.keys(diff).length) return { id: l0.id };
      const [info, packs, pend] = move ? await Promise.all([fsGet(c.sa, "levelinfo/" + l0.id), fsGet(c.sa, "approved/cfg_packs"), allPending(c)]) : [];
      if (Object.keys(diff).some((k) => k !== "thumbnail")) await editLevels(c, (S) => {
        const l = needLv(S, l0.id), k = String(l._k), o = {}; for (const x of Object.keys(f)) if (lvDiff(l, { [x]: f[x] })[SHOWN[x] || x]) o[x] = f[x];
        if (move) { if (S.L.some((x) => x !== l && (x.id === newId || (+x._k === newId && x.id !== newId))) || S.M.removed.some((x) => x.id === newId || +x._k === newId)) throw bad("That level ID is already on the list.", 409, "taken"); S.ents.push([["idmap", k], String(newId) === k ? undefined : newId]); if (String(l.id) !== k) S.ents.push([["oldids", String(l.id)], +k]); }
        S.put(l, o); return true;
      }, () => {
        if (!move) return []; const W = [], swap = (i) => (Number(i) === Number(l0.id) ? newId : i);
        if (info && (info.u || info.n)) W.push(["levelinfo/" + newId, [...(info.u ? [[["u"], info.u]] : []), ...(info.n ? [[["n"], info.n]] : [])]], ["levelinfo/" + l0.id, null]);
        if (packs && arr(packs.packs).some((p) => arr(p.levels).some((i) => Number(i) === Number(l0.id)))) W.push(["approved/cfg_packs", [[["packs"], packs.packs.map((p) => Object.assign({}, p, { levels: arr(p.levels).map(swap) }))], [["ts"], Date.now()]]]);
        for (const p of pend.filter((x) => Number(x.lvl) === Number(l0.id)).slice(0, 200)) W.push(["pending/" + p._id, [[["lvl"], newId]]]); return W;
      });
      if (pic) { await fsSet(c.sa, "approved/cfg_img_" + l0._k, [[["cfg"], "img"], [["k"], l0._k], [["img"], pic], [["ts"], Date.now()]]); await refresh(c); }
      await c.defer(modLog(c.sa, c.name, "lvlEdit", f.name || l0.name, "", { list: listOf(l0), diff })); return { id: newId };
    },
    async adLevelMove(c) { // { id | gone: the key of a removed level, status, position, list?, day }
      c.need("level_modify"); slow(c, "lvl", 60); const b = c.body, to = String(b.status || ""); if (!["MainList", "Legacy", "Pending"].includes(to)) throw bad("Select a status."); let r = null;
      await editLevels(c, (S) => {
        const back = b.gone !== undefined && b.gone !== null ? S.M.removed.find((x) => String(x._k) === String(b.gone)) : null, l0 = back || needLv(S, b.id), was = back ? "Removed" : POS(l0), plat = b.list ? b.list === "platformer" : isPlat(l0), swap = plat !== isPlat(l0), from = was === "MainList" ? mainOf(S.L, isPlat(l0)).indexOf(l0) + 1 : null;
        const l = Object.assign({}, l0, { legacy: to === "Legacy", unverified: to === "Pending", mode: swap ? (plat ? "plat" : "") : l0.mode || "" }); if (!back) S.L.splice(S.L.indexOf(l0), 1);
        const n = mainOf(S.L, plat).length + 1, p = Math.round(Number(b.position)); if (to === "MainList" && !(p >= 1 && p <= n)) throw bad("Invalid position. (1-" + n + " allowed)"); if (to === was && !swap && (to !== "MainList" || p === from)) throw bad("The level is already there.");
        const at = place(S, l, to, p), f = {}; for (const k of ["legacy", "unverified"]) if (!!l0[k] !== l[k]) f[k] = l[k]; if (swap) f.mode = l.mode;
        if (back) {
          const k = String(l0._k), kept = ((S.d.gone || {})[k] || {}).lv; S.ents.push([["gone", k], undefined]);
          if (kept) S.ents.push([["added", k], Object.assign({}, kept, { legacy: l.legacy, unverified: l.unverified, mode: l.mode })]); else { S.ents.push([["removed"], arr(S.d.removed).filter((x) => String(x) !== k)]); S.put(l, f); }
        } else if (Object.keys(f).length) S.put(l, f);
        const e = { id: l.id, n: l.name, ...(plat ? { plat: true } : {}) }, prev = swap ? null : from;
        if (to === "Legacy") S.log({ k: "legacy", ...e, from: prev }); else if (to === "MainList") S.log({ k: was === "Legacy" ? "unlegacy" : prev === null ? "placed" : at < prev ? "raised" : "lowered", ...e, from: prev, to: at, ...near(S, l) });
        r = { name: l.name, list: plat ? "platformer" : "classic", was, from: prev, at }; return true;
      });
      const placed = to === "MainList" && r.from === null && r.was !== "Legacy";
      await c.defer(auditPost(c, placed ? "lvlAdd" : "lvlMove", r.name, placed ? "#" + r.at : to === "Legacy" ? (r.from ? "from #" + r.from + " " : "") + "to the legacy list" : to === "Pending" ? "to the pending list" : r.was === "Legacy" ? "from the legacy list to #" + r.at : "#" + r.from + " to #" + r.at, { list: r.list, diff: { status: [r.was, to], position: [r.from, r.at || null] } })); return {};
    },
    async adLevelDel(c) { // hides a level: it can be put back
      c.need("level_modify"); slow(c, "lvl", 60); let r = null;
      await editLevels(c, (S) => {
        const l = needLv(S, c.body.id), k = String(l._k), added = (S.d.added || {})[k]; S.L.splice(S.L.indexOf(l), 1); r = { name: l.name, list: listOf(l), was: POS(l), from: l.rank || null };
        if (S.M.addedKeys.has(k)) S.ents.push([["added", k], undefined], [["gone", k], { at: Date.now(), by: c.name, lv: added || {} }]); else S.ents.push([["removed"], [...arr(S.d.removed).filter((x) => String(x) !== k), +k]], [["gone", k], { at: Date.now(), by: c.name }]);
        S.log({ k: "removed", id: null, n: l.name, ...(isPlat(l) ? { plat: true } : {}) }); return true;
      });
      await c.defer(auditPost(c, "lvlRemove", r.name, "", { list: r.list, diff: { status: [r.was, "Removed"], position: [r.from, null] } })); return {};
    },
    async adCopySave(c) { // { id, was?: the copy's ID before, copy_id, types, status, published, description }
      c.need("level_custom_copies_modify"); slow(c, "copy", 60); const b = c.body, n = Math.round(Number(b.copy_id)), types = arr(b.types).filter((t) => COPY_TYPES.includes(t)); if (!(n > 0 && n < 1e12)) throw bad("No ID provided."); if (!types.length) throw bad("Select the type of the ID."); let r = null;
      await editLevels(c, (S) => {
        const l = needLv(S, b.id), old = arr(l.copies).map((x) => (x && typeof x === "object" ? x : { id: x })), i = b.was ? old.findIndex((x) => Number(x.id) === Number(b.was)) : -1; if (b.was && i < 0) throw fail(404, "gone", "That ID no longer exists."); if (n === Number(l.id)) throw bad("This is the level's own ID."); if (old.some((x, j) => j !== i && Number(x.id) === n)) throw bad("That ID is already in the list.", 409, "taken");
        const v = { id: n, t: types.join(", "), n: oneLine(b.description, 140), by: i >= 0 && old[i].by ? old[i].by : c.name, ...(b.status === "Banned" ? { b: true } : {}), ...(b.published ? {} : { h: true }) }, list = old.slice(); if (i >= 0) list[i] = v; else list.push(v); if (list.length > 60) throw bad("A level can have at most 60 IDs.");
        S.put(l, { copies: list }); r = { l, was: i >= 0 ? old[i] : null, v }; return true;
      });
      const show = (x) => (x ? { id_types: x.t || "", status: x.b ? "Banned" : "Allowed", published: !x.h, description: x.n || "" } : {}), a = show(r.was), z = show(r.v), diff = {}; for (const k of Object.keys(z)) if (a[k] !== z[k]) diff[k] = [r.was ? a[k] : null, z[k]]; if (r.was && Number(r.was.id) !== n) diff.copy_id = [r.was.id, n];
      await c.defer(modLog(c.sa, c.name, r.was ? "copyEdit" : "copyAdd", r.l.name, n + " (" + r.v.t + ")", { list: listOf(r.l), diff })); return {};
    },
    async adCopyDel(c) { c.need("level_custom_copies_modify"); slow(c, "copy", 60); let r = null; await editLevels(c, (S) => { const l = needLv(S, c.body.id), old = arr(l.copies), list = old.filter((x) => Number(x && typeof x === "object" ? x.id : x) !== Number(c.body.copy_id)); if (list.length === old.length) return null; S.put(l, { copies: list }); r = l; return true; }); if (r) await c.defer(modLog(c.sa, c.name, "copyDel", r.name, String(c.body.copy_id), { list: listOf(r), diff: { copy_id: [Number(c.body.copy_id), null] } })); return {}; },
    // levelinfo/<level>: u { id: { t (type), d (date), x, bn, at } } updates, n { id: { k (kind), d, x, bn, at } } notes
    async adGetInfo(c) { if (!c.st.perms.has("level_notes_modify")) c.need("level_updates_modify"); const l = lvOf(await model(c), c.body.id); if (!l) throw fail(404, "gone", "That level is no longer on the list."); return lvlInfoPub((await fsGet(c.sa, "levelinfo/" + l.id)) || {}, true); },
    async adInfoSave(c) { // { id: level, what: "note" | "update", one?: its ID, type, date, text }
      const b = c.body, up = b.what === "update"; c.need(up ? "level_updates_modify" : "level_notes_modify"); slow(c, "info", 60); const l = lvOf(await model(c), b.id); if (!l) throw fail(404, "gone", "That level is no longer on the list.");
      const x = lim(b.text, 600), date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || "")) ? String(b.date) : "", type = String(b.type || ""), okType = (up ? ["buff", "nerf", "balance", "bugfix", "other"] : ["public", "reviewer", "other"]).includes(type); if (!okType) throw bad("Select a type."); if (!x && !up) throw bad("Write a note."); if (up && !date) throw bad("Select when the update was released.");
      const key = up ? "u" : "n", doc = (await fsGet(c.sa, "levelinfo/" + l.id)) || {}, old = b.one ? (doc[key] || {})[b.one] : null; if (b.one && !old) throw fail(404, "gone", "That " + b.what + " no longer exists.");
      const v = Object.assign(up ? { t: type } : { k: type }, date ? { d: date } : {}, { x, bn: old ? old.bn || c.name : c.name, at: old ? old.at || Date.now() : Date.now() }); await fsSet(c.sa, "levelinfo/" + l.id, [[[key, old ? String(b.one) : sid()], v]]);
      const diff = {}, was = old || {}; for (const [k, n] of [[up ? "t" : "k", "type"], ["d", "timestamp"], ["x", up ? "changelog" : "note"]]) if ((was[k] || "") !== (v[k] || "")) diff[n] = [old ? was[k] || "" : null, v[k] || ""]; await c.defer(modLog(c.sa, c.name, (up ? "upd" : "note") + (old ? "Edit" : "Add"), l.name, type, { list: listOf(l), diff })); return {};
    },
    async adInfoDel(c) { const b = c.body, up = b.what === "update", key = up ? "u" : "n"; c.need(up ? "level_updates_modify" : "level_notes_modify"); const l = lvOf(await model(c), b.id), doc = l ? (await fsGet(c.sa, "levelinfo/" + l.id)) || {} : {}, old = (doc[key] || {})[String(b.one)]; if (!old) return { gone: true }; await fsSet(c.sa, "levelinfo/" + l.id, [[[key, String(b.one)], undefined]]); await c.defer(modLog(c.sa, c.name, up ? "updDel" : "noteDel", l.name, old.t || old.k || "", { list: listOf(l), diff: { [up ? "changelog" : "note"]: [old.x || "", null] } })); return {}; },
  });

  // ---------- packs and their tiers, bounties, pending levels, badges ----------
  // approved/cfg_packs { packs: [{ name, tier, color, desc, levels: [ids] }], tiers: { classic: [{ id, name, color, placement }], platformer: [...] } (see tiers.js) }
  const hex = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v).toLowerCase() : "");
  const packOut = (M, k) => { const lv = arr(k.levels).map((i) => M.lvById.get(i)).filter(Boolean); return { name: String(k.name || ""), tier: tierIn(M.tiers[listOf(lv[0])], k.tier).id, color: hex(k.color), description: String(k.desc || ""), levels: lv.map((l) => levelRef(l)), gone: arr(k.levels).length - lv.length }; }, soonOut = (x) => ({ name: String(x.name || ""), verifier: String(x.by || ""), note: String(x.note || ""), estimate: String(x.est || "") });
  /** the name, description and levels of a pack form, checked */
  function packForm(M, b) {
    const n = oneLine(b.name, 61).trim(), lv = [...new Set(arr(b.levels).map((i) => lvOf(M, i)).filter(Boolean))];
    if (!n) throw bad("No pack name provided."); if (n.length > 60) throw bad("Pack names are at most 60 characters."); if (/[<>]/.test(n)) throw bad("Pack names can't use < or >."); if (!lv.length) throw bad("Select the levels of the pack."); if (lv.some((l) => isPlat(l) !== isPlat(lv[0]))) throw bad("The levels of a pack have to be on the same list.");
    return { n, lv, list: listOf(lv[0]), v: { name: n, levels: lv.map((l) => l.id), desc: lim(b.description, 300) } };
  }
  const BOUNTY_KINDS = ["bounty", "weekly", "monthly", "event"], BOUNTY_LEVELS = ["easy", "medium", "hard"], Cap = (s) => s[0].toUpperCase() + s.slice(1);
  const bountyOut = (M, b) => { const s = bountyState(M, b); return s ? { id: String(b.id), type: Cap(BOUNTY_KINDS.includes(b.kind) ? b.kind : "bounty"), difficulty: Cap(BOUNTY_LEVELS.includes(b.diff) ? b.diff : "medium"), level: levelRef(s.level), start: +b.ts || 0, end: +b.until || null, target: +b.goal || null, is_target_public: !b.hg, completions: s.done.length } : null; };
  const editBounties = (c, fn) => fsEdit(c.sa, "approved/cfg_bounties", async (doc) => { const all = await fn(JSON.parse(JSON.stringify((doc && arr(doc.list)) || []))); return all ? [[["cfg"], "bounties"], [["list"], all], [["ts"], Date.now()]] : null; });
  const tierName = (M, list, id) => tierIn(M.tiers[list], id).name, taken = (n) => bad("There already is a pack called " + n + ".", 409, "taken");
  Object.assign(ACT, {
    async adGetPacks(c) { if (!c.st.perms.has("pack_tier_modify")) c.need("pack_modify"); const M = await model(c); return { packs: arr(M.packsRaw).filter((k) => k && k.name).map((k) => packOut(M, k)), tiers: M.tiers }; },
    async adPackSave(c) { // { was?, name, tier, color, description, levels: [ids] }
      c.need("pack_modify"); slow(c, "pack", 60); const b = c.body, M = await model(c), { n, lv, list, v } = packForm(M, b), tier = M.tiers[list].find((x) => x.id === b.tier); let was = null; if (!tier) throw bad("No pack tier selected.");
      Object.assign(v, { tier: tier.id, color: hex(b.color) });
      await editList(c, "packs", () => arr(M.packsRaw), (l) => { const i = b.was ? l.findIndex((k) => low(k.name) === low(b.was)) : -1; if (b.was && i < 0) throw fail(404, "gone", "That pack no longer exists."); if (l.some((k, j) => j !== i && low(k.name) === low(n))) throw taken(n); was = i >= 0 ? l[i] : null; if (i >= 0) l[i] = Object.assign({}, l[i], v); else l.push(v); return l; });
      await refresh(c); const names = (ids) => arr(ids).map((i) => (lvOf(M, i) || {}).name || String(i)), diff = {}; for (const [k, a, z] of [["name", was && was.name, n], ["tier", was && tierName(M, list, was.tier), tier.name], ["color", was && hex(was.color), v.color], ["description", was && (was.desc || ""), v.desc], ["levels", was && names(was.levels), names(v.levels)]]) if (JSON.stringify(a) !== JSON.stringify(z)) diff[k] = [was ? a : null, z];
      await c.defer(modLog(c.sa, c.name, was ? "packEdit" : "packAdd", n, "", { list: listOf(lv[0]), diff })); return {};
    },
    // "New pack tier" and "Edit pack tier": { id?, list, name, color, placement, pack?: { name, description, levels }: the first pack of a new tier }
    async adTierSave(c) {
      c.need("pack_tier_modify"); slow(c, "tier", 30); const b = c.body, M = await model(c), list = b.list === "platformer" ? "platformer" : "classic", n = oneLine(b.name, 101).trim(), color = okColor(b.color), at = Math.round(Number(b.placement)), id = b.id ? String(b.id) : "t" + sid(); let was = null, first = null;
      if (!n) throw bad("No tier name provided."); if (n.length > 100) throw bad("Tier names are at most 100 characters."); if (/[<>]/.test(n)) throw bad("Tier names can't use < or >."); if (!color) throw bad("Select the color of the tier."); if (!(at >= 1 && at <= 1000)) throw bad("The placement order has to be at least 1.");
      if (!b.id) { c.need("pack_modify"); first = packForm(M, b.pack || {}); if (first.list !== list) throw bad("The levels of the pack have to be on the same list as its tier."); }
      await fsEdit(c.sa, "approved/cfg_packs", (doc) => {
        const all = tiersOn(doc && doc.tiers, list), i = b.id ? all.findIndex((x) => x.id === id) : -1, v = { id, name: n, color, placement: at }; if (b.id && i < 0) throw fail(404, "gone", "That pack tier no longer exists.");
        was = i >= 0 ? all[i] : null; if (i >= 0) all[i] = v; else all.push(v);
        const packs = first && JSON.parse(JSON.stringify(doc && Array.isArray(doc.packs) ? doc.packs : arr(M.packsRaw))); if (packs) { if (packs.some((k) => low(k.name) === low(first.n))) throw taken(first.n); packs.push(Object.assign(first.v, { tier: id, color: "" })); }
        return [[["cfg"], "packs"], [["tiers", list], all], ...(packs ? [[["packs"], packs]] : []), [["ts"], Date.now()]];
      });
      await refresh(c); const diff = {}; for (const [k, z] of [["name", n], ["color", color], ["placement", at]]) if (!was || was[k] !== z) diff[k] = [was ? was[k] : null, z];
      await c.defer((async () => { await modLog(c.sa, c.name, was ? "tierEdit" : "tierAdd", n, "", { list, diff }); if (first) await modLog(c.sa, c.name, "packAdd", first.n, "", { list, diff: { name: [null, first.n], tier: [null, n], levels: [null, first.lv.map((l) => l.name)] } }); })()); return { id };
    },
    async adTierDel(c) { // { id, list }
      c.need("pack_tier_modify"); slow(c, "tier", 30); const M = await model(c), list = c.body.list === "platformer" ? "platformer" : "classic", id = String(c.body.id || ""), t = M.tiers[list].find((x) => x.id === id); if (!t) return { gone: true };
      const inside = arr(M.packsRaw).map((k) => packOut(M, k)).filter((k) => k.levels.length && listOf(M.lvById.get(k.levels[0].id)) === list && k.tier === id); if (inside.length) throw bad("There " + (inside.length > 1 ? "are still " + inside.length + " packs" : "is still 1 pack") + " in it. Delete or move " + (inside.length > 1 ? "them" : "it") + " first.", 409, "used");
      if (M.tiers[list].length < 2) throw bad("There has to be at least one pack tier.", 409, "last");
      await fsEdit(c.sa, "approved/cfg_packs", (doc) => [[["cfg"], "packs"], [["tiers", list], tiersOn(doc && doc.tiers, list).filter((x) => x.id !== id)], [["ts"], Date.now()]]);
      await refresh(c); await c.defer(modLog(c.sa, c.name, "tierDel", t.name, "", { list, diff: { color: [t.color, null], placement: [t.placement, null] } })); return {};
    },
    async adPackDel(c) { c.need("pack_modify"); slow(c, "pack", 60); const M = await model(c); let k = null; await editList(c, "packs", () => arr(M.packsRaw), (l) => { k = l.find((x) => low(x.name) === low(c.body.name)); return k ? l.filter((x) => x !== k) : null; }); if (k) { await refresh(c); const o = packOut(M, k); await c.defer(modLog(c.sa, c.name, "packDel", o.name, "", { list: o.levels[0] && o.levels[0].platformer ? "platformer" : "classic", diff: { tier: [tierName(M, listOf(M.lvById.get((o.levels[0] || {}).id)), o.tier), null], levels: [o.levels.map((l) => l.name), null] } })); } return {}; },
    async adPackMove(c) { // the order the packs are shown in: { name, to: its new place, from 0 }
      c.need("pack_modify"); slow(c, "pack", 60); const M = await model(c); await editList(c, "packs", () => arr(M.packsRaw), (l) => { const i = l.findIndex((x) => low(x.name) === low(c.body.name)), to = Math.max(0, Math.min(l.length - 1, Math.round(Number(c.body.to)))); if (i < 0 || !(to >= 0) || i === to) return null; const [k] = l.splice(i, 1); l.splice(to, 0, k); return l; }); await refresh(c); return {};
    },
    // the Bounty Board: approved/cfg_bounties { list } (see bounties.js)
    async adGetBounties(c) { c.need("bounty_manage"); const M = await model(c); return { bounties: arr(M.bounties).filter((b) => b && b.id).map((b) => bountyOut(M, b)).filter(Boolean) }; },
    async adBountySave(c) { // "Post Bounty" and "Edit Bounty": { id?, type, difficulty, level, start, end, target, is_target_public }
      c.need("bounty_manage"); slow(c, "bounty", 30); const b = c.body, M = await model(c), l = lvOf(M, b.level), kind = low(b.type), diff0 = low(b.difficulty), start = Math.round(Number(b.start)), end = b.end ? Math.round(Number(b.end)) : 0, goal = b.target === null || b.target === undefined || b.target === "" ? 0 : Number(b.target), id = b.id ? String(b.id) : "b" + sid(); let was = null;
      if (!BOUNTY_KINDS.includes(kind)) throw bad("No bounty type selected."); if (!BOUNTY_LEVELS.includes(diff0)) throw bad("No bounty difficulty selected."); if (!l) throw bad("No level selected.");
      if (!(start > Date.UTC(2000, 0, 1) && start < Date.now() + 1500 * DAY)) throw bad("No start date selected."); if (end && !(end > start)) throw bad("End date must be after start date."); if (goal && !(Number.isInteger(goal) && goal > 0 && goal <= 100000)) throw bad("Target submissions must be a positive integer.");
      const v = { id, kind, diff: diff0, lvl: l.id, ts: start, until: end, goal, hg: !b.is_target_public, dated: true };
      await editBounties(c, (all) => { const i = b.id ? all.findIndex((x) => String(x.id) === id) : -1; if (b.id && i < 0) throw fail(404, "gone", "That bounty no longer exists."); was = i >= 0 ? all[i] : null; if (i >= 0) all[i] = Object.assign({}, all[i], v); else all.push(Object.assign(v, { by: c.name })); return all; });
      await refresh(c); const say = (x) => { const o = bountyOut(M, x); return { bounty_type: o ? o.type : x.kind, bounty_difficulty: o ? o.difficulty : x.diff, level: o ? o.level.name : "", start_date: new Date(+x.ts || 0).toISOString(), end_date: +x.until ? new Date(+x.until).toISOString() : null, target_submissions: +x.goal || null, is_target_public: !x.hg }; }, A = was ? say(was) : {}, Z = say(v), diff = {}; for (const k of Object.keys(Z)) if (A[k] !== Z[k]) diff[k] = [was ? A[k] : null, Z[k]];
      await c.defer(modLog(c.sa, c.name, was ? "bountyEdit" : "bountyAdd", l.name, Z.bounty_type, { list: listOf(l), diff })); return { id };
    },
    async adBountyDel(c) {
      c.need("bounty_manage"); slow(c, "bounty", 30); const M = await model(c); let was = null; await editBounties(c, (all) => { was = all.find((x) => String(x.id) === String(c.body.id)); return was ? all.filter((x) => x !== was) : null; }); if (!was) return { gone: true };
      await refresh(c); const l = lvOf(M, was.lvl), o = bountyOut(M, was); await c.defer(modLog(c.sa, c.name, "bountyDel", (l && l.name) || "", o ? o.type : String(was.kind || ""), { list: listOf(l), diff: { bounty_difficulty: [o ? o.difficulty : was.diff, null] } })); return {};
    },
    async adBountySync(c) { c.need("bounty_manage"); slow(c, "sync", 6); await refresh(c); const M = await model(c), b = arr(M.bounties).find((x) => String(x.id) === String(c.body.id)); if (!b) throw fail(404, "gone", "That bounty no longer exists."); return { completions: (bountyState(M, b) || { done: [] }).done.length }; }, // they are counted from the records, so this reads the records again
    async adGetSoon(c) { c.need("level_modify"); const M = await model(c); return { soon: arr(M.soonRaw).filter((x) => x && x.name).map(soonOut) }; },
    async adSoonSave(c) { // { was?, name, verifier, note, estimate }: a level that isn't finished yet, only shown in the Pending list
      c.need("level_modify"); slow(c, "soon", 60); const b = c.body, M = await model(c), n = oneLine(b.name, 61).trim(), v = { name: n, by: okName(b.verifier, "verifier"), note: lim(b.note, 300), est: NLWE.includes(b.estimate) ? b.estimate : "" }; let was = null; if (!n) throw bad("No level name provided."); if (n.length > 60) throw bad("Level names are at most 60 characters."); if (M.LEVELS.some((l) => low(l.name) === low(n))) throw bad(n + " is already on the list.", 409, "taken");
      await editList(c, "soon", () => arr(M.soonRaw), (l) => { const i = b.was ? l.findIndex((x) => low(x.name) === low(b.was)) : -1; if (b.was && i < 0) throw fail(404, "gone", "That pending level no longer exists."); if (l.some((x, j) => j !== i && low(x.name) === low(n))) throw bad(n + " is already in the pending list.", 409, "taken"); was = i >= 0 ? l[i] : null; if (i >= 0) l[i] = Object.assign({}, l[i], v); else l.push(v); return l; });
      await refresh(c); const a = was ? soonOut(was) : {}, z = soonOut(v), diff = {}; for (const k of Object.keys(z)) if ((a[k] || "") !== z[k]) diff[k] = [was ? a[k] : null, z[k]]; await c.defer(modLog(c.sa, c.name, was ? "soonEdit" : "soonAdd", n, "", { diff })); return {};
    },
    async adSoonDel(c) { c.need("level_modify"); slow(c, "soon", 60); const M = await model(c); let x = null; await editList(c, "soon", () => arr(M.soonRaw), (l) => { x = l.find((y) => low(y.name) === low(c.body.name)); return x ? l.filter((y) => y !== x) : null; }); if (x) { await refresh(c); if (!c.body.placed) await c.defer(modLog(c.sa, c.name, "soonDel", x.name, "", { diff: { verifier: [x.by || "", null] } })); } return {}; },
    // badges staff gave by hand: approved/cfg_badges { grants: { player: { badge: { i (up to this tier, from 0), t (when), by } } } }
    async adGetBadges(c) {
      c.need("user_modify"); const M = await model(c), all = await everyone(c), nm = new Map(all.map((u) => [low(u.name), u.name])), out = [];
      for (const k of Object.keys(M.grants || {})) for (const code of Object.keys(M.grants[k] || {})) { const g = M.grants[k][code]; if (g) out.push({ name: nm.get(k) || k, code, tier: Number(g.i) || 0, t: Number(g.t) || 0, by: String(g.by || "") }); }
      return { grants: out.sort((a, b) => b.t - a.t), catalog: catalog() };
    },
    async adBadgeSave(c) { // { name, code, tier, keep?: never take a higher tier back }
      c.need("user_modify"); slow(c, "badge", 60); const u = await findUser(c, c.body.name), k = low(u.name), b = catalog().find((x) => x.code === c.body.code), i = Math.round(Number(c.body.tier) || 0); if (!b) throw bad("Select a badge."); if (!(i >= 0 && i < b.tiers.length)) throw bad("Select a tier.");
      const was = (((await model(c)).grants || {})[k] || {})[b.code]; if (was && ((Number(was.i) || 0) === i || (c.body.keep && Number(was.i) > i))) return { same: true };
      await fsSet(c.sa, "approved/cfg_badges", [[["cfg"], "badges"], [["grants", k, b.code], { i, t: Date.now(), by: c.name }], [["ts"], Date.now()]]); await refresh(c);
      await c.defer(modLog(c.sa, c.name, was ? "badgeEdit" : "badgeAdd", u.name, b.tiers[i].title, { diff: { badge: [was ? (b.tiers[Number(was.i) || 0] || {}).title || "" : null, b.tiers[i].title] } })); return {};
    },
    async adBadgeDel(c) { // { name, code, tier?: only this tier and the ones above it, given?: say so when it wasn't given by the staff }: they keep it only if they earn it on their own
      c.need("user_modify"); slow(c, "badge", 60); const k = low(c.body.name), M = await model(c), was = ((M.grants || {})[k] || {})[c.body.code], down = Math.round(Number(c.body.tier)) - 1; if (!was || (c.body.given && down >= (Number(was.i) || 0))) { if (c.body.given) throw bad("it wasn't given by the staff.", 409, "earned"); return { gone: true }; } const b = catalog().find((x) => x.code === c.body.code), n = b ? (b.tiers[Number(was.i) || 0] || b.tiers[0]).title : String(c.body.code);
      await fsSet(c.sa, "approved/cfg_badges", [[["cfg"], "badges"], [["grants", k, String(c.body.code)], down >= 0 ? Object.assign({}, was, { i: down }) : undefined], [["ts"], Date.now()]]); await refresh(c); await c.defer(modLog(c.sa, c.name, "badgeDel", oneLine(c.body.name, 40), n, { diff: { badge: [n, null] } })); return {};
    },
  });
  /*NEXT*/
  return ACT;
}
