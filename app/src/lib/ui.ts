// AREDL's button classes (shadcn button variants), copied as they appear on aredl.net.
export const btn =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2";
export const navLink =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md ring-offset-background transition-all focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg hover:bg-accent hover:text-primary-foreground focus:ring-primary h-10 px-4 py-2 text-lg font-semibold text-secondary-light";
export const navActive =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md ring-offset-background transition-all focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg focus:ring-primary h-10 px-4 py-2 text-lg font-semibold text-primary-foreground bg-primary hover:bg-primary hover:text-primary-foreground active";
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
