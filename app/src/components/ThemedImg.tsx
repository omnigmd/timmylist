import { hsl, useTheme } from "../lib/theme";

// AREDL's themed image (index.js): icons drawn in AREDL orange (hue 26) are swapped for a copy turned to the
// theme colour's hue, in 5-degree steps, from /themed_assets/<name>/<hue>.webp, then lit to match.
const BASE: Record<string, number> = { globalRank: 26, countryRank: 26, tagsIcon: 26, statsIcon: 26, lightbulbIcon: 26 };
export function ThemedImg({ name, alt = "", className }: { name: keyof typeof BASE; alt?: string; className?: string }) {
  const hex = useTheme();
  const [h0, , l] = /^#[0-9a-f]{6}$/i.test(hex) ? hsl(hex) : [NaN, 1, 0.5];
  const h = Number.isNaN(h0) ? BASE[name] : h0;
  // AREDL lights these icons a bit less than its logo, and leaves their saturation alone
  const hue = ((Math.round(h / 5) * 5) % 360 + 360) % 360, bright = Math.min(Math.max(0.1, (l * 100 + 50) / 100), 1.4);
  return <img src={`/themed_assets/${name}/${String(hue).padStart(3, "0")}.webp`} alt={alt} className={className} style={{ filter: `brightness(${bright}) saturate(1)` }} loading="eager" fetchPriority="high" />;
}
