// /og/profile/<name>.webp : the 1200x630 picture Discord shows under a profile link.
// A port of AREDL's own generator (github.com/All-Rated-Extreme-Demon-List/AREDL-OG, src/routes/profile/user/nodes.ts
// and src/routes/nodes.ts): same renderer (Takumi 0.46.4), same layout, sizes, colours, fonts and icons.
// The level pictures are cut the way AREDL's Thumbnails repo cuts them: 1200x630 and 400x48, cover, centred, WebP quality 70.
import { initSync, Renderer } from "../../_lib/takumi/takumi_wasm.js";
import module from "../../_lib/takumi/takumi_wasm_bg.wasm";
import { container, image, percentage, rgba, text } from "../../_lib/takumi/helpers.js";
import { SITE, loadModel, levelImage } from "../../_lib/data.js";
import { onRequest as api } from "../../api/v2/[[path]].js";

let renderer = null;
async function getRenderer(env, origin) {
  if (renderer) return renderer;
  initSync({ module });
  const r = new Renderer();
  for (const f of ["Poppins-Regular.ttf", "Poppins-SemiBold.ttf"]) {
    try { const res = await env.ASSETS.fetch(new Request(origin + "/og-assets/fonts/" + f)); if (res.ok) r.loadFont(new Uint8Array(await res.arrayBuffer())); } catch (e) { /* skip */ }
  }
  renderer = r;
  return r;
}

const b64 = (buf) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
async function asset(env, origin, path) {
  try { const r = await env.ASSETS.fetch(new Request(origin + "/og-assets/" + path)); if (!r.ok) return undefined; const ct = (r.headers.get("content-type") || "").split(";")[0] || (/\.svg$/.test(path) ? "image/svg+xml" : "image/webp"); return "data:" + ct + ";base64," + b64(await r.arrayBuffer()); } catch (e) { return undefined; }
}
async function callApi(env, origin, path) {
  const res = await api({ request: new Request(origin + "/api/v2/" + path), env, params: {}, waitUntil: () => {} });
  if (!res.ok) return null;
  return res.json();
}
async function responseToDataUrl(res) {
  if (!res || !res.ok) return undefined;
  const ct = (res.headers.get("content-type") || "image/png").split(";")[0];
  return "data:" + ct + ";base64," + b64(await res.arrayBuffer());
}
// AREDL's Thumbnails repo: sharp resize(w, h, { fit: "cover", position: "centre" }).webp({ quality: 70 })
function cover(r, src, width, height) {
  if (!src) return undefined;
  try {
    return r.renderAsDataUrl(image({ src, style: { width, height, objectFit: "cover" } }), { width, height, format: "webp", quality: 70 });
  } catch (e) { return undefined; }
}

// ---- AREDL src/routes/nodes.ts ----
const iconNode = ({ iconPath, title, data }) =>
  container({
    style: { flexDirection: "row", alignItems: "center", gap: 16 },
    children: [
      image({ src: iconPath ?? "", style: { width: 48, height: 48 } }),
      container({
        style: { flexDirection: "column" },
        children: [
          text(title, { fontSize: 18, color: rgba(156, 163, 175, 1), fontWeight: 500 }),
          text(String(data), { fontSize: 28, fontWeight: 700 }),
        ],
      }),
    ],
  });

const levelNode = ({ level, thumbnailPath }) =>
  container({
    style: { flexDirection: "row", alignItems: "center", gap: 8, position: "relative", width: 500, height: 64, borderRadius: 16, paddingLeft: 16 },
    children: [
      image({ src: thumbnailPath ?? "", style: { width: 500, height: 64, position: "absolute", inset: [0, 0, 0, 0], borderRadius: 16 } }),
      container({
        style: { position: "relative", width: 500, height: 64, display: "flex", alignItems: "center" },
        children: [
          text(`#${level.position} - ${level.name}`, { position: "absolute", transform: " translate(2px,2px)", fontWeight: 800, fontSize: 26, color: "rgba(0,0,0,0.8)" }),
          text(`#${level.position} - ${level.name}`, { position: "absolute", fontWeight: 800, fontSize: 26 }),
        ],
      }),
    ],
  });

const ListOfLevelsNode = (levels, thumbs, label) =>
  container({
    style: { flexDirection: "column", gap: 8 },
    children: [
      container({
        style: { flexDirection: "column" },
        children: [
          text(label, { fontSize: 18, color: rgba(255, 255, 255, 0.7) }),
          container({ style: { padding: 1, backgroundColor: rgba(255, 255, 255, 0.5) } }),
        ],
      }),
      ...levels.map((level, index) => levelNode({ level, thumbnailPath: thumbs[index] })),
    ],
  });

// ---- AREDL src/routes/profile/user/nodes.ts ----
const UserInfoNode = (p) => {
  const clan = p.clanTag ? `[${p.clanTag}] ` : "";
  const fullname = `${clan}${p.name || "Unknown User"}`;
  const description = p.description || "This user hasn't provided a description yet.";
  return container({
    style: { flexDirection: "row", alignItems: "center", gap: 16 },
    children: [
      image({ src: p.avatar ?? "", style: { width: 220, height: 220, borderRadius: percentage(50), borderColor: rgba(255, 255, 255, 0.08), borderWidth: 2 } }),
      container({
        style: { flexDirection: "column", maxWidth: 800, gap: 4 },
        children: [
          text(fullname, { fontSize: 56, fontWeight: 800 }),
          container({
            style: { flexDirection: "row", alignItems: "center", gap: 16 },
            children: p.countryName
              ? [
                  image({ src: p.flag ?? "", width: 43, height: 32, style: { width: 43, height: 32, borderRadius: 4 } }),
                  text(`${p.countryName} ${p.countryRank ? `(#${p.countryRank})` : ""}`, { fontSize: 24 }),
                ]
              : [],
          }),
          text(description, { fontSize: 18, color: rgba(203, 213, 225, 1) }),
        ],
      }),
    ],
  });
};

const userProfileNode = (p) => {
  const badges = [
    { iconPath: p.icons[0], title: "GLOBAL RANK", data: p.globalRank ? `#${p.globalRank}` : "N/A" },
    { iconPath: p.icons[1], title: "COMPLETED EXTREMES", data: p.completedExtremesCount ? String(p.completedExtremesCount) : "N/A" },
    { iconPath: p.icons[2], title: "COMPLETED PACKS", data: p.packsCount ? String(p.packsCount) : "N/A" },
    { iconPath: p.icons[3], title: "CREATED LEVELS", data: p.createdCount ? String(p.createdCount) : "N/A" },
  ];
  return container({
    style: { width: 1200, height: 630, backgroundColor: "#0b0d12", borderRadius: 50, color: 0xffffff, padding: 16, flexDirection: "column", alignItems: "center", gap: 8 },
    children: [
      image({ src: p.background ?? "", height: 630, width: 1200, style: { position: "absolute", inset: [0, 0, 0, 0], filter: "opacity(0.05)" } }),
      UserInfoNode(p),
      container({
        style: { flexDirection: "row", alignItems: "center", gap: 12 },
        children: [
          container({ style: { flexDirection: "column", gap: 8 }, children: badges.map((b) => iconNode(b)) }),
          ListOfLevelsNode(p.top, p.thumbs, "HARDEST COMPLETIONS"),
        ],
      }),
    ],
  });
};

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
      asset(env, origin, "globalRank.webp"), asset(env, origin, "Extreme_Demon.webp"), asset(env, origin, "packs.webp"), asset(env, origin, "creatorpoints.webp"),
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
