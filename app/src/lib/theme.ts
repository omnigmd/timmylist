// The website theme colour (Settings > Website Theme), worked out exactly like AREDL's own theme code
// (index.js on aredl.net): the colour, its accent, and how far to turn the background image's hue to match it.
import { useSyncExternalStore } from "react";
export const DEFAULT_HEX = "#3478F6";
const AREDL_HEX = "#FF6F00"; // the colour AREDL's background image is drawn in
const KEY = "tml-theme";
export function readTheme() { try { return localStorage.getItem(KEY) || DEFAULT_HEX; } catch { return DEFAULT_HEX; } }
export function saveTheme(hex: string) { try { if (hex.toUpperCase() === DEFAULT_HEX) localStorage.removeItem(KEY); else localStorage.setItem(KEY, hex); } catch { /* not saved */ } }
// pictures that follow the theme (the logo, the profile icons) redraw as soon as the colour changes
const heard = new Set<() => void>();
let now: string | null = null; // the colour on screen; while you move the colour picker it isn't saved yet
export const useTheme = () => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => now ?? readTheme(), () => DEFAULT_HEX);

function rgb(hex: string) { const n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
export function hsl(hex: string) {
  const [r, g, b] = rgb(hex), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2;
  let h = NaN; if (d) { h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
}
function lum(hex: string) { return rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0); }
function contrast(a: string, b: string) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

export function themeVars(hex: string): Record<string, string> {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) hex = DEFAULT_HEX;
  const [n, r, i] = hsl(hex), a = hsl(AREDL_HEX)[0];
  const o = Number.isNaN(n) ? a : n, s = r * 100, c = i * 100;
  return {
    "--primary": `${o}, ${s}%, ${c}%`,
    "--hue-rot": `${o - a}deg`,
    "--brightness": `${c * 2}%`,
    "--saturation": `${s}%`,
    "--primary-light": `${o}, ${s}%, ${c}%, 0.2`,
    "--primary-foreground": contrast(hex, "#ffffff") < 2 ? "0, 0%, 0%" : "0, 0%, 100%",
    "--accent": `${o}, ${s}%, ${Math.max(c - 5, 0)}%`,
    "--ring": `${o}, ${s}%, ${c}%`,
  };
}
export function applyTheme(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
  now = hex; heard.forEach((f) => f());
  const st = document.documentElement.style;
  for (const [k, v] of Object.entries(themeVars(hex))) st.setProperty(k, v);
}
