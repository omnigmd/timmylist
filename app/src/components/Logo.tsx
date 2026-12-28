// The Timmylist logo. Like AREDL's header logo it follows the website theme (Settings > Website Theme): the normal logo for the
// default blue, and otherwise a copy turned to the theme colour's hue (/themed_assets/logo/<hue>.webp), lit and saturated to match.
import type { CSSProperties } from "react";
import { DEFAULT_HEX, hsl, useTheme } from "../lib/theme";

const BASE_HUE = 212, [, S0, L0] = hsl(DEFAULT_HEX);
export function Logo({ className, style }: { className?: string; style?: CSSProperties }) {
  const hex = useTheme();
  if (hex.toUpperCase() === DEFAULT_HEX || !/^#[0-9a-f]{6}$/i.test(hex)) return <img className={className} style={style} src="/logo.png" alt="The Timmylist logo" loading="eager" fetchPriority="high" />;
  const [h, s, l] = hsl(hex), hue = (Math.round((Number.isNaN(h) ? BASE_HUE : h) / 5) * 5) % 360;
  const filter = `brightness(${Math.min(Math.max(0.1, l / L0), 1.4)}) saturate(${0.2 + Math.min(1, s / S0) * 0.8})`;
  return <img className={className} src={`/themed_assets/logo/${String(hue).padStart(3, "0")}.webp`} alt="The Timmylist logo" style={{ ...style, filter }} loading="eager" fetchPriority="high" />;
}
