/** AREDL: on a phone, opening a level or pack slides the page over to its info. Only for a plain click, not "open in new tab". */
export function slideToInfo(e: { defaultPrevented: boolean; button: number; metaKey: boolean; altKey: boolean; ctrlKey: boolean; shiftKey: boolean; currentTarget: Element }) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey || !window.matchMedia("(max-width: 1023px)").matches) return;
  e.currentTarget.closest(".snap-mandatory")?.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
}
/** AREDL: when the open level or pack is out of sight in its list, that list jumps so it sits in the middle. */
export function centerIn(target: HTMLElement | null | undefined) {
  for (let sc = target?.closest("[data-radix-scroll-area-viewport]") as HTMLElement | null; sc && target; sc = sc.parentElement?.closest("[data-radix-scroll-area-viewport]") as HTMLElement | null) {
    const r = target.getBoundingClientRect(), b = sc.getBoundingClientRect();
    if (r.bottom >= b.top && r.top <= b.bottom) continue;
    sc.scrollTop = Math.min(Math.max(sc.scrollTop + r.top - b.top - (sc.clientHeight - r.height) / 2, 0), Math.max(sc.scrollHeight - sc.clientHeight, 0));
  }
}

/** the box AREDL's tables put around what a cell shows: clicks go to the row, except on links, buttons and fields */
export const CELL = "relative z-1 pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_select]:pointer-events-auto [&_textarea]:pointer-events-auto [&_div[role=button]]:pointer-events-auto";
