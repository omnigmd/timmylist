// The two link-preview pages ("embeds"): a player's profile and a level.
// Crawlers (Discord, Twitter, Google ...) get a small page with Open Graph tags; people get sent on to the app.
import { SITE, esc, lower, ytId, BOT, loadModel, loadPts, ptsOf, fingerprint } from "./data.js";
import { onRequest as api } from "../api/v2/[[path]].js";

const THEME = "#3478F6";
const NOTE = "This user hasn't provided a description yet.";

function shell({ title, desc, image, card, canon, go, heading, alt }) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<title>" + esc(title) + "</title>" +
    '<meta name="description" content="' + esc(desc) + '"><link rel="canonical" href="' + esc(canon) + '">' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="The Timmylist"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '"><meta property="og:url" content="' + esc(canon) + '"><meta property="og:image" content="' + esc(image) + '">' +
    (card === "summary_large_image" ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:type" content="' + (/\.webp(\?|$)/.test(image) ? "image/webp" : "image/png") + '">' + (alt ? '<meta property="og:image:alt" content="' + esc(alt) + '">' : "") : "") +
    '<meta name="twitter:card" content="' + card + '"><meta name="twitter:title" content="' + esc(title) + '"><meta name="twitter:description" content="' + esc(desc) + '"><meta name="twitter:image" content="' + esc(image) + '">' +
    '<meta name="theme-color" content="' + THEME + '"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c4492;color:#fff;font:600 17px/1.4 system-ui,sans-serif;text-align:center}a{color:#9fd0ff}</style></head><body>' +
    "<p>" + esc(heading) + '<br><a href="' + esc(go) + '">Open it on The Timmylist</a></p>' +
    "<script>location.replace(" + JSON.stringify(go).replace(/</g, "\\u003c") + ")</script></body></html>";
}
const html = (body, ttl) => new Response(body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=" + (ttl || 300), vary: "user-agent" } });
// People opening /list/<id> or /profile/user/<name>: on the v3 (React) site these are real pages of the app,
// so hand back the app itself; on the classic site, send them on to the #/ address as before.
async function person(env, origin, go) {
  try {
    const r = await env.ASSETS.fetch(new Request(origin + "/", { headers: { accept: "text/html" } }));
    if (r.ok) { const t = await r.text(); if (t.indexOf("/_app/") >= 0) return new Response(t, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } }); }
  } catch (e) { /* fall back to the classic address */ }
  return hop(go);
}
const hop = (go) => new Response(null, { status: 302, headers: { location: go, "cache-control": "no-store", vary: "user-agent" } });

export async function profilePage({ request, env, params, waitUntil }) {
  const url = new URL(request.url), origin = url.origin;
  let raw = String(params.name || ""); try { raw = decodeURIComponent(raw); } catch (e) { /* keep as is */ }
  raw = raw.replace(/\.png$/i, "").slice(0, 40);
  const go = "/profile/user/" + encodeURIComponent(raw);
  if (!url.searchParams.has("embed") && !BOT.test(request.headers.get("user-agent") || "")) return person(env, origin, go); // ?embed=1 shows the preview page itself (for checking)
  // Same tags AREDL's profile pages carry: "<name>'s Profile", the description, and a 1200x630 summary_large_image card
  let title = "Unknown User's Profile", image = SITE + "/icon-512.png", card = "summary", canon = SITE + "/profile/user/" + encodeURIComponent(raw), alt = "Unknown User";
  try {
    const res = await api({ request: new Request(origin + "/api/v2/users/" + encodeURIComponent(raw)), env, params: {}, waitUntil: waitUntil || (() => {}) });
    if (res.ok) {
      const u = await res.json();
      title = u.name + "'s Profile"; alt = u.name;
      canon = SITE + "/profile/user/" + encodeURIComponent(u.name);
      const fp = fingerprint(JSON.stringify(["card3", u.name, u.clan, u.country, u.rank, u.extremes, (u.packs || []).length, (u.created || []).length, (u.records || []).map((r) => r.level && [r.level.id, r.level.position, r.level.name])]));
      image = SITE + "/og/profile/" + encodeURIComponent(u.name) + ".webp?v=" + fp;
      card = "summary_large_image";
    }
  } catch (e) { /* plain preview */ }
  return html(shell({ title, desc: NOTE, image, card, canon, go, heading: title, alt }));
}

export async function levelPage({ request, env, params }) {
  const url = new URL(request.url), origin = url.origin;
  const id = String(params.id || "").replace(/[^0-9-]/g, "").slice(0, 12);
  const go = "/list/" + id;
  if (!url.searchParams.has("embed") && !BOT.test(request.headers.get("user-agent") || "")) return person(env, origin, go); // ?embed=1 shows the preview page itself (for checking)
  let title = "The Timmylist | Hardest Timmy Levels in Geometry Dash, Ranked", desc = "The Timmylist is a ranked list of the hardest Timmy levels in Geometry Dash, with records, verifiers and a points leaderboard.", image = SITE + "/icon-512.png", card = "summary", heading = "Opening the list";
  try {
    const M = await loadModel(env, origin), tbl = await loadPts(env, origin);
    const l = M.LEVELS.find((x) => String(x.id) === id) || M.SOON.find((x) => String(x.id) === id);
    if (l) {
      const rank = l.rank, pts = ptsOf(tbl, rank);
      title = (rank > 0 ? "#" + rank + " - " : l.legacy ? "Legacy - " : "Pending - ") + l.name;
      heading = title;
      desc = String(l.desc || "").trim() ||
        l.name + (rank > 0 ? " is #" + rank + " on The Timmylist, the ranked list of the hardest Timmy levels in Geometry Dash" + (pts ? ", worth " + pts + " points" : "") + "." : l.legacy ? " is on the legacy list of The Timmylist." : " is waiting to be placed on The Timmylist.") +
        (l.verifier ? " Verified by " + l.verifier + "." : "") + (Number(id) > 0 ? " Level ID: " + id + "." : "");
      if (l.img && l.img[0] === "/") image = SITE + l.img;
      else if (/^https:\/\//.test(l.img || "")) image = l.img;
      else {
        const rec = M.BASE.find((r) => r.lvl === l.id && lower(r.user) === lower(l.verifier) && ytId(r.video)) || M.BASE.find((r) => r.lvl === l.id && ytId(r.video));
        if (rec) image = "https://i.ytimg.com/vi/" + ytId(rec.video) + "/hqdefault.jpg";
      }
    }
  } catch (e) { /* generic preview */ }
  return html(shell({ title, desc, image, card, canon: SITE + "/list/" + id, go, heading }));
}
