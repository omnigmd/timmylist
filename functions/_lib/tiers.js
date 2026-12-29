// The tiers packs are sorted in. Both lists start with AREDL's six; staff can add, change and delete them on the Packs page, and then they are saved
// in approved/cfg_packs { tiers: { classic: [...], platformer: [...] } }. A color is anything CSS paints a background with, like AREDL's gradients.
export const TIERS = [
  { id: "iron", name: "Iron Tier", color: "linear-gradient(25deg, rgba(186,169,175,1) 0%, rgba(246,246,246,1) 50%, rgba(186,169,175,1) 100%)" },
  { id: "silver", name: "Gold Tier", color: "linear-gradient(25deg, rgba(255,155,92,1) 0%, rgba(255,239,128,1) 50%, rgba(255,155,92,1) 100%)" },
  { id: "cobalt", name: "Ruby Tier", color: "linear-gradient(25deg, rgba(219,46,79,1) 0%, rgba(248,132,103,1) 50%, rgba(219,46,79,1) 100%)" },
  { id: "sapphire", name: "Sapphire Tier", color: "linear-gradient(25deg, rgba(84,54,208,1) 0%, rgba(81,162,227,1) 50%, rgba(84,54,208,1) 100%)" },
  { id: "pearl", name: "Pearl Tier", color: "linear-gradient(25deg, rgba(211,142,103,1) 0%, rgba(252,222,182,1) 50%, rgba(211,142,103,1) 100%)" },
  { id: "diamond", name: "Diamond Tier", color: "linear-gradient(25deg, rgba(136,181,255,1) 0%, rgba(237,254,255,1) 45%, rgba(255,255,255,1) 50%, rgba(226,246,255,1) 55%, rgba(136,181,255,1) 100%)" },
].map((t, i) => Object.assign(t, { placement: i + 1 }));

/** a color, or a gradient made of colors; "" for anything else */
export const okColor = (v) => { const s = String(v == null ? "" : v).trim(); return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : s.length <= 300 && /^linear-gradient\((?:[\d.]+deg|to [a-z ]{3,20})(?:,\s*(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d.,%\s/]+\))(?:\s+[\d.]+%)?){1,9}\)$/i.test(s) ? s : ""; };

/** the tiers of one list, in the order they are shown in */
export function tiersOn(saved, list) {
  const own = saved && Array.isArray(saved[list]) ? saved[list] : null;
  return (own || TIERS).filter((t) => t && t.id && t.name).map((t) => ({ id: String(t.id), name: String(t.name).slice(0, 100), color: okColor(t.color) || TIERS[0].color, placement: Math.max(1, Math.round(Number(t.placement)) || 1) })).sort((a, b) => a.placement - b.placement);
}
/** the tier a pack is in; one that no longer exists gives the first */
export const tierIn = (tiers, id) => tiers.find((t) => t.id === String(id || "iron")) || tiers[0] || Object.assign({}, TIERS[0]);
/** for CSS that only takes a gradient (the preview pictures) */
export const asGradient = (color) => (/gradient/.test(color) ? color : "linear-gradient(25deg, " + color + " 0%, " + color + " 100%)");
