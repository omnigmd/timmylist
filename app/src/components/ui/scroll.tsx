import type { CSSProperties, ReactNode, Ref } from "react";
import { ScrollArea as Radix } from "radix-ui";
import { cn } from "../../lib/cn";

// AREDL's ScrollArea (Radix): the viewport hides the browser's own bar, and a 10px track with a rounded thumb in the
// theme colour shows while you hover (it goes 100ms after you leave).
// noBar: no scrollbar at all (AREDL's badges window scrolls without one)
export function ScrollArea({ className, viewportClassName, viewportRef, noBar, style, children }: { className?: string; style?: CSSProperties; viewportClassName?: string; viewportRef?: Ref<HTMLDivElement>; noBar?: boolean; children: ReactNode }) {
  return (
    <Radix.Root type="hover" scrollHideDelay={100} style={style} className={cn("relative flex min-h-0 flex-col overflow-hidden", className)}>
      <Radix.Viewport ref={viewportRef} className={cn("min-h-0 flex-1 rounded-[inherit] [&>div]:block! px-3 w-full", viewportClassName)}>{children}</Radix.Viewport>
      {!noBar && (
        <Radix.Scrollbar orientation="vertical" className="bg-background-lighttransparent transition-colors h-full w-2.5">
          <Radix.Thumb className="bg-primary rounded-full transition-colors w-2.5 h-full" />
        </Radix.Scrollbar>
      )}
      {!noBar && <Radix.Corner />}
    </Radix.Root>
  );
}
