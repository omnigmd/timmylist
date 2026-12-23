// The website theme colour (Settings > Website Theme): AREDL lets you recolour the site; kept in this browser.
export const DEFAULT_HEX = "#3478F6";
const KEY = "tml-theme";
export function readTheme() { try { return localStorage.getItem(KEY) || DEFAULT_HEX; } catch { return DEFAULT_HEX; } }
export function saveTheme(hex: string) { try { if (hex.toUpperCase() === DEFAULT_HEX) localStorage.removeItem(KEY); else localStorage.setItem(KEY, hex); } catch { /* not saved */ } }
function hsl(hex: string) {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2;
  let h = 0; if (d) { h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
export function applyTheme(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
  const [h, s, l] = hsl(hex), st = document.documentElement.style;
  if (hex.toUpperCase() === DEFAULT_HEX) { ["--primary", "--primary-light", "--accent", "--accent-foreground", "--ring"].forEach((k) => st.removeProperty(k)); return; }
  st.setProperty("--primary", `${h}, ${s}%, ${l}%`);
  st.setProperty("--primary-light", `${h}, ${s}%, ${l}%, 0.2`);
  st.setProperty("--accent", `${h}, ${s}%, ${Math.max(0, l - 6)}%`);
  st.setProperty("--accent-foreground", `${h}, ${s}%, 95%`);
  st.setProperty("--ring", `${h}, ${s}%, ${l}%`);
}
