// AREDL's page background: its image, fixed behind the page, with the hue turned to the theme colour (blue by default).
export function Background() {
  return (
    <div
      className="image-bg-overlay"
      aria-hidden="true"
      style={{ backgroundImage: "url(/assets/background.webp)", opacity: 1, position: "fixed", top: 0, left: 0, width: "100%", height: "100%", zIndex: -1, filter: "hue-rotate(var(--hue-rot)) brightness(var(--brightness)) saturate(var(--saturation))" }}
    />
  );
}
