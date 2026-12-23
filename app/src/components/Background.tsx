// The Timmylist swirl background (same curves as the classic site), fixed behind the page like AREDL's image.
function swirl() {
  const cx = -260, cy = 1180;
  let paths = "";
  for (let k = 0; k < 46; k++) {
    const r0 = 240 + k * 34;
    let d = "";
    for (let s = 0; s <= 60; s++) {
      const t = ((-8 + s * (108 / 60)) * Math.PI) / 180;
      const r = r0 + 26 * Math.sin(3.1 * t + k * 0.33) + 14 * Math.sin(7 * t - k * 0.21);
      d += (s ? "L" : "M") + (cx + r * Math.cos(t)).toFixed(1) + " " + (cy - r * Math.sin(t)).toFixed(1);
    }
    paths += d + " ";
  }
  return paths;
}
const D = swirl();

export function Background() {
  return (
    <div className="image-bg-overlay" aria-hidden="true">
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <path d={D} fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </div>
  );
}
