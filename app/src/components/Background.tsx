import { useEffect, useSyncExternalStore } from "react";

// AREDL's page background (index.js: BackgroundProvider + the image-bg-overlay div).
// Most pages show AREDL's background image with its hue turned to the theme colour. A level page and a
// country or clan profile swap it for a level's thumbnail at 5% opacity with a 1px blur, like AREDL does.
const DEFAULT = "/assets/background.webp";
let state = { background: DEFAULT, opacity: "1" };
const subs = new Set<() => void>();
const set = (s: typeof state) => { state = s; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };

// Use on a page that has its own background; it goes back to the default when the page closes.
export function usePageBackground(src: string | null | undefined, opacity = "0.05") {
  useEffect(() => {
    set({ background: src || "", opacity });
    return () => set({ background: DEFAULT, opacity: "1" });
  }, [src, opacity]);
}

export function Background() {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const filter = s.background === DEFAULT ? "hue-rotate(var(--hue-rot)) brightness(var(--brightness)) saturate(var(--saturation))" : "blur(1px)";
  return (
    <div
      className="image-bg-overlay"
      aria-hidden="true"
      style={{ backgroundImage: s.background ? `url(${s.background})` : "none", opacity: s.opacity, position: "fixed", top: 0, left: 0, width: "100%", height: "100%", zIndex: -1, filter }}
    />
  );
}
