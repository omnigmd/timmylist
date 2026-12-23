// AREDL's dropdown menus (index.js on aredl.net): the Radix menu panel, its items, radio items and separators,
// with AREDL's exact classes. Opens on click, closes on outside click / Escape / choosing an item.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Circle } from "lucide-react";
import clsx from "clsx";

export const MENU_CONTENT =
  "z-50 min-w-32 overflow-hidden border p-1 text-popover-foreground shadow-xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 rounded-xl font-medium bg-background-light";
export const MENU_ITEM =
  "relative flex text-secondary-light cursor-pointer select-none items-center rounded-sm m-2 px-2 py-1.5 text-lg outline-none transition-colors focus:bg-primary focus:text-primary-foreground hover:bg-primary hover:text-primary-foreground data-highlighted:bg-primary data-highlighted:text-primary-foreground data-disabled:pointer-events-none data-disabled:opacity-50";
export const MENU_RADIO =
  "relative flex select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none transition-colors focus:bg-muted focus:text-foreground text-secondary-light hover:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50 cursor-pointer";
export const MENU_SEPARATOR = "shrink-0 bg-border h-0.5 w-full my-px";
// the CHALLENGES/GAMES panel (navigation menu content) and its links
export const NAV_CONTENT =
  "absolute top-full right-0 mt-2 w-max rounded-xl shadow-md font-medium bg-background-light p-2 data-[motion^=from-]:animate-in data-[motion^=to-]:animate-out data-[motion^=from-]:fade-in data-[motion^=to-]:fade-out data-[motion=from-end]:slide-in-from-right-2 data-[motion=from-start]:slide-in-from-left-2 data-[motion=to-end]:slide-out-to-right-2 data-[motion=to-start]:slide-out-to-left-2 min-w-55 flex flex-col border z-50";
export const NAV_ITEM =
  "inline-flex cursor-pointer items-center whitespace-nowrap rounded-md ring-offset-background transition-all focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg hover:bg-accent hover:text-primary-foreground focus:ring-primary h-10 px-4 py-2 justify-start text-lg font-semibold text-secondary-light";

export function useDismiss<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open, close]);
  return ref;
}

// A trigger plus AREDL's menu panel under it (sideOffset 4). align "end" lines the panel's right edge up with the trigger.
export function Dropdown({ trigger, children, align = "end", className, wrapClass, label }: { trigger: (open: boolean, toggle: () => void) => ReactNode; children: ReactNode | ((close: () => void) => ReactNode); align?: "start" | "end"; className?: string; wrapClass?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className={clsx("relative", wrapClass)}>
      {trigger(open, () => setOpen((o) => !o))}
      {open && (
        <div role="menu" aria-label={label} data-state="open" data-side="bottom" className={clsx(MENU_CONTENT, "absolute top-full mt-1", align === "end" ? "right-0" : "left-0", className)}>
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}

// AREDL's radio-item select (used for Device / Mod Menu / filters): the field shows the choice, the menu lists the options with a dot on the chosen one.
export function MenuSelect({ id, value, options, placeholder, onChange, fieldClass, panelClass }: { id?: string; value: string; options: { value: string; label: string }[]; placeholder: string; onChange: (v: string) => void; fieldClass: string; panelClass?: string }) {
  const cur = options.find((o) => o.value === value);
  return (
    <Dropdown
      align="start"
      className={panelClass}
      trigger={(open, toggle) => (
        <button type="button" className="focus:outline-none" aria-haspopup="menu" aria-expanded={open} data-state={open ? "open" : "closed"} onClick={toggle}>
          <div id={id} className={clsx(fieldClass, !cur && "text-secondary-light")}>{children(cur ? cur.label : placeholder)}</div>
        </button>
      )}
    >
      {(close) => options.map((o) => (
        <div key={o.value} role="menuitemradio" aria-checked={o.value === value} tabIndex={-1} data-state={o.value === value ? "checked" : "unchecked"} className={MENU_RADIO} onClick={() => { onChange(o.value); close(); }}>
          <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">{o.value === value && <Circle className="h-2 w-2 fill-current" />}</span>
          {o.label}
        </div>
      ))}
    </Dropdown>
  );
}
function children(label: string) {
  return (
    <>
      {label}
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-chevron-down min-h-5 min-w-5 max-h-5 max-w-5 transition-all text-primary" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </>
  );
}
