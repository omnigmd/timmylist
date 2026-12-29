import { useEffect, useRef, type RefObject } from "react";
/** AREDL: on a phone, opening a level or pack slides the page over to its info. Only for a plain click, not "open in new tab". */
export function slideToInfo(e: { defaultPrevented: boolean; button: number; metaKey: boolean; altKey: boolean; ctrlKey: boolean; shiftKey: boolean; currentTarget: Element }) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey || !window.matchMedia("(max-width: 1023px)").matches) return;
  e.currentTarget.closest(".snap-mandatory")?.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
}
/** AREDL's lists: when the open level, pack or tier is out of sight in its scroll area, that area jumps so it sits in the middle. `key` says when to look again. */
export function useCentered(viewport: RefObject<HTMLElement | null>, target: () => HTMLElement | null | undefined, on: boolean, key: string) {
  const find = useRef(target);
  useEffect(() => { find.current = target; }, [target]);
  useEffect(() => {
    if (!on) return;
    const box = viewport.current, el = find.current(); if (!box || !el) return;
    const a = box.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (b.bottom >= a.top && b.top <= a.bottom) return;
    requestAnimationFrame(() => {
      const r = el.getBoundingClientRect(), v = box.getBoundingClientRect();
      box.scrollTo({ top: Math.min(Math.max(box.scrollTop + r.top - v.top - (box.clientHeight - r.height) / 2, 0), Math.max(box.scrollHeight - box.clientHeight, 0)) });
    });
  }, [key, on, viewport]);
}

/** the box AREDL's tables put around what a cell shows: clicks go to the row, except on links, buttons and fields */
export const CELL = "relative z-1 pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_select]:pointer-events-auto [&_textarea]:pointer-events-auto [&_div[role=button]]:pointer-events-auto";
