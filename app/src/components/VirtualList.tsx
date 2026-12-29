// AREDL's VirtualizedScrollArea: of a long list only the rows near the screen exist, 4px apart. Each row is measured once it is there.
import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ScrollArea } from "./ui/scroll";

type Props<T> = Omit<HTMLAttributes<HTMLDivElement>, "dir"> & {
  items: T[]; renderItem: (item: T, index: number) => ReactNode; estimateSize: (index: number) => number; overscan?: number; getItemKey?: (index: number) => string | number; listHeight?: number;
  /** what scrolls: the scroll area this list is part of; without it the list gets its own */ scrollElement?: HTMLElement | null;
};
export function VirtualList<T>({ items, renderItem, overscan = 5, estimateSize, getItemKey, listHeight, className, scrollElement, ...rest }: Props<T>) {
  const [own, setOwn] = useState<HTMLDivElement | null>(null), box = useRef<HTMLDivElement>(null), [margin, setMargin] = useState(0);
  const inside = scrollElement !== undefined, scroller = inside ? scrollElement : own;
  // how far down in the scroll area this list starts
  const place = useCallback(() => {
    if (!inside || !scroller || !box.current) return setMargin(0);
    const a = box.current.getBoundingClientRect(), b = scroller.getBoundingClientRect();
    setMargin(a.top - b.top + scroller.scrollTop);
  }, [scroller, inside]);
  const saved = useElementScrollRestoration({ getElement: () => (typeof window < "u" ? window : undefined) as never });
  const v = useVirtualizer({ count: items.length, getScrollElement: () => scroller, estimateSize, initialOffset: saved?.scrollY, gap: 4, overscan, getItemKey: getItemKey || ((i) => i), scrollMargin: margin });
  useEffect(() => { if (scroller) v.measure(); }, [scroller, items.length, v]);
  useEffect(() => { place(); }, [items.length, place]);
  useEffect(() => {
    if (!inside || !scroller || !box.current) return;
    const o = typeof ResizeObserver < "u" ? new ResizeObserver(place) : null;
    o?.observe(scroller); o?.observe(box.current); window.addEventListener("resize", place);
    return () => { o?.disconnect(); window.removeEventListener("resize", place); };
  }, [scroller, inside, place]);
  const list = (
    <div style={{ height: `${v.getTotalSize()}px`, width: "100%", position: "relative" }}>
      {v.getVirtualItems().map((e) => (
        <div key={e.key} ref={v.measureElement} data-index={e.index} style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${e.start - margin}px)` }}>{renderItem(items[e.index], e.index)}</div>
      ))}
    </div>
  );
  return inside ? <div ref={box} className={className} {...rest}>{list}</div> : <ScrollArea style={listHeight ? { height: `${listHeight}px` } : undefined} viewportRef={setOwn} className={className} {...rest}>{list}</ScrollArea>;
}
