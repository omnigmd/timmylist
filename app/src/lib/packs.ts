import type { Pack } from "./api";

/** what packs are sorted in: AREDL's six tiers, or what the staff made of them. `color` is a CSS background: a color, or a gradient like AREDL's */
export type Tier = { id: string; name: string; color: string; placement: number };
export const tierOf = (tiers: Tier[], id: string) => tiers.find((t) => t.id === id) ?? tiers[0];
/** the packs in their tiers, in the order of the tiers; a tier without packs isn't shown */
export function byTier<P extends Pack>(packs: P[]): (Tier & { packs: P[] })[] {
  const out = new Map<string, Tier & { packs: P[] }>();
  for (const p of packs) { const t = out.get(p.tier); if (t) t.packs.push(p); else out.set(p.tier, { id: p.tier, name: p.tier_name, color: p.tier_color, placement: p.tier_placement, packs: [p] }); }
  return [...out.values()].sort((a, b) => a.placement - b.placement);
}
export const packSlug = (name: string) => encodeURIComponent(name);
export const TEXT_SHADOW = "1px 1px 2px rgba(0, 0, 0, 0.5), 1px 1px 2px rgba(0, 0, 0, 0.5), 1px 1px 2px rgba(0, 0, 0, 0.5)";
