// AREDL's settings windows (the funnel on the list, leaderboard and packs pages), copied from aredl.net:
// the dialog, its radio buttons, checkboxes, switches and the Apply / Cancel / Reset all buttons.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, CircleQuestionMark, X } from "lucide-react";
import clsx from "clsx";

const BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg";
export const BTN_PRIMARY = BTN + " bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2";
export const BTN_SECONDARY = BTN + " bg-secondary text-secondary-foreground hover:text-primary-foreground h-10 px-4 py-2";
export const BTN_DESTRUCTIVE = BTN + " bg-destructive text-destructive-foreground h-10 px-4 py-2";
export const BTN_OUTLINE = BTN + " border border-input bg-background hover:bg-accent hover:text-primary-foreground h-10 px-4 py-2";
export const H3 = "text-xl font-semibold mb-2";

export function Dialog({ title, sub, onClose, children, footer, padded, width = "w-[90vw]" }: { title: string; sub?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; padded?: boolean; width?: string }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      <div className="fixed inset-0 z-50 bg-black/80" data-state="open" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} data-state="open" className={clsx("fixed left-[50%] top-[50%] z-50 flex min-h-0 flex-col max-w-[90vw] lg:max-w-[80vw]", width, " translate-x-[-50%] translate-y-[-50%] gap-4 overflow-hidden bg-background-semilight shadow-lg duration-200 sm:rounded-lg max-h-[90vh] text-left", padded ? "p-8" : "py-6")}>
        <div className="mx-4 pr-2 flex min-h-0 flex-1 flex-col overflow-hidden ">
          <div className="relative flex flex-col overflow-hidden min-h-0 flex-1">
            <div className="scroll-area min-h-0 flex-1 px-3 w-full">
              <div className="flex flex-col space-y-1.5 text-center sm:text-left">
                <h2 className="mb-1 text-secondary-foreground text-2xl font-semibold leading-none tracking-tight">{title}</h2>
                {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
              </div>
              {children}
              {footer && <div className="flex flex-col-reverse py-2 gap-2 lg:flex-row lg:justify-end mb-1">{footer}</div>}
            </div>
          </div>
        </div>
        <button type="button" onClick={onClose} className="cursor-pointer absolute right-3 top-3 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none">
          <X className="h-6 w-6" />
          <span className="sr-only">Close</span>
        </button>
      </div>
    </>,
    document.body,
  );
}

export function Radio({ checked, onChange, label, labelClass = "text-sm" }: { checked: boolean; onChange: () => void; label: string; labelClass?: string }) {
  return (
    <div className="flex items-center space-x-2">
      <button type="button" role="radio" aria-checked={checked} data-state={checked ? "checked" : "unchecked"} onClick={onChange} className="relative flex h-5 w-5 items-center justify-center rounded-full border border-secondary-foreground bg-background focus:outline-none focus:ring-primary focus:ring-1 disabled:cursor-not-allowed disabled:opacity-50">
        {checked && <span data-state="checked" className="absolute inset-0 flex items-center justify-center rounded-full"><div className="h-2.5 w-2.5 rounded-full bg-primary" /></span>}
      </button>
      <label className={clsx(labelClass, "cursor-pointer")} onClick={onChange}>{label}</label>
    </div>
  );
}

export function CheckBox({ checked, onChange, label, className, labelClass }: { checked: boolean; onChange: (v: boolean) => void; label: string; className?: string; labelClass?: string }) {
  return (
    <div className={clsx("flex items-center gap-2", className)}>
      <button type="button" role="checkbox" aria-checked={checked} data-state={checked ? "checked" : "unchecked"} onClick={() => onChange(!checked)} className="peer h-4 w-4 cursor-pointer shrink-0 rounded-sm border border-secondary-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground">
        {checked && <span className="flex items-center justify-center text-current"><Check className="h-4 w-4" /></span>}
      </button>
      <label className={clsx("cursor-pointer", labelClass)} onClick={() => onChange(!checked)}>{label}</label>
    </div>
  );
}

export function SwitchRow({ checked, onChange, label, help, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; help?: string; id?: string }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" role="switch" aria-checked={checked} data-state={checked ? "checked" : "unchecked"} onClick={() => onChange(!checked)} className="peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-background-light transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary-light data-[state=unchecked]:bg-background-lighttransparent">
        <span data-state={checked ? "checked" : "unchecked"} className="pointer-events-none block h-5 w-5 rounded-full bg-primary shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0" />
      </button>
      <label htmlFor={id} className="clamp-[text-sm-lg-clamp] cursor-pointer" onClick={() => onChange(!checked)}>{label}</label>
      {help && <Help text={help} />}
    </div>
  );
}

// AREDL's Radix tooltip: black box, small bold text, drawn on top of the page next to its trigger
export function Tip({ text, side = "bottom", children }: { text: string; side?: "top" | "bottom" | "left" | "right"; children: ReactNode }) {
  const [at, setAt] = useState<DOMRect | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const show = () => { const r = ref.current?.getBoundingClientRect(); if (r) setAt(r); };
  const pos = !at ? {} : side === "top" ? { left: at.left + at.width / 2, top: at.top - 4, transform: "translate(-50%,-100%)" } : side === "left" ? { left: at.left - 4, top: at.top + at.height / 2, transform: "translate(-100%,-50%)" } : side === "right" ? { left: at.right + 4, top: at.top + at.height / 2, transform: "translate(0,-50%)" } : { left: at.left + at.width / 2, top: at.bottom + 4, transform: "translate(-50%,0)" };
  return (
    <span ref={ref} className="contents" onMouseEnter={show} onMouseLeave={() => setAt(null)} onFocus={show} onBlur={() => setAt(null)}>
      {children}
      {at && typeof document !== "undefined" && createPortal(
        <div style={{ position: "fixed", zIndex: 70, minWidth: "max-content", ...pos }}>
          <div role="tooltip" data-state="delayed-open" data-side={side} className="z-50 overflow-hidden rounded-md border px-2 py-1.5 text-sm shadow-md animate-in fade-in-0 zoom-in-95 bg-black text-white max-w-xs whitespace-normal">
            <p className="text-xs font-semibold">{text}</p>
          </div>
        </div>,
        document.body,
      )}
    </span>
  );
}
export function Help({ text }: { text: string }) {
  return (
    <Tip text={text}>
      <button type="button" data-state="closed" className="inline-flex size-6 shrink-0 cursor-help items-center justify-center rounded text-secondary-light hover:text-secondary-foreground">
        <CircleQuestionMark />
      </button>
    </Tip>
  );
}

// AREDL's ConfirmModal: a title, a question, Cancel and Confirm
export function Confirm({ title = "Confirm", text = "Are you sure you want to perform this action?", button = "Confirm", destructive, onConfirm, onClose }: { title?: string; text?: string; button?: string; destructive?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog title={title} sub={text} onClose={onClose} width=""
      footer={<><button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button><button type="button" className={destructive ? BTN_DESTRUCTIVE : BTN_PRIMARY} onClick={() => { onConfirm(); onClose(); }}>{button}</button></>}>
      {null}
    </Dialog>
  );
}

// the A→Z arrow next to "Sort Type" flips the order
export function SortArrow({ desc, onClick }: { desc: boolean; onClick: () => void }) {
  return (
    <svg onClick={onClick} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-arrow-down-az inline text-secondary-light hover:text-secondary-foreground cursor-pointer transition-colors ml-1" aria-label={desc ? "Descending" : "Ascending"} role="button">
      {desc ? (<><path d="m3 16 4 4 4-4" /><path d="M7 4v16" /><path d="M15 4h5l-5 6h5" /><path d="M15 20v-3.5a2.5 2.5 0 0 1 5 0V20" /><path d="M20 18h-5" /></>) : (<><path d="m3 16 4 4 4-4" /><path d="M7 20V4" /><path d="M20 8h-5" /><path d="M15 10V6.5a2.5 2.5 0 0 1 5 0V10" /><path d="M15 14h5l-5 6h5" /></>)}
    </svg>
  );
}
