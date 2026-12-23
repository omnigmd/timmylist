import { readTheme } from "../lib/theme";

// AREDL's themed image (index.js): icons drawn in AREDL orange (hue 26) are swapped for a copy turned to the
// theme colour's hue, in 5-degree steps, from /themed_assets/<name>/<hue>.webp, then lit and saturated to match.
const BASE: Record<string, number> = { globalRank: 26, countryRank: 26, tagsIcon: 26, lightbulbIcon: 26 };
function hsl(hex: string) {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2;
  let h = NaN; if (d) { h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
}
export function ThemedImg({ name, alt = "", className }: { name: keyof typeof BASE; alt?: string; className?: string }) {
  const hex = readTheme();
  const [h0, s, l] = /^#[0-9a-f]{6}$/i.test(hex) ? hsl(hex) : [NaN, 1, 0.5];
  const h = Number.isNaN(h0) ? BASE[name] : h0;
  const hue = ((Math.round(h / 5) * 5) % 360 + 360) % 360;
  const bright = Math.min(Math.max(0.1, (l * 200) / 100), 1.4), sat = 0.2 + ((s * 100) / 100) * 0.8;
  return <img src={`/themed_assets/${name}/${String(hue).padStart(3, "0")}.webp`} alt={alt} className={className} style={{ filter: `brightness(${bright}) saturate(${sat})` }} loading="eager" fetchPriority="high" />;
}
