// AREDL's Radix ScrollArea scroll bar, added to every ".scroll-area" on the site: a 10px track
// ("bg-background-lighttransparent") with a rounded thumb in the theme colour ("bg-primary rounded-full w-2.5"),
// shown while the pointer is over the area (Radix type "hover", hidden 100ms after leaving), only when it can scroll.
// The thumb can be dragged, and clicking the track jumps there, like Radix.
const DONE = "sb";

function attach(view: HTMLElement) {
  if (view.dataset[DONE]) return;
  view.dataset[DONE] = "1";
  const root = view.parentElement;
  if (!root) return;
  if (getComputedStyle(root).position === "static") root.style.position = "relative";

  const bar = document.createElement("div");
  bar.setAttribute("data-orientation", "vertical");
  bar.setAttribute("data-state", "hidden");
  bar.className = "bg-background-lighttransparent transition-colors h-full w-2.5 flex touch-none select-none";
  Object.assign(bar.style, { position: "absolute", top: "0", right: "0", bottom: "0", zIndex: "5", display: "none" });
  const thumb = document.createElement("div");
  thumb.setAttribute("data-state", "visible");
  thumb.className = "bg-primary rounded-full transition-colors w-2.5";
  Object.assign(thumb.style, { position: "relative", width: "10px" });
  bar.appendChild(thumb);
  root.appendChild(bar);

  let hover = false, drag: { y: number; top: number } | null = null, hideT = 0;
  const can = () => view.scrollHeight > view.clientHeight + 1;
  const place = () => {
    if (!can()) { bar.style.display = "none"; return; }
    const H = bar.clientHeight || view.clientHeight, ratio = view.clientHeight / view.scrollHeight;
    const th = Math.max(18, H * ratio), max = view.scrollHeight - view.clientHeight;
    thumb.style.height = th + "px";
    thumb.style.transform = `translate3d(0, ${max ? (view.scrollTop / max) * (H - th) : 0}px, 0)`;
  };
  const show = (on: boolean) => {
    clearTimeout(hideT);
    if (on && can()) { bar.style.display = "flex"; bar.setAttribute("data-state", "visible"); place(); }
    else if (!drag) hideT = window.setTimeout(() => { bar.style.display = "none"; bar.setAttribute("data-state", "hidden"); }, 100);
  };
  root.addEventListener("pointerenter", () => { hover = true; show(true); });
  root.addEventListener("pointerleave", () => { hover = false; show(false); });
  view.addEventListener("scroll", place, { passive: true });
  new ResizeObserver(() => { place(); if (hover) show(true); }).observe(view);
  if (view.firstElementChild) new ResizeObserver(() => { place(); if (hover) show(true); }).observe(view.firstElementChild);

  const toScroll = (dy: number) => { const H = bar.clientHeight, th = thumb.offsetHeight, max = view.scrollHeight - view.clientHeight; return H - th > 0 ? (dy / (H - th)) * max : 0; };
  thumb.addEventListener("pointerdown", (e) => {
    e.preventDefault(); e.stopPropagation();
    drag = { y: e.clientY, top: view.scrollTop };
    thumb.setPointerCapture(e.pointerId);
  });
  thumb.addEventListener("pointermove", (e) => { if (drag) view.scrollTop = drag.top + toScroll(e.clientY - drag.y); });
  const end = () => { drag = null; if (!hover) show(false); };
  thumb.addEventListener("pointerup", end);
  thumb.addEventListener("pointercancel", end);
  bar.addEventListener("pointerdown", (e) => {
    if (e.target !== bar) return;
    const r = bar.getBoundingClientRect(), th = thumb.offsetHeight;
    view.scrollTop = toScroll(e.clientY - r.top - th / 2);
  });
}

export function startScrollbars() {
  const scan = () => document.querySelectorAll<HTMLElement>(".scroll-area").forEach(attach);
  scan();
  let queued = false;
  const mo = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; scan(); }); } });
  mo.observe(document.body, { childList: true, subtree: true });
  return () => mo.disconnect();
}
