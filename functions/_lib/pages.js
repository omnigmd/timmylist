// Link previews ("embeds"). Every page carries the title, description and picture AREDL's pages carry, so a link pasted in Discord,
// Twitter or a search engine shows what it is about. People get the app as it is; crawlers get the same app with the page's own tags
// in its head (the site is drawn in the browser, so the plain file only knows the home page).
import { SITE, esc, lower, ytId, BOT, countryName, loadModel, loadPts, ptsOf, fingerprint } from "./data.js";
import { onRequest as api } from "../api/v2/[[path]].js";

const THEME = "#3478F6", NAME = "The Timmylist", LOGO = SITE + "/icon-512.png";
export const HOME = { title: "The Timmylist | Hardest Timmy Levels in Geometry Dash, Ranked", desc: "The Timmylist (TML) is a community based on ranking every Timmy level in Geometry Dash as accurately as we can.", image: LOGO };
// the pages whose title never changes (AREDL's titles and descriptions)
const FIXED = {
  "/list": { title: "Timmy List" }, "/leaderboard": { title: "Leaderboard" }, "/packs": { title: "Packs" }, "/submissions": { title: "Record Submissions" },
  "/guidelines": { title: "Guidelines", desc: "Detailed guidelines for submitting completions to the Timmylist." },
  "/terms": { title: "Terms of Service", desc: "Terms of Service for using the Timmylist." }, "/privacy": { title: "Privacy Policy", desc: "Privacy policy for the Timmylist." },
  "/login": { title: "Login", desc: "Login to the Timmylist through Discord, Google or a username" }, "/logout": { title: "Logout", desc: "Logout from your Timmylist account" },
  "/clan": { title: "Clan Settings", desc: "Join, create, and manage your Timmylist clan" }, "/settings": { title: "Settings", desc: "Manage your Timmylist account and website settings" },
  "/games/alphabet": { title: "Timmy Level Alphabet" }, "/games/bounty-board": { title: "Bounty Board" }, "/games/level-rank": { title: "Timmylist Level Rank" }, "/games/roulette": { title: "Timmy Roulette" },
  "/games/timmydle": { title: "Timmydle", desc: "Guess the Timmy level. Each guess gives information about its placement, victors, enjoyment and tags compared to the hidden levels info." },
  "/games/higher-lower": { title: "Higher or Lower", desc: "Compare two Timmylist placements and keep the streak alive in Higher or Lower." },
  "/games/wheel-spinner": { title: "Wheel Spinner", desc: "Select levels, spin the wheel, and let fate decide." },
};
const text = (s) => { let t = String(s || ""); try { t = decodeURIComponent(t); } catch (e) { /* keep as is */ } return t.slice(0, 80); };

async function read(env, origin, path, waitUntil) {
  const r = await api({ request: new Request(origin + "/api/v2/" + path), env, params: {}, waitUntil: waitUntil || (() => {}) });
  return r.ok ? r.json() : null;
}

/** What one address is about: { title, desc, image, alt, large, video, path } */
export async function metaOf({ env, origin, path, waitUntil }) {
  path = (path.replace(/\/+$/, "") || "/").replace(/^\/level\//, "/list/").replace(/^\/player\//, "/profile/user/"); // the old addresses
  if (path === "/") return { ...HOME, path };
  if (FIXED[path] && path !== "/packs") return { ...FIXED[path], path };
  let m = /^\/list\/([^/]+)$/.exec(path);
  if (m) {
    const id = text(m[1]).replace(/[^0-9-]/g, "").slice(0, 12), M = await loadModel(env, origin), tbl = await loadPts(env, origin);
    const l = M.LEVELS.find((x) => String(x.id) === id) || M.SOON.find((x) => String(x.id) === id);
    if (!l) return { title: "Unknown Level", desc: "No description was provided for this level yet.", path };
    const rank = l.rank, pts = Math.round(ptsOf(tbl, rank)) / 10, title = (rank > 0 ? "#" + rank + " - " : "") + l.name;
    const desc = String(l.desc || "").trim() || l.name + (rank > 0 ? " is #" + rank + " on The Timmylist, the ranked list of the hardest Timmy levels in Geometry Dash" + (pts ? ", worth " + pts + " points" : "") + "." : l.legacy ? " is on the legacy list of The Timmylist." : " is waiting to be placed on The Timmylist.") +
      (l.verifier ? " Verified by " + l.verifier + "." : "") + (Number(id) > 0 ? " Level ID: " + id + "." : "");
    const rec = M.BASE.find((r) => r.lvl === l.id && lower(r.user) === lower(l.verifier) && ytId(r.video)) || M.BASE.find((r) => r.lvl === l.id && ytId(r.video));
    const image = l.img && l.img[0] === "/" ? SITE + l.img : /^https:\/\//.test(l.img || "") ? l.img : rec ? "https://i.ytimg.com/vi/" + ytId(rec.video) + "/hqdefault.jpg" : LOGO;
    return { title, desc, image, alt: "Thumbnail for " + title, video: rec ? rec.video : "", path: "/list/" + id };
  }
  m = /^\/profile\/user\/([^/]+)$/.exec(path);
  if (m) {
    const raw = text(m[1]).replace(/\.png$/i, "").slice(0, 40), u = await read(env, origin, "users/" + encodeURIComponent(raw), waitUntil), none = "This user hasn't provided a description yet.";
    if (!u) return { title: "Unknown User's Profile", desc: none, alt: "Unknown User", path };
    const fp = fingerprint(JSON.stringify(["card3", u.name, u.clan, u.country, u.rank, u.extremes, (u.packs || []).length, (u.created || []).length, (u.records || []).map((r) => r.level && [r.level.id, r.level.position, r.level.name])]));
    return { title: u.name + "'s Profile", desc: none, image: SITE + "/og/profile/" + encodeURIComponent(u.name) + ".webp?v=" + fp, alt: u.name, large: true, path: "/profile/user/" + encodeURIComponent(u.name) };
  }
  m = /^\/packs(?:\/([^/]+))?$/.exec(path);
  if (m) {
    const all = (await read(env, origin, "packs", waitUntil)) || [], want = m[1] ? text(m[1]) : "", tiers = ["iron", "silver", "cobalt", "sapphire", "pearl", "diamond"];
    const by = all.filter((x) => !x.platformer).sort((a, b) => a.name.localeCompare(b.name));
    const p = want ? all.find((x) => x.name === want || x.name === m[1]) : tiers.map((t) => by.find((x) => x.tier === t)).find(Boolean) || by[0]; // /packs opens the first pack
    if (!p) return { title: want ? "Unknown Pack" : "Packs", path };
    const fp = fingerprint(JSON.stringify(["pack1", p.name, p.tier, p.levels]));
    return { title: p.name, desc: p.description || "", image: SITE + "/og/packs/" + encodeURIComponent(p.name) + ".webp?v=" + fp, alt: "Thumbnail for " + p.name, large: true, path: "/packs/" + encodeURIComponent(p.name) };
  }
  m = /^\/profile\/clan\/([^/]+)$/.exec(path);
  if (m) {
    const c = await read(env, origin, "clans/" + encodeURIComponent(text(m[1])), waitUntil);
    return { title: "[" + ((c && c.tag) || "") + "] " + ((c && c.name) || "Unknown Clan") + " Clan's Profile", desc: (c && c.description) || "This clan hasn't provided a description yet.", path };
  }
  m = /^\/profile\/country\/([a-z]{2})$/i.exec(path);
  if (m) { const cc = m[1].toLowerCase(), M = await loadModel(env, origin), name = countryName(M, cc); return { title: name + "'s Profile", image: SITE + "/assets/flags/" + cc + ".svg", alt: name, path: "/profile/country/" + cc }; }
  if (/^\/games\/bounty-board\//.test(path)) return { ...FIXED["/games/bounty-board"], path };
  return null;
}

/** the app's page with these tags in its head instead of the home page's */
export function withTags(html, m) {
  const t = (k, v) => (v ? '<meta property="' + k + '" content="' + esc(v) + '">' : ""), url = SITE + (m.path === "/" ? "/" : m.path);
  const tags = "<title>" + esc(m.title) + "</title>" + (m.desc ? '<meta name="description" content="' + esc(m.desc) + '">' : "") + '<link rel="canonical" href="' + esc(url) + '">' +
    t("og:title", m.title) + t("twitter:title", m.title) + t("og:type", "website") + t("og:site_name", NAME) + t("og:image", m.image) + t("twitter:image", m.image) + t("og:image:alt", m.alt || NAME) +
    // as on AREDL: a level with a verification video is a "player" card with that video, profiles and packs show their big picture
    (m.image ? t("og:image:width", "1200") + t("og:image:height", "630") : "") + (m.large ? t("og:image:type", "image/webp") : "") + t("twitter:card", m.video ? "player" : m.large ? "summary_large_image" : "summary").replace("property", "name") +
    (m.video ? t("twitter:player:width", "1200") + t("twitter:player:height", "630") + t("twitter:player", m.video) : "") +
    t("og:description", m.desc) + t("twitter:description", m.desc) + t("og:video", m.video) + t("og:url", url) + t("twitter:url", url) + '<meta name="theme-color" content="' + THEME + '">';
  return html.replace(/<title>[\s\S]*?<\/title>/, "").replace(/<meta (?:name|property)="(?:description|theme-color|og:[^"]*|twitter:[^"]*)"[^>]*>/g, "").replace(/<link rel="canonical"[^>]*>/g, "").replace("<head>", "<head>" + tags);
}

const app = async (env, origin) => { const r = await env.ASSETS.fetch(new Request(origin + "/", { headers: { accept: "text/html" } })); return r.ok ? r.text() : ""; };
/** For crawlers (and ?embed=1, to look at it yourself): the page with its preview. Anyone else: null, the normal page. */
export async function preview({ request, env, waitUntil }) {
  const url = new URL(request.url);
  if (!url.searchParams.has("embed") && !BOT.test(request.headers.get("user-agent") || "")) return null;
  const m = await metaOf({ env, origin: url.origin, path: url.pathname, waitUntil: waitUntil }).catch(() => null);
  if (!m) return null;
  const html = await app(env, url.origin);
  return html ? new Response(withTags(html, m), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", vary: "user-agent" } }) : null;
}
/** /list/<id> and /profile/user/<name> are pages of the app: hand back the app itself */
export async function page(ctx) {
  const seen = await preview(ctx).catch(() => null);
  if (seen) return seen;
  return new Response(await app(ctx.env, new URL(ctx.request.url).origin), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
}
export const profilePage = page, levelPage = page;
