import type { ReactNode, Ref } from "react";
import { ScrollArea } from "radix-ui";

// AREDL's ScrollArea (Radix): the viewport hides the native bar, and a 10px track with a rounded theme-colour thumb
// shows while you hover (type "hover", hidden 100ms after leaving). The root is "contents" by default so the bar sits
// against the wrapper div each page already has (AREDL's "relative flex min-h-0 flex-col overflow-hidden" root);
// pass `root` to give it real classes instead.
// AREDL's viewport classes plus the caller's, each once
const uniq = (c: string) => [...new Set(c.split(/\s+/).filter(Boolean))].join(" ");
// noBar: no scrollbar at all (AREDL's badges window scrolls without one)
export function ScrollView({ className, children, root, viewRef, noBar }: { className?: string; children: ReactNode; root?: string; viewRef?: Ref<HTMLDivElement>; noBar?: boolean }) {
  return (
    <ScrollArea.Root type="hover" scrollHideDelay={100} className={root ?? "contents"}>
      <ScrollArea.Viewport ref={viewRef} className={uniq("min-h-0 flex-1 rounded-[inherit] [&>div]:block! " + (/(^|\s)px-/.test(className || "") ? "" : "px-3 ") + "w-full " + (className || ""))}>{children}</ScrollArea.Viewport>
      {!noBar && (
        <ScrollArea.Scrollbar orientation="vertical" className="bg-background-lighttransparent transition-colors h-full w-2.5">
          <ScrollArea.Thumb className="bg-primary rounded-full transition-colors w-2.5 h-full" />
        </ScrollArea.Scrollbar>
      )}
      {!noBar && <ScrollArea.Corner />}
    </ScrollArea.Root>
  );
}
