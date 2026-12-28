// AREDL's button classes (shadcn button variants), copied as they appear on aredl.net.
export const btn =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2";
export const navLink =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md ring-offset-background transition-all focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg hover:bg-accent hover:text-primary-foreground focus:ring-primary h-10 px-4 py-2 text-lg font-semibold text-secondary-light";
export const navActive =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md ring-offset-background transition-all focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg focus:ring-primary h-10 px-4 py-2 text-lg font-semibold text-primary-foreground bg-primary hover:bg-primary hover:text-primary-foreground";
export const mobileLink =
  "inline-flex cursor-pointer items-center whitespace-nowrap rounded-md ring-offset-background transition-all focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg hover:bg-accent hover:text-primary-foreground focus:ring-primary h-10 px-4 py-2 w-full justify-end text-lg font-semibold text-secondary-light";
export const card = "rounded-xl bg-background-darker";

// Pages that are not rebuilt yet open in the classic site, so nothing is lost while v3 is built.
export const classic = (hash: string) => "/classic#/" + hash.replace(/^#?\/?/, "");

// AREDL's paginator buttons (Paginator.js): the base, then outline or filled
export const PAGER_BASE = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg";
export const PAGER_SIZE = "clamp-[rounded-sm-md-clamp] clamp-[h-8-9-clamp] clamp-[px-2.5-3-clamp] clamp-[text-xs-sm-clamp]";
export const PAGER_OUTLINE = "border border-input bg-background hover:bg-accent hover:text-primary-foreground";
export const PAGER_ON = "bg-primary text-primary-foreground hover:bg-accent";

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
