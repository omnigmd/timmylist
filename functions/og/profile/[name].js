// /og/profile/<name>.webp : the 1200x630 picture Discord shows under a profile link.
// A port of AREDL's own generator (github.com/All-Rated-Extreme-Demon-List/AREDL-OG): same renderer (Takumi 0.46.4),
// same layout, sizes, colours, fonts and icons (the global rank globe in the site's blue). The code is in _lib/ogcard.js.
import { getRenderer, asset, responseToDataUrl, cover, userProfileNode } from "../../_lib/ogcard.js";
import { SITE, loadModel, levelImage } from "../../_lib/data.js";
import { onRequest as api } from "../../api/v2/[[path]].js";

async function callApi(env, origin, path) {
  const res = await api({ request: new Request(origin + "/api/v2/" + path), env, params: {}, waitUntil: () => {} });
  if (!res.ok) return null;
  return res.json();
}

export async function onRequest({ request, env, params, waitUntil }) {
  const url = new URL(request.url), origin = url.origin;
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const hit = cache ? await cache.match(request.url) : null;
  if (hit) return hit;
  let raw = String(params.name || ""); try { raw = decodeURIComponent(raw); } catch (e) { /* keep */ }
  raw = raw.replace(/\.(png|webp)$/i, "").slice(0, 40);
  try {
    const r = await getRenderer(env, origin);
    const u = await callApi(env, origin, "users/" + encodeURIComponent(raw));
    if (!u || !u.name) return new Response("Player not found", { status: 404 });
    const M = await loadModel(env, origin);
    // hardest completions, like AREDL's topCompletedLevels: ranked levels the player has a record on, hardest first
    const seen = new Set(), top = [];
    for (const rec of (u.records || []).slice().sort((a, b) => (a.level?.position || 1e9) - (b.level?.position || 1e9))) {
      const lvl = rec.level; if (!lvl || !lvl.position || seen.has(String(lvl.id))) continue;
      seen.add(String(lvl.id)); top.push(lvl); if (top.length === 4) break;
    }
    let countryRank;
    if (u.country) {
      const lb = await callApi(env, origin, "leaderboard?per_page=200&country=" + encodeURIComponent(u.country));
      const rows = lb ? (lb.data || lb.items || lb.results || (Array.isArray(lb) ? lb : [])) : [];
      const i = rows.findIndex((x) => String(x.name).toLowerCase() === String(u.name).toLowerCase());
      if (i >= 0) countryRank = i + 1;
    }
    const pics = await Promise.all(top.map((l) => { const L = M.LEVELS.find((x) => String(x.id) === String(l.id)); return L ? levelImage(env, origin, M, L) : ""; }));
    let avRes = await api({ request: new Request(origin + "/api/v2/avatars/" + encodeURIComponent(u.name)), env, params: {}, waitUntil: () => {} }).catch(() => null);
    const loc = avRes && avRes.status >= 300 && avRes.status < 400 ? avRes.headers.get("location") : null; // a link to a picture, or the default one
    if (loc) avRes = await (loc[0] === "/" ? env.ASSETS.fetch(new Request(origin + loc)) : fetch(loc)).catch(() => null);
    const [avatar, flag, ...icons] = await Promise.all([
      responseToDataUrl(avRes),
      u.country ? asset(env, origin, "flags/" + String(u.country).toLowerCase() + ".svg") : Promise.resolve(undefined),
      asset(env, origin, "globalRank-blue.webp"), asset(env, origin, "Extreme_Demon.webp"), asset(env, origin, "packs.webp"), asset(env, origin, "creatorpoints.webp"),
    ]);
    const node = userProfileNode({
      name: u.name, clanTag: u.clan && u.clan.tag, description: "", avatar, flag,
      countryName: u.country ? u.country_name : "", countryRank,
      globalRank: u.rank, completedExtremesCount: u.extremes,
      packsCount: (u.packs || []).length, createdCount: (u.created || []).length,
      icons, top, thumbs: pics.map((s) => cover(r, s, 400, 48)), background: top.length ? cover(r, pics[0], 1200, 630) : undefined,
    });
    const webp = r.render(node, { width: 1200, height: 630, format: "webp" });
    const res = new Response(webp, { headers: { "content-type": "image/webp", "cache-control": "public, max-age=3600, immutable", "content-length": String(webp.byteLength) } });
    if (cache) waitUntil(cache.put(request.url, res.clone()));
    return res;
  } catch (e) {
    console.error("profile card failed:", e && (e.stack || e.message || e));
    return new Response(null, { status: 302, headers: { location: SITE + "/icon-512.png", "cache-control": "no-store" } });
  }
}
