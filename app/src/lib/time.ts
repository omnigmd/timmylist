// AREDL's useRelativeTime: "now", "5 minutes ago", "in 2 days and 3 hours", kept up to date every minute.
import { useEffect, useState } from "react";

const UNITS = [["year", 365 * 86400], ["month", 30 * 86400], ["week", 7 * 86400], ["day", 86400], ["hour", 3600], ["minute", 60]] as const;
export function relative(at: number, now = Date.now()) {
  const diff = Math.round((at - now) / 1000);
  let left = Math.abs(diff);
  const parts: string[] = [];
  for (const [unit, s] of UNITS) { const v = Math.floor(left / s); if (v > 0) { parts.push(v + " " + unit + (v !== 1 ? "s" : "")); left -= v * s; } }
  if (!parts.length) return "now";
  const text = parts.length === 1 ? parts[0] : parts.slice(0, -1).join(" ") + " and " + parts[parts.length - 1];
  return diff > 0 ? "in " + text : text + " ago";
}
export function useRelative(at: number | null | undefined) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  return at ? relative(at) : "";
}
