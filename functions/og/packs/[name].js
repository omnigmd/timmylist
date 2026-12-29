// /og/packs/<name>.webp : the 1200x630 picture Discord shows under a pack link, a port of AREDL's own generator
// (github.com/All-Rated-Extreme-Demon-List/AREDL-OG, src/routes/packs.$packid). The layout is in _lib/ogcard.js.
import { getRenderer, cover, packInfoNode } from "../../_lib/ogcard.js";
import { SITE, isPlat, loadModel, levelImage } from "../../_lib/data.js";
import { asGradient, tierIn } from "../../_lib/tiers.js";

export async function onRequest({ request, env, params, waitUntil }) {
  const origin = new URL(request.url).origin, cache = typeof caches !== "undefined" ? caches.default : null;
  const hit = cache ? await cache.match(request.url) : null;
  if (hit) return hit;
  let want = String(params.name || ""); try { want = decodeURIComponent(want); } catch (e) { /* keep */ }
  want = want.replace(/\.(png|webp)$/i, "").slice(0, 80);
  try {
    const M = await loadModel(env, origin), p = M.packs.find((x) => x.name === want);
    if (!p) return new Response("Pack not found", { status: 404 });
    const r = await getRenderer(env, origin);
    const levels = p.levels.map((id) => M.lvById.get(id)).filter(Boolean).slice(0, 8);
    const pics = await Promise.all(levels.map((l) => levelImage(env, origin, M, l)));
    const tier = tierIn(M.tiers[isPlat(levels[0]) ? "platformer" : "classic"], p.tier);
    const node = packInfoNode({ pack: { name: p.name, levels: levels.map((l) => ({ position: l.rank > 0 ? l.rank : "-", name: l.name })) }, tier: { name: tier.name, color: asGradient(tier.color) }, thumbs: pics.map((s) => cover(r, s, 400, 48)) });
    const webp = r.render(node, { width: 1200, height: 630, format: "webp" });
    const res = new Response(webp, { headers: { "content-type": "image/webp", "cache-control": "public, max-age=3600, immutable", "content-length": String(webp.byteLength) } });
    if (cache) waitUntil(cache.put(request.url, res.clone()));
    return res;
  } catch (e) {
    console.error("pack card failed:", e && (e.stack || e.message || e));
    return new Response(null, { status: 302, headers: { location: SITE + "/icon-512.png", "cache-control": "no-store" } });
  }
}
