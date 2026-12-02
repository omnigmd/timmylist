// /og/profile/<name>.png : the 1200x630 profile card Discord shows under a profile link.
// The finished picture is kept in Cloudflare's cache (its address carries a version that changes whenever the numbers do).
import { renderProfile } from "../../_lib/card.js";
import { SITE, loadModel, profileOf, avatarOf, flagImage, levelImage } from "../../_lib/data.js";

export async function onRequest({ request, env, params, waitUntil }) {
  const url = new URL(request.url), origin = url.origin;
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const hit = cache ? await cache.match(request.url) : null;
  if (hit) return hit;
  let raw = String(params.name || ""); try { raw = decodeURIComponent(raw); } catch (e) { /* keep */ }
  raw = raw.replace(/\.png$/i, "").slice(0, 40);
  try {
    const M = await loadModel(env, origin), P = await profileOf(env, origin, raw);
    const top = P.doneLevels.slice(0, 4);
    const [av, flag, ...imgs] = await Promise.all([avatarOf(M, M.pg, P.key), flagImage(M, P.cc), ...top.map((l) => levelImage(env, origin, M, l))]);
    const png = await renderProfile({
      name: P.name, tag: P.tag, country: P.countryName, crank: P.crank, flag, avatar: av.avatar, desc: "",
      rank: P.rank, done: P.done, packs: P.packs, made: P.made,
      hardest: top.map((l, i) => ({ rank: l.rank, name: l.name, img: imgs[i] })), bg: imgs[0] || "",
    });
    const res = new Response(png, { headers: { "content-type": "image/png", "cache-control": "public, max-age=21600" } });
    if (cache) waitUntil(cache.put(request.url, res.clone()));
    return res;
  } catch (e) {
    console.error("profile card failed:", e && (e.stack || e.message || e));
    return new Response(null, { status: 302, headers: { location: SITE + "/icon-512.png", "cache-control": "no-store" } });
  }
}
