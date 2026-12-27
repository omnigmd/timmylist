// Cloudflare Pages Function: /api/discord is TML Manager, the Timmylist Discord bot. Discord sends every slash command, button and
// form here ("Interactions Endpoint URL"). The commands copy AREDL Manager's (functions/_lib/botcommands.js has the list):
//   /tml level, /tml leaderboard, /list mutualvictors, /syncroles, /syncfor, /nopinglist, /timeout, /embed, /message, /settings, /ping
// Secrets: DISCORD_BOT_TOKEN, FIREBASE_SERVICE_ACCOUNT. The owner turns the commands on with /api/social { a: "sqBotSetup", go: 1 }.
//
// What the bot remembers is staff/bot in Firestore: home (its server), ch (channels), roles, npl (No Ping List), emb / msg (messages it
// sent, by name) and p (forms waiting for an answer). Everything but /tml, /list and /ping only works in the home server, and only a
// Timmylist admin can use /settings, because the staff archive holds private reviewer notes.
import { model, levelBrief, userOut, findLevel } from "./v2/[[path]].js";
import { fsGet, fsSet, fsList, isAdmin, isOwnerUid, playerOf } from "./social.js";
import { sendDm, call } from "../_lib/discorddm.js";
import { COLORS, md } from "../_lib/botposts.js";
import { COMMAND_DEFS } from "../_lib/botcommands.js";
import { countryName } from "../_lib/data.js";

const SITE = "https://www.timmylist.org";
const PUBLIC_KEY = "0e3441596f511a1c8c841af0fe17cf453750dea5c02173cd42588564a58eade4"; // public by design: Discord shows it for every app
const EPH = 64, V2 = 32768, PER_PAGE = 11;
const P = { ADMIN: 1n << 3n, MANAGE_GUILD: 1n << 5n, TIMEOUT: 1n << 40n };
// kick, ban, admin, channels, server, messages, mention everyone, nicknames, roles, webhooks, timeout: never hand these out by /syncroles
const DANGER = [1, 2, 3, 4, 5, 13, 17, 27, 28, 29, 40].reduce((a, b) => a | (1n << BigInt(b)), 0n);

// ---- small helpers ----
const clip = (s, n) => { s = String(s == null ? "" : s); return s.length > n ? s.slice(0, n - 1) + "\u2026" : s; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const low = (s) => String(s == null ? "" : s).toLowerCase();
const hex = (s) => { const out = new Uint8Array(s.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16); return out; };
const isHex = (s, n) => typeof s === "string" && s.length === n && /^[0-9a-fA-F]+$/.test(s);
const json = (o, status, headers) => new Response(JSON.stringify(o), { status: status || 200, headers: Object.assign({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, headers || {}) });
const enc = (s) => encodeURIComponent(s).replace(/\(/g, "%28").replace(/\)/g, "%29");
const none = { parse: [] };
const has = (perms, bit) => { let p = 0n; try { p = BigInt(perms || 0); } catch (e) {} return !!(p & P.ADMIN) || !!(p & bit); };
class Say extends Error {} // stops a command and shows its text (only to the person who ran it)
const stop = (t) => { throw new Say(t); };

// ---- message pieces (Discord's "components v2", what AREDL's bot uses) ----
const text = (content) => ({ type: 10, content });
const line = () => ({ type: 14, spacing: 1 });
const linkBtn = (label, url) => ({ type: 2, style: 5, label, url });
const btn = (label, style, id) => ({ type: 2, style, label, custom_id: id });
const rowOf = (...c) => ({ type: 1, components: c });
const box = (color, ...components) => ({ type: 17, accent_color: color, components: components.filter(Boolean) });
const v2 = (components, eph) => ({ flags: V2 | (eph ? EPH : 0), components, allowed_mentions: none });
const note = (content, eph) => ({ content, allowed_mentions: none, flags: eph ? EPH : 0 });
const user = (n) => "[" + md(n) + "](" + SITE + "/profile/user/" + enc(n) + ")";
const levelLink = (l) => SITE + "/list/" + enc(l.id);

// ---- signature check: Discord signs every request with Ed25519 (timestamp + raw body) ----
async function verifySignature(request, body, publicKey) {
  const sig = request.headers.get("x-signature-ed25519"), ts = request.headers.get("x-signature-timestamp");
  if (!isHex(publicKey, 64) || !isHex(sig, 128) || !ts) return false;
  const msg = new TextEncoder().encode(ts + body), keyBytes = hex(publicKey), sigBytes = hex(sig);
  for (const alg of [{ name: "Ed25519" }, { name: "NODE-ED25519", namedCurve: "NODE-ED25519" }]) {
    let key;
    try { key = await crypto.subtle.importKey("raw", keyBytes, alg, false, ["verify"]); } catch (e) { continue; }
    try { return await crypto.subtle.verify(alg.name, key, sigBytes, msg); } catch (e) { return false; }
  }
  return false;
}

// ---- who is who: Timmylist accounts and the Discord accounts linked to them ----
let WHO = { t: 0, v: null };
async function people(sa) {
  if (WHO.v && WHO.t > Date.now()) return WHO.v;
  const [names, links] = await Promise.all([fsList(sa, "usernames", 1800), fsList(sa, "discord", 1800)]);
  const dc = new Map();
  for (const d of links) { const id = /^\d{5,25}$/.test(String(d.id || "")) ? String(d.id) : (/\/avatars\/(\d{5,25})\//.exec(String(d.avatar || "")) || [])[1]; if (id) dc.set(d._id, id); }
  const byDiscord = new Map(), byPlayer = new Map();
  for (const n of names) {
    const uid = String(n.uid || ""), id = (/^discord_(\d{5,25})$/.exec(uid) || [])[1] || dc.get(uid); if (!uid || !id) continue;
    const player = playerOf(n._id); // the name this account has on the list
    if (!byDiscord.has(id)) byDiscord.set(id, []); byDiscord.get(id).push({ uid, player });
    byPlayer.set(player, id);
  }
  WHO = { t: Date.now() + 120000, v: { byDiscord, byPlayer } };
  return WHO.v;
}
const uidsOf = async (sa, did) => ["discord_" + did].concat(((await people(sa)).byDiscord.get(String(did)) || []).map((x) => x.uid));
async function siteRank(sa, did) { let r = ""; for (const u of new Set(await uidsOf(sa, did))) { if (await isOwnerUid(sa, u)) return "owner"; if (await isAdmin(sa, u)) r = "admin"; } return r; }

const MEM = new Map();
async function memberOf(c, id) { // the person in this server, or null
  const k = c.guild + "/" + id, hit = MEM.get(k); if (hit && hit.t > Date.now()) return hit.v;
  const r = await call(c.token, "/guilds/" + c.guild + "/members/" + id); if (!r.ok && r.status !== 404) return undefined;
  const v = r.ok ? r.j : null; if (MEM.size > 500) MEM.clear(); MEM.set(k, { t: Date.now() + 300000, v }); return v;
}

// ---- the bot's own settings ----
const conf = async (c) => (c._conf = c._conf || Object.assign({ ch: {}, roles: {}, npl: {}, emb: {}, msg: {}, p: {} }, (await fsGet(c.sa, "staff/bot")) || {}));
const save = (c, entries) => fsSet(c.sa, "staff/bot", entries);
async function home(c) { // commands that touch the server only work in the Timmylist's own
  if (!c.guild) stop(":x: Use this command in the Timmylist server.");
  const s = await conf(c); if (!s.home) stop(":x: The bot isn't set up here yet. A Timmylist admin has to run `/settings setup` first.");
  if (s.home !== c.guild) stop(":x: This command only works in the Timmylist server.");
  return s;
}
async function api(c, path, method, body, why, reason) {
  const r = await call(c.token, path, method, body, reason); if (r.ok) return r.j;
  stop(":x: " + why + (r.status === 403 ? " Check the bot's permissions and try again." : r.status === 404 ? " It may have been deleted." : " (" + clip(md((r.j && r.j.message) || r.status), 150) + ")"));
}
// forms and previews: what was asked is kept under an id until the button is pressed
const WAIT = 15 * 60000;
async function hold(c, id, v) {
  const p = (await conf(c)).p || {}, ents = [[["p", id], Object.assign({ u: c.me.id, t: Date.now() }, v)]];
  for (const k of Object.keys(p)) if (k !== id && !(p[k].t > Date.now() - WAIT)) ents.push([["p", k], undefined]);
  await save(c, ents);
}
async function held(c, id) {
  const p = ((await conf(c)).p || {})[id];
  if (!p || !(p.t > Date.now() - WAIT)) stop(":x: Confirmation not received within 15 minutes, cancelling");
  if (p.u !== c.me.id) stop(":x: Only the person who started this can do that.");
  return p;
}

// ---- /tml level ----
function levelColor(p) {
  if (!(p > 0)) return COLORS.blue;
  for (const [max, col] of [[50, 0xff0000], [150, 0xff8000], [300, 0xffea00], [500, 0xbfff40], [750, 0x00ff00], [1000, 0x00ffff], [1250, 0x0080ff], [1500, 0x0000ff]]) if (p <= max) return col;
  return COLORS.blue;
}
const X = (c) => model(c.env, c.origin);
const posOf = (l) => (l.rank > 0 ? "#" + l.rank : l.legacy ? "Legacy" : "Pending");
async function cmdLevel(c, o) {
  const x = await X(c), l = findLevel(x, enc(String(o.level || ""))); // findLevel decodes it again
  if (!l) stop(":x: Error finding that level! Be sure to pick from the suggested options.");
  const b = levelBrief(x, l), ver = x.M.BASE.find((r) => x.lv(r.lvl) === l && low(r.user) === low(l.verifier));
  const video = ver && /^https?:\/\//.test(String(ver.video || "")) ? ver.video : b.youtube_id ? "https://www.youtube.com/watch?v=" + b.youtube_id : "";
  const people = [b.verifier && "Verified by " + user(b.verifier), b.publisher && "published by " + user(b.publisher), b.creators.length && "created by " + b.creators.map(user).join(", ")].filter(Boolean).join(", ");
  const about = text(l.desc ? "-# " + clip(md(l.desc).replace(/\s*\n\s*/g, " "), 900) : "_No description._");
  const pic = b.youtube_id ? "https://img.youtube.com/vi/" + b.youtube_id + "/hqdefault.jpg" : b.thumbnail;
  const info = ["### **ID:** " + (b.level_id ? "[" + b.level_id + "](https://gdbrowser.com/" + b.level_id + ")" : "None"), "**Points:** " + b.points];
  if (b.edel_enjoyment) info.push("**EDEL Enjoyment:** " + b.edel_enjoyment.toFixed(2) + (b.is_edel_pending ? " :warning:" : ""));
  if (b.nlw_tier) info.push("**NLW Tier:** " + b.nlw_tier);
  if (b.gddl_tier) info.push("**GDDL Tier:** " + b.gddl_tier.toFixed(2));
  const tag = (t) => "[" + md(t) + "](" + SITE + "/list?filters=" + enc(JSON.stringify({ tags: { [t]: true } })) + ")";
  const parts = [text("## " + md(b.name) + " (" + posOf(l) + ")"), line(),
    pic ? { type: 9, components: [about], accessory: { type: 11, media: { url: pic }, description: clip("Verified by " + (b.verifier || "nobody yet") + (b.publisher ? ", published by " + b.publisher : ""), 200) } } : about,
    people && (video ? { type: 9, components: [text(people)], accessory: linkBtn("Watch", video) } : text(people)),
    line(), text(info.join("\n### "))];
  if (b.tags.length) parts.push(line(), text("Tags: " + b.tags.map(tag).join(", ")));
  return v2([box(levelColor(l.rank), ...parts), rowOf(linkBtn("Open In Timmylist", levelLink(l)))]);
}

// ---- /tml leaderboard ----
async function cmdBoard(c, o) {
  const x = await X(c), nf = low(o.name).trim(), cc = low(o.country).trim();
  if (cc && !COUNTRIES.includes(cc)) stop(":x: I don't know that country. Pick one from the suggestions.");
  let rows = x.board.filter((s) => (!nf || s.key.includes(nf)) && (!cc || x.cc(s.key) === cc));
  if (o.sort === "RawPoints") rows = rows.slice().sort((a, b) => b.level_points - a.level_points);
  if (o.sort === "ExtremeCount") rows = rows.slice().sort((a, b) => b.main - a.main || b.total_points - a.total_points);
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE)), page = Math.min(pages, Math.max(1, Number(o.page) || 1)), show = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const ids = c.guild && c.sa ? (await people(c.sa).catch(() => null) || {}).byPlayer : null; // like AREDL: someone in this server shows as their Discord name
  const here = await Promise.all(show.map(async (s) => { const id = ids && ids.get(s.key); return id && (await memberOf(c, id).catch(() => null)) ? id : ""; }));
  const value = (s) => (o.sort === "ExtremeCount" ? s.main + (s.main === 1 ? " extreme" : " extremes") : (o.sort === "RawPoints" ? s.level_points : s.total_points).toFixed(1) + "pts");
  const row = (s, i) => { const cl = x.clanOf(s.key);
    return { type: 9, components: [text("- #" + s.rank + " - " + (cl && cl.tag ? "[[" + md(cl.tag) + "]](" + SITE + "/profile/clan/" + enc(cl.tag) + ") " : "") + (here[i] ? "<@" + here[i] + ">" : md(s.name)) + " - " + value(s))], accessory: linkBtn("Go", SITE + "/profile/user/" + enc(s.name)) }; };
  return v2([box(COLORS.blue, text("## Timmylist Leaderboard" + (nf ? " (" + md(clip(o.name, 40)) + ")" : "") + (cc ? " (" + countryName(x.M, cc) + ")" : "")), line(),
    ...(show.length ? show.map(row) : [text("*No players found.*")]), line(),
    text("Last updated at <t:" + Math.floor(Date.now() / 1000) + ":t> | Page " + page + " of " + pages), rowOf(linkBtn("Open In Timmylist", SITE + "/leaderboard")))]);
}

// ---- /list mutualvictors ----
async function cmdMutual(c, o) {
  const x = await X(c), a = findLevel(x, enc(String(o.level1 || ""))), b = o.level2 ? findLevel(x, enc(String(o.level2))) : a, eph = o.showinchannel !== 1, high = o["high-extremes"] === 1;
  if (!a || !b) stop(":x: Error finding that level! Be sure to pick from the suggested options.");
  const one = a === b, beat = (l) => { const m = new Map(); for (const r of x.M.BASE) if (x.lv(r.lvl) === l) m.set(low(r.user), r.user); return m; };
  const A = beat(a), B = one ? A : beat(b), list = [...A].filter(([k]) => B.has(k) && (!high || ((x.stats.get(k) || {}).main || 0) >= 50));
  const ln = (l) => "**[" + md(l.name) + "](" + levelLink(l) + ")**", sub = (one ? ln(a) : ln(a) + " vs " + ln(b)) + (high ? " (High Extremes)" : ""), head = text("##" + (one ? "" : " Mutual") + " Victors");
  if (!list.length) return v2([box(COLORS.blue, head, text(sub), text("*There are no mutual victors on " + (one ? "this level" : "these levels") + ".*"))], eph);
  const s = c.sa ? await conf(c) : { roles: {}, npl: {} }, atHome = !!c.guild && s.home === c.guild, ids = c.sa ? (await people(c.sa)).byPlayer : new Map();
  let asked = 0;
  const rows = await Promise.all(list.map(async ([k, name]) => {
    const id = ids.get(k) || "", v = { name, id, order: 1, why: "" }; if (!id || !atHome) return v;
    const m = asked++ < 25 ? await memberOf(c, id).catch(() => undefined) : undefined; // Cloudflare caps how much one command may look up
    const np = (s.npl || {})[id], perms = m && (m.roles || []).some((r) => r === s.roles.opinion || r === s.roles.grinder);
    if (m === undefined) return v;
    if (!m) return Object.assign(v, { order: 2, why: "(Not in server)" });
    if (np) return Object.assign(v, { order: 3, why: "(" + (np.b ? "Opinion Banned" : "No Ping List") + ")" + (np.n ? " " + np.n : "") });
    return Object.assign(v, perms ? { order: 5 } : { order: 4, why: "(No opinion perms)" });
  }));
  rows.sort((p, q) => q.order - p.order || p.name.localeCompare(q.name));
  const out = (f) => rows.map((v) => "- " + f(v.name) + (v.id ? "\t<@" + v.id + ">" : "") + (v.why ? "\t" + f(v.why) : "")).join("\n"), str = out(md), slug = (n) => low(n).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "level";
  const file = "mutual_victors_" + slug(a.name) + (one ? "" : "_" + slug(b.name)) + ".txt", n = rows.length, kind = one ? "" : "mutual ";
  const m = v2([box(COLORS.blue, head, text(sub), text("*There " + (n === 1 ? "is 1 " + kind + "victor" : "are " + n + " " + kind + "victors") + " on " + (one ? "this level" : "these levels") + ".*"), line(), str.length <= 3600 && text(str), { type: 13, file: { url: "attachment://" + file } })], eph);
  m.files = [[file, out(String)]];
  return m;
}

// ---- /syncroles and /syncfor ----
const nums = (o) => Object.keys(o || {}).map(Number).filter((n) => n > 0 && o[n]).sort((a, b) => a - b);
export function rolesFor(R, st, stack) { // st = { points, packs, hardest, extremes, creator, verifier }
  const add = [], tier = (o, keys) => { const ids = keys.map((k) => o[k]); add.push(...(stack ? ids : ids.slice(-1))); }; // the last one is the best one
  tier(R.points, nums(R.points).filter((k) => Math.round(st.points) >= k));
  tier(R.packs, nums(R.packs).filter((k) => st.packs >= k));
  tier(R.top, nums(R.top).filter((k) => st.hardest && st.hardest <= k).reverse());
  if (st.extremes >= 10) add.push(R.opinion);
  if (st.creator) add.push(R.creator);
  if (st.verifier) add.push(R.verifier);
  if (st.extremes >= 50) add.push(R.grinder);
  return [...new Set(add.filter(Boolean))];
}
async function cmdSync(c, o, target) {
  const s = await home(c), R = s.roles || {}, stack = o.stack !== 0, x = await X(c);
  const accs = (await people(c.sa)).byDiscord.get(String(target)) || [];
  if (!accs.length) stop(":x: Could not find this user's profile on the leaderboard! Link Discord to your Timmylist account in the settings first: " + SITE + "/settings");
  const acc = accs.find((a) => x.stats.has(a.player)) || accs[0], st = x.stats.get(acc.player);
  const made = x.M.LEVELS.filter((l) => l.rank > 0 && (low(l.publisher) === acc.player || (Array.isArray(l.creators) ? l.creators : []).some((k) => low(typeof k === "string" ? k : k && (k.name || k.user)) === acc.player)));
  const ver = x.M.LEVELS.filter((l) => low(l.verifier) === acc.player).length, name = st ? st.name : (made[0] && low(made[0].publisher) === acc.player && made[0].publisher) || acc.player;
  const p = { points: st ? st.total_points : 0, packs: st ? st.packs.length : 0, hardest: st && st.hardest ? st.hardest.rank : 0, extremes: st ? st.main : 0, creator: made.length > 0, verifier: ver > 0 };
  const want = rolesFor(R, p, stack), all = [...Object.values(R.points || {}), ...Object.values(R.packs || {}), ...Object.values(R.top || {}), R.grinder, R.opinion, R.creator, R.verifier].filter(Boolean);
  const path = "/guilds/" + c.guild + "/members/" + target, m = await api(c, path, "GET", null, "Could not fetch the specified user's member data."), real = await api(c, "/guilds/" + c.guild + "/roles", "GET", null, "Could not read this server's roles.");
  const got = want.filter((id) => real.some((r) => r.id === id)), next = (m.roles || []).filter((id) => !all.includes(id)).concat(got);
  if (next.slice().sort().join() !== (m.roles || []).slice().sort().join()) await api(c, path, "PATCH", { roles: next }, "Error adding roles. The bot needs Manage Roles, and its own role has to be above the ones it gives.", "Sync Roles: Automatically adding profile roles");
  MEM.delete(c.guild + "/" + target);
  const y = (b) => (b ? ":white_check_mark:" : ":x:");
  return v2([box(COLORS.green, text("## :white_check_mark: Roles synced!"), line(), text("## **Stats:**"),
    text("Profile: " + user(name) + " (<@" + target + ">)\nPoints: " + Math.round(p.points) + "\nPacks: " + (p.packs || "None") + "\nExtremes: " + p.extremes + "\nVerifier: " + y(p.verifier) + "\nCreator: " + y(p.creator) + "\nHardest: " + (p.hardest ? "#" + p.hardest : "None")),
    line(), text("## **Added roles:**"), text(got.length ? got.map((r) => "<@&" + r + ">").join("\n") : "No new roles!"))], true);
}

// ---- /nopinglist ----
async function cmdNpl(c, sub, o) {
  const s = await home(c), all = s.npl || {}, id = String(o.user || ""), at = "<@" + id + ">", role = (s.roles || {}).noping;
  const setRole = (on) => (role ? call(c.token, "/guilds/" + c.guild + "/members/" + id + "/roles/" + role, on ? "PUT" : "DELETE", null, "No Ping List") : null);
  if (sub === "view") {
    const show = (b) => clip(Object.keys(all).filter((k) => !!all[k].b === b).map((k) => "- <@" + k + ">" + (all[k].n ? " (" + md(all[k].n) + ")" : "")).join("\n"), 1700) || "*None!*", n = Object.keys(all).length;
    return v2([box(COLORS.red, text("## No Ping List"), text("There " + (n === 1 ? "is 1 player" : "are " + n + " players") + " in the No Ping List."), line(), text("**__Opinion Banned__**"), text(show(true)), text("**__No Ping List__**"), text(show(false)))], true);
  }
  if (sub === "add") {
    const b = o.banned === 1; await save(c, [[["npl", id], { b, n: String(o.notes || ""), t: Date.now(), by: c.me.id }]]);
    const r = b ? null : await setRole(true); // like AREDL: no role when banning
    return note(":white_check_mark: " + at + " has been " + (b ? "opinion banned" : "added to the No Ping List") + "!" + (r && !r.ok ? "\n:warning: I couldn't give them the No Ping List role." : ""), true);
  }
  if (!all[id]) return note(":x: " + at + " is not on the No Ping List.", true);
  if (sub === "remove") { await save(c, [[["npl", id], undefined]]); await setRole(false); return note(":white_check_mark: " + at + " has been removed from the No Ping List!", true); }
  return note(":white_check_mark: " + at + " is " + (all[id].b ? "opinion banned" : "on the No Ping List") + ".", true);
}

// ---- /timeout ----
async function cmdTimeout(c, o) {
  const s = await home(c), id = String(o.user), G = "/guilds/" + c.guild;
  if (!has(c.it.member.permissions, P.TIMEOUT)) stop(":x: You do not have permission to timeout members.");
  const m = await call(c.token, G + "/members/" + id); if (!m.ok) stop(":x: User not found in this server.");
  if (Date.parse(m.j.communication_disabled_until || 0) > Date.now()) stop(":x: This user is already timed out.");
  const g = await api(c, G, "GET", null, "Could not read this server."), pos = new Map(g.roles.map((r) => [r.id, r.position])), top = (ids) => Math.max(0, ...(ids || []).map((r) => pos.get(r) || 0));
  if (g.owner_id === id || (g.owner_id !== c.me.id && top(c.it.member.roles) <= top(m.j.roles))) stop(":x: You cannot timeout a user with an equal or higher role than you.");
  const d = Number(o.days) || 0, h = Number(o.hours) || 0, mi = Number(o.minutes) || 0, ms = ((d * 24 + h) * 60 + mi) * 60000;
  if (!ms) stop(":x: Please specify a duration for the timeout (days, hours, minutes).");
  if (ms > 28 * 86400000) stop(":x: Discord only allows timeouts of up to 28 days.");
  const until = Date.now() + ms, len = "`" + d + "d " + h + "h " + mi + "m`", why = String(o.reason || "No reason provided").replace(/`/g, "'"), nameOf = (u) => String(u.username || "").replace(/`/g, "'");
  const log = md(nameOf(m.j.user)) + " (`" + id + "`) was timed out by " + md(nameOf(c.me)) + " (`" + c.me.id + "`) for " + len + ".\nReason: `" + why + "`";
  const r = await call(c.token, G + "/members/" + id, "PATCH", { communication_disabled_until: new Date(until).toISOString() }, nameOf(c.me) + " (" + c.me.id + "): " + why);
  if (!r.ok) stop(r.status === 403 ? ":x: I do not have permission to time this user out." : ":x: Failed to timeout the user. Please check my permissions and try again.");
  if (s.ch.timeouts) await call(c.token, "/channels/" + s.ch.timeouts + "/messages", "POST", { content: log, allowed_mentions: none });
  const dm = "You have been timed out in **" + md(g.name) + "** for " + len + ".\nReason: `" + why + "`", sent = await sendDm(c.token, id, { content: dm, allowed_mentions: none }).catch(() => "error");
  return note(":white_check_mark: " + md(nameOf(m.j.user)) + " has been timed out for " + len + " (until <t:" + Math.round(until / 1000) + ":f>).\nReason: `" + why + "`" + (sent === "sent" ? "" : "\n\n:warning: I was unable to send this DM to the user:\n" + dm));
}

// ---- /embed and /message: a form, a preview with buttons, then the post ----
const field = (label, component) => ({ type: 18, label, component });
const area = (id, required, max, value) => Object.assign({ type: 4, custom_id: id, style: 2, required, max_length: max }, value ? { value: String(value).slice(0, max) } : {});
const modal = (id, title, ...components) => ({ modal: { custom_id: id, title, components } });
const pings = (on, ph) => ({ type: 3, custom_id: "pings", min_values: 1, max_values: 1, required: true, placeholder: ph, options: [{ label: "Yes", value: "yes", default: on }, { label: "No", value: "no", default: !on }] });
function hexColor(v) { if (!v) return null; const h = String(v).trim().replace(/^#/, ""); if (!/^[0-9a-f]{6}$/i.test(h)) stop(":x: Invalid color"); return parseInt(h, 16); }
async function cmdPost(c, what, sub, o) { // what: "embed" | "message"
  const s = await home(c), E = what === "embed", key = E ? "emb" : "msg", all = s[key] || {}, name = String(o.name || "").trim(), cur = all[name], id = c.it.id;
  if (!name) stop(":x: Type a name.");
  if (sub === "create") {
    if (cur) stop(":x: " + (E ? "An embed" : "A message") + " with that name already exists in this server");
    const v = { k: key, m: "new", name, ch: String(o.channel) };
    if (E) { const img = o.image && c.res("attachments", o.image); if (img && !/^image\//.test(String(img.content_type || ""))) stop(":x: Failed to set the image: that file isn't a picture"); Object.assign(v, { title: o.title || "", color: hexColor(o.color), image: img ? img.url : "" }); }
    await hold(c, id, v);
    return E ? modal("form:" + id, "Enter Embed Text", field("Embed Text (can be empty)", area("text", false, 4000)))
      : modal("form:" + id, "Enter Message Content", field("Message Content", area("text", true, 2000)), field("Allow Mentions", pings(true, "Should this message be allowed to ping users?")));
  }
  if (!cur) stop(":x: No " + what + " found with the name \"" + md(clip(name, 100)) + "\"");
  const path = "/channels/" + cur.ch + "/messages/" + cur.id;
  if (sub === "delete") {
    const r = await call(c.token, path, "DELETE"); await save(c, [[[key, name], undefined]]);
    return note(r.ok || r.status === 404 ? ":white_check_mark: " + (E ? "Embed" : "Message") + " \"" + md(name) + "\" deleted successfully" : ":x: Removed the " + what + " from the bot, but failed to delete the message.");
  }
  const old = await api(c, path, "GET", null, "Could not find the original " + what + " to edit.");
  const v = { k: key, m: "edit", name, ch: cur.ch, mid: cur.id };
  if (E) { const img = o.image && c.res("attachments", o.image); Object.assign(v, { title: o.title || "", color: hexColor(o.color), image: img ? img.url : "" }); }
  await hold(c, id, v);
  return E ? modal("form:" + id, "Edit Embed Content", field("New Embed Description (can be empty)", area("text", false, 4000, ((old.embeds || [])[0] || {}).description)))
    : modal("form:" + id, "Edit Message Content", field("New Message Content", area("text", true, 2000, old.content)), field("Allow Mentions", pings(cur.pings !== false, "Should this message be allowed to ping users?")));
}
async function embedOf(c, v) {
  let e = {};
  if (v.m === "edit") { const old = ((await api(c, "/channels/" + v.ch + "/messages/" + v.mid, "GET", null, "Could not find the original embed to edit.")).embeds || [])[0]; if (!old) stop(":x: The target message does not contain an embed."); for (const k of ["title", "description", "color"]) if (old[k] != null) e[k] = old[k]; if (old.image) e.image = { url: old.image.url }; }
  if (v.title) e.title = v.title; if (v.text) e.description = v.text; if (v.color != null) e.color = v.color; if (v.image) e.image = { url: v.image };
  if (!e.title && !e.description && !e.image) stop(":x: This embed is empty: you must provide at least a title, a description, or an image");
  return e;
}
async function onForm(c, id, val) {
  await home(c); const v = Object.assign({}, await held(c, id), { text: String(val.text || ""), pings: val.pings !== "no" }), E = v.k === "emb", edit = v.m === "edit";
  const emb = E ? await embedOf(c, v) : null; await hold(c, id, v);
  const row = rowOf(btn(edit ? "Confirm Edit" : E ? "Send Embed" : "Send Message", 3, "ok:" + id), btn(edit ? "Cancel Edit" : "Cancel", 4, "no:" + id), ...(edit && !E ? [linkBtn("View Target Message", "https://discord.com/channels/" + c.guild + "/" + v.ch + "/" + v.mid)] : []));
  return E ? { content: edit ? "Embed preview (edited):" : "Embed preview:", embeds: [emb], components: [row], allowed_mentions: none } : { content: v.text, components: [row], allowed_mentions: none };
}
async function onButton(c, act, id) {
  const s = act === "no" ? null : await conf(c), v = await held(c, id), done = [[["p", id], undefined]];
  if (act === "no") { await save(c, done); return { content: ":x: " + (v.m === "edit" ? "Edit action cancelled" : "Action cancelled"), embeds: [], components: [] }; }
  if (v.k === "setup") { await save(c, done); return doSetup(c); }
  await home(c); const E = v.k === "emb", edit = v.m === "edit", W = E ? "Embed" : "Message";
  const body = E ? { embeds: [await embedOf(c, v)] } : Object.assign({ content: v.text }, v.pings ? {} : { allowed_mentions: none });
  if (edit) await api(c, "/channels/" + v.ch + "/messages/" + v.mid, "PATCH", body, "Failed to edit the " + low(W) + ".");
  else if ((s[v.k] || {})[v.name]) stop(":x: That name was just used. Run the command again with another one.");
  const sent = edit ? { id: v.mid } : await api(c, "/channels/" + v.ch + "/messages", "POST", body, "Failed to send the " + low(W) + ".");
  await save(c, done.concat([[[v.k, v.name], { ch: v.ch, id: sent.id, pings: v.pings !== false }]]));
  return { content: ":white_check_mark: " + W + (edit ? " edited" : " sent") + " successfully", embeds: [], components: [] };
}

// ---- /settings ----
const CH_NAMES = { records: "Records", archive: "Records archive", timeouts: "Timeout logs" }, ONE = { grinder: "Extreme Grinder", opinion: "Opinion perms", creator: "Creator", verifier: "Verifier", noping: "No Ping List" };
const TIER = { points: (n) => n + "+ Points", packs: (n) => n + (n === 1 ? "+ Pack" : "+ Packs"), top: (n) => "Top " + n + " Victor" }, TIERS = { points: [100, 500, 1000, 2500, 5000, 10000], packs: [1, 3, 5, 10], top: [1, 10, 25, 50, 100] };
async function admin(c) { // a Timmylist admin with Manage Server, in the bot's own server (the first one they set up becomes it)
  if (!c.guild) stop(":x: Use this command in the Timmylist server.");
  if (!has(c.it.member.permissions, P.MANAGE_GUILD)) stop(":x: You need the Manage Server permission for that.");
  const rank = await siteRank(c.sa, c.me.id); if (!rank) stop(":x: Only Timmylist admins can change the bot's settings.");
  return { rank, s: await conf(c) };
}
function settingsView(s) {
  const R = s.roles || {}, role = (id) => (id ? "<@&" + id + ">" : "*Not set*"), t = (k) => nums(R[k]).map((n) => TIER[k](n) + ": " + role(R[k][n])).join("\n") || "*Not set*";
  return v2([box(COLORS.blue, text("## Settings"), line(), text("## **Channels:**"), text(Object.keys(CH_NAMES).map((k) => CH_NAMES[k] + ": " + (s.ch[k] ? "<#" + s.ch[k] + ">" : "*Not set*")).join("\n")),
    line(), text("## **Roles:**"), text("**Points**\n" + t("points") + "\n**Packs**\n" + t("packs") + "\n**Top level**\n" + t("top") + "\n**Other**\n" + Object.keys(ONE).map((k) => ONE[k] + ": " + role(R[k])).join("\n")))], true);
}
async function cmdSettings(c, sub, o) {
  const { rank, s } = await admin(c), away = s.home && s.home !== c.guild;
  if (sub === "setup") {
    if (away && rank !== "owner") stop(":x: The bot is already set up in another server. Only the Timmylist owner can move it.");
    await hold(c, c.it.id, { k: "setup" });
    return Object.assign(note((away ? ":warning: The bot is set up in another server. This moves it here and forgets that server's channels, roles, embeds and messages.\n\n" : "") + "This creates anything that isn't set yet in this server:\n- A **#records** channel for accepted and denied records, and a private **#records-archive** and **#timeout-logs**\n- The roles players get from `/syncroles`: points, packs, top level, Extreme Grinder, Opinion perms, Creator and Verifier, plus No Ping List\n\nThe roles have no permissions. You can rename and recolor everything afterwards.", true), { components: [rowOf(btn("Create", 3, "ok:" + c.it.id), btn("Cancel", 4, "no:" + c.it.id))] });
  }
  if (away) stop(":x: The bot is set up in another server. Run `/settings setup` here to move it.");
  if (sub === "view") return settingsView(s);
  const first = s.home ? [] : [[["home"], c.guild]];
  if (sub === "channel") {
    const id = o.channel ? String(o.channel) : undefined; await save(c, first.concat([[["ch", o.type], id]]));
    return note(":white_check_mark: " + CH_NAMES[o.type] + (id ? " will be posted in <#" + id + ">." : " turned off.") + (id && o.type === "archive" ? "\n:warning: These posts include private reviewer notes, so only staff should see that channel." : ""), true);
  }
  const r = o.role && c.res("roles", o.role), id = o.role ? String(o.role) : undefined, tier = !!TIER[o.type], n = Number(o.number) || 0;
  if (tier && !n) stop(":x: Type a number too, for example the points needed.");
  if (id && (id === c.guild || !r || r.managed)) stop(":x: That role can't be given to members.");
  if (id && has(r.permissions, DANGER)) stop(":x: That role has moderator permissions, so players shouldn't get it from a command. Pick one without them.");
  await save(c, first.concat([[tier ? ["roles", o.type, String(n)] : ["roles", o.type], id]]));
  return note(":white_check_mark: " + (tier ? TIER[o.type](n) : ONE[o.type]) + (id ? " is now <@&" + id + ">." : " turned off."), true);
}
async function doSetup(c) {
  const { rank, s } = await admin(c), G = "/guilds/" + c.guild, away = s.home && s.home !== c.guild;
  if (away && rank !== "owner") stop(":x: Only the Timmylist owner can move the bot.");
  if (away) { await save(c, [[["ch"], undefined], [["roles"], undefined], [["emb"], undefined], [["msg"], undefined], [["home"], c.guild]]); s.ch = {}; s.roles = {}; } else if (!s.home) await save(c, [[["home"], c.guild]]);
  const [roles, chans] = [await api(c, G + "/roles", "GET", null, "Could not read this server's roles."), await api(c, G + "/channels", "GET", null, "Could not read this server's channels.")];
  const okRole = new Set(roles.map((r) => r.id)), okCh = new Set(chans.map((x) => x.id)), R = s.roles, made = [], me = c.it.application_id;
  const ents = []; // saved in one go: Cloudflare caps how many requests one button press may make
  try {
  const role = async (parts, cur, name) => { if (cur && okRole.has(cur)) return; const r = await api(c, G + "/roles", "POST", { name, permissions: "0", color: COLORS.blue, mentionable: false }, "Couldn't create the roles.", "Bot setup"); ents.push([["roles", ...parts], r.id]); made.push("<@&" + r.id + ">"); };
  // best first: Discord puts each new role under the older ones
  for (const k of ["grinder", "opinion", "verifier", "creator"]) await role([k], R[k], ONE[k]);
  for (const k of ["top", "points", "packs"]) if (!nums(R[k]).some((n) => okRole.has(R[k][n]))) for (const n of k === "top" ? TIERS[k] : TIERS[k].slice().reverse()) await role([k, String(n)], "", TIER[k](n));
  await role(["noping"], R.noping, ONE.noping);
  const VIEW = 1024, SEND = 2048, botCan = { id: me, type: 1, allow: String(VIEW + SEND + 16384), deny: "0" };
  for (const [k, name, topic, priv] of [["records", "records", "Accepted and denied records", 0], ["archive", "records-archive", "Every reviewed record, for staff", 1], ["timeouts", "timeout-logs", "Who timed out who", 1]]) {
    if (s.ch[k] && okCh.has(s.ch[k])) continue;
    const ch = await api(c, G + "/channels", "POST", { name, type: 0, topic, permission_overwrites: [{ id: c.guild, type: 0, allow: "0", deny: String(priv ? VIEW : SEND) }, botCan] }, "Couldn't create the channels.", "Bot setup");
    ents.push([["ch", k], ch.id]); made.push("<#" + ch.id + ">");
  }
  } finally { if (ents.length) await save(c, ents); }
  return { content: ":white_check_mark: " + (made.length ? "Setup done! Created:\n" + made.join(" ") : "Everything was already set up.") + "\n\nThe two private channels are only visible to admins until you add your staff role to them. `/settings view` shows it all.", components: [], allowed_mentions: none };
}

// ---- suggestions while typing ----
const COUNTRIES = "ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um us uy uz va vc ve vg vi vn vu wf ws ye yt za zm zw".split(" ");
async function suggest(c, name, foc) {
  const q = low(foc.value).trim(), pick = (a) => a.slice(0, 25).map(([n, v]) => ({ name: clip(n, 100), value: clip(v, 100) }));
  if (foc.name === "country") { const M = { pg: {} }; return pick(COUNTRIES.map((k) => [countryName(M, k), k]).filter(([n]) => low(n).includes(q)).sort((a, b) => a[0].localeCompare(b[0]))); }
  if (name === "embed" || name === "message") { const s = await conf(c); return s.home !== c.guild ? [] : pick(Object.keys(s[name === "embed" ? "emb" : "msg"] || {}).filter((n) => low(n).includes(q)).map((n) => [n, n])); }
  const all = (await X(c)).M.LEVELS.filter((l) => low(l.name).includes(q) || String(l.rank) === q || String(l.id) === q);
  return pick(all.sort((a, b) => (low(b.name) === q) - (low(a.name) === q) || (a.rank > 0 ? a.rank : 1e9) - (b.rank > 0 ? b.rank : 1e9)).map((l) => [posOf(l) + " - " + l.name, String(l.id)]));
}

// ---- answering Discord ----
function run(c, name, sub, o) {
  if (name === "tml") return sub === "leaderboard" ? cmdBoard(c, o) : cmdLevel(c, o);
  if (name === "list") return cmdMutual(c, o);
  if (name === "ping") return note("Pong! Latency: " + Math.max(0, Date.now() - Number((BigInt(c.it.id) >> 22n) + 1420070400000n)) + "ms");
  if (!c.sa || !c.token) stop(":x: The bot isn't fully set up on the site yet.");
  if (name === "syncroles") return cmdSync(c, o, c.me.id);
  if (name === "syncfor") return cmdSync(c, o, String(o.user));
  if (name === "nopinglist") return cmdNpl(c, sub, o);
  if (name === "timeout") return cmdTimeout(c, o);
  if (name === "embed" || name === "message") return cmdPost(c, name, sub, o);
  if (name === "settings") return cmdSettings(c, sub, o);
  return note(":x: I don't know that command yet.", true);
}
const pack = (payload, files) => { const f = new FormData(); f.append("payload_json", JSON.stringify(payload)); files.forEach(([n, t], i) => f.append("files[" + i + "]", new Blob([t], { type: "text/plain" }), n)); return f; };
function split(m) { const files = m.files, data = Object.assign({}, m); delete data.files; if (files) data.attachments = files.map(([filename], id) => ({ id, filename })); return { data, files }; }
function reply(type, m) { const { data, files } = split(m); return files ? new Response(pack({ type, data }, files)) : json({ type, data }); }
async function patchOriginal(it, m) {
  const { data, files } = split(m); data.flags = (data.flags || 0) & V2; if (!data.flags) delete data.flags;
  const r = await fetch("https://discord.com/api/v10/webhooks/" + it.application_id + "/" + encodeURIComponent(it.token) + "/messages/@original", { method: "PATCH", headers: files ? {} : { "content-type": "application/json" }, body: files ? pack(data, files) : JSON.stringify(data) });
  if (!r.ok) console.log("bot reply failed", r.status, (await r.text()).slice(0, 300));
}
async function followUp(it, m) { await fetch("https://discord.com/api/v10/webhooks/" + it.application_id + "/" + encodeURIComponent(it.token), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(m) }); }
const guard = async (f) => { try { return await f(); } catch (e) { if (e instanceof Say) return Object.assign(note(clip(e.message, 1900), true), { failed: true }); console.log("bot error", String((e && e.stack) || e).slice(0, 500)); return Object.assign(note(":x: Something went wrong. Try again in a moment.", true), { failed: true }); } };

async function handleInteraction(it, context, origin) {
  const { env } = context, d = it.data || {};
  if (it.type === 1) return json({ type: 1 });
  let sa = null; try { sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT); } catch (e) {}
  const c = { env, origin, it, sa, token: env.DISCORD_BOT_TOKEN, guild: it.guild_id || "", me: (it.member && it.member.user) || it.user || {}, res: (k, id) => (((d.resolved || {})[k]) || {})[id] };
  const inner = (d.options || [])[0], isSub = !!inner && inner.type === 1, opts = (isSub ? inner.options : d.options) || [], sub = isSub ? inner.name : "";
  if (it.type === 4) { try { return json({ type: 8, data: { choices: await suggest(c, d.name, opts.find((x) => x.focused) || {}) } }); } catch (e) { return json({ type: 8, data: { choices: [] } }); } }

  if (it.type === 2) {
    const o = {}; for (const x of opts) o[x.name] = x.value;
    const work = guard(async () => run(c, d.name, sub, o));
    if ((d.name === "embed" || d.name === "message") && sub !== "delete") { const m = await work; return m.modal ? json({ type: 9, data: m.modal }) : reply(4, m); } // a form has to be the first answer
    const quick = await Promise.race([work, sleep(1500).then(() => null)]);
    if (quick) { delete quick.failed; return reply(4, quick); }
    // slower than Discord's 3 seconds: say "thinking" now and fill the answer in when it's ready
    const eph = ["syncroles", "syncfor", "nopinglist", "settings"].includes(d.name) || (d.name === "list" && o.showinchannel !== 1);
    context.waitUntil(work.then((m) => { delete m.failed; return patchOriginal(it, m); }).catch(() => {}));
    return json({ type: 5, data: { flags: eph ? EPH : 0 } });
  }
  const [act, id] = String(d.custom_id || "").split(":");
  if (it.type === 5 && act === "form") {
    const val = {}; for (const r of d.components || []) for (const x of [r.component].concat(r.components || [])) if (x && x.custom_id) val[x.custom_id] = x.values ? x.values[0] : x.value;
    const m = await guard(() => onForm(c, id, val)); delete m.failed; return reply(4, m);
  }
  if (it.type === 3 && (act === "ok" || act === "no")) {
    const work = guard(() => onButton(c, act, id)), quick = await Promise.race([work, sleep(1500).then(() => null)]);
    const fin = (m) => { const f = m.failed; delete m.failed; return f; };
    if (quick) return reply(fin(quick) ? 4 : 7, quick); // an error is its own message, so the preview stays
    context.waitUntil(work.then((m) => (fin(m) ? followUp(it, m) : patchOriginal(it, m))).catch(() => {}));
    return json({ type: 6 });
  }
  return json({ type: 4, data: note(":x: That isn't something I can do.", true) });
}

export async function onRequest(context) {
  const { request, env } = context, url = new URL(request.url);
  if (request.method === "GET" || request.method === "HEAD") return json({ name: "TML Manager", endpoint: SITE + "/api/discord", commands: COMMAND_DEFS.map((k) => "/" + k.name) });
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405, { allow: "GET, POST" });
  const body = await request.text();
  if (!(await verifySignature(request, body, env.DISCORD_PUBLIC_KEY || PUBLIC_KEY))) return new Response("invalid request signature", { status: 401 });
  let it; try { it = JSON.parse(body); } catch (e) { return new Response("bad request", { status: 400 }); }
  return handleInteraction(it, context, url.origin);
}
