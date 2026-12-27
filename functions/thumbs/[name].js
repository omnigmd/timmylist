// /thumbs/<level>.jpg : the picture staff uploaded for a level in the level editor. Those are saved online (approved/cfg_img_<level>)
// because the site's own files in /a/ can only change with an update. The address carries the time of the upload, so a new picture shows at once.
import { loadPage, fsDoc } from "../_lib/data.js";

const none = () => new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function onRequest({ request, env, params, waitUntil }) {
  const url = new URL(request.url), key = String(params.name || "").replace(/\.(jpe?g|png|webp)$/i, "");
  if (!/^-?\d{1,12}$/.test(key)) return none();
  const cache = typeof caches !== "undefined" ? caches.default : null, hit = cache ? await cache.match(request.url) : null;
  if (hit) return hit;
  const d = await fsDoc({ pg: await loadPage(env, url.origin) }, "approved/cfg_img_" + key, ["img"]);
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String((d && d.img) || "").replace(/^data:image\/jpg;/, "data:image/jpeg;"));
  if (!m) return none();
  const res = new Response(Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), { headers: {
    "content-type": m[1], "x-content-type-options": "nosniff", "cache-control": url.searchParams.has("v") ? "public, max-age=31536000, immutable" : "public, max-age=300",
  } });
  if (cache) waitUntil(cache.put(request.url, res.clone()));
  return res;
}
