import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

/** AREDL's ProgressBar: `text` is written in its middle, `animate` lets it grow */
export function ProgressBar({ value, max, height = 10, text, textClass, animate, label, className, barClass }: { value: number; max: number; height?: number | string; text?: ReactNode; textClass?: string; animate?: boolean; label?: string; className?: string; barClass?: string }) {
  const done = Math.min(Math.max(0, value), max);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max || undefined} aria-valuenow={max > 0 ? done : undefined} className={cn("relative overflow-hidden rounded shrink-0 bg-secondary-light", className)} style={{ width: "100%", height }}>
      <div className={cn("block bg-primary", barClass)} style={{ width: (max > 0 ? (done / max) * 100 : 0) + "%", height: "100%", transition: animate ? "width 500ms ease, background-color 150ms ease" : undefined }}>
        {text != null && <span className={cn("absolute inset-0 flex items-center justify-center text-xs font-medium text-primary-foreground", textClass)}>{text}</span>}
      </div>
    </div>
  );
}
