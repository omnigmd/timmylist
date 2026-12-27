// Shared by /og/profile/<name> and /og/packs/<name>: AREDL-OG's renderer setup and nodes (src/routes/root.ts, src/routes/nodes.ts,
// src/routes/profile/user/nodes.ts, src/routes/packs.$packid/nodes.ts), ported 1:1.
import { initSync, Renderer } from "./takumi/takumi_wasm.js";
import module from "./takumi/takumi_wasm_bg.wasm";
import { container, image, percentage, rgba, text } from "./takumi/helpers.js";

let renderer = null;
export async function getRenderer(env, origin) {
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
export async function asset(env, origin, path) {
  try { const r = await env.ASSETS.fetch(new Request(origin + "/og-assets/" + path)); if (!r.ok) return undefined; const ct = (r.headers.get("content-type") || "").split(";")[0] || (/\.svg$/.test(path) ? "image/svg+xml" : "image/webp"); return "data:" + ct + ";base64," + b64(await r.arrayBuffer()); } catch (e) { return undefined; }
}
export async function responseToDataUrl(res) {
  if (!res || !res.ok) return undefined;
  const ct = (res.headers.get("content-type") || "image/png").split(";")[0];
  return "data:" + ct + ";base64," + b64(await res.arrayBuffer());
}
// AREDL's Thumbnails repo: sharp resize(w, h, { fit: "cover", position: "centre" }).webp({ quality: 70 })
export function cover(r, src, width, height) {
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

export const userProfileNode = (p) => {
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

// ---- AREDL src/routes/packs.$packid/nodes.ts ----
export const packInfoNode = ({ pack, tier, thumbs }) =>
  container({
    style: { width: 1200, height: 630, backgroundImage: "linear-gradient(to bottom right, #141e30, #243b55)", borderRadius: 50, color: 0xffffff, padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 32 },
    children: [
      container({
        style: { flexDirection: "column", gap: 4 },
        children: [
          text(pack.name, { fontSize: 56, fontWeight: 800 }),
          text(tier.name, { textShadow: "2px 2px 4px rgba(0,0,0,0.6)", fontSize: 32, fontWeight: 600, backgroundImage: tier.color, padding: 8, borderRadius: 12 }),
        ],
      }),
      ListOfLevelsNode(pack.levels, thumbs, "LEVELS IN THIS PACK"),
    ],
  });
// AREDL's pack tiers (the same names and gradients as app/src/lib/packs.ts)
export const TIERS = {
  iron: { name: "Iron Tier", color: "linear-gradient(25deg, rgba(186,169,175,1) 0%, rgba(246,246,246,1) 50%, rgba(186,169,175,1) 100%)" },
  silver: { name: "Gold Tier", color: "linear-gradient(25deg, rgba(255,155,92,1) 0%, rgba(255,239,128,1) 50%, rgba(255,155,92,1) 100%)" },
  cobalt: { name: "Ruby Tier", color: "linear-gradient(25deg, rgba(219,46,79,1) 0%, rgba(248,132,103,1) 50%, rgba(219,46,79,1) 100%)" },
  sapphire: { name: "Sapphire Tier", color: "linear-gradient(25deg, rgba(84,54,208,1) 0%, rgba(81,162,227,1) 50%, rgba(84,54,208,1) 100%)" },
  pearl: { name: "Pearl Tier", color: "linear-gradient(25deg, rgba(211,142,103,1) 0%, rgba(252,222,182,1) 50%, rgba(211,142,103,1) 100%)" },
  diamond: { name: "Diamond Tier", color: "linear-gradient(25deg, rgba(136,181,255,1) 0%, rgba(237,254,255,1) 45%, rgba(255,255,255,1) 50%, rgba(226,246,255,1) 55%, rgba(136,181,255,1) 100%)" },
};
