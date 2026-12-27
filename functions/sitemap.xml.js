// /sitemap.xml: the pages of the site, every level (/list/<id>), pack, player (/profile/user/<name>), clan and country.
import { SITE, loadModel } from "./_lib/data.js";
const PAGES = ["/", "/leaderboard", "/packs", "/submissions", "/guidelines", "/terms", "/privacy", "/games/bounty-board", "/games/roulette", "/games/alphabet", "/games/timmydle", "/games/higher-lower", "/games/level-rank", "/games/wheel-spinner"];
export async function onRequest({ request, env }) {
  const origin = new URL(request.url).origin, urls = PAGES.slice(), xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  try {
    const M = await loadModel(env, origin), users = new Map();
    for (const r of M.BASE) { const n = String(r.user || "").trim(); if (n && !M.bans[n.toLowerCase()]) users.set(n.toLowerCase(), n); }
    for (const l of M.LEVELS) urls.push("/list/" + encodeURIComponent(l.id));
    for (const p of M.packs) urls.push("/packs/" + encodeURIComponent(p.name));
    for (const u of users.values()) urls.push("/profile/user/" + encodeURIComponent(u));
    for (const c of M.clans) if (c.tag) urls.push("/profile/clan/" + encodeURIComponent(c.tag));
    for (const cc of new Set([...users.keys()].map((k) => (M.players[k] || {}).cc || "us"))) urls.push("/profile/country/" + cc);
  } catch (e) { /* just the fixed pages */ }
  const body = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => "  <url><loc>" + xml(SITE + u) + "</loc></url>").join("\n") + "\n</urlset>\n";
  return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
