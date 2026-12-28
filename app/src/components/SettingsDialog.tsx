// AREDL's dialogs and form controls, built on the same Radix UI parts AREDL uses (Dialog, RadioGroup, Checkbox,
// Switch, Tooltip, ScrollArea) with AREDL's exact classes, so they open, close, animate, trap focus and work from the
// keyboard like on aredl.net.
import { createContext, useContext, useState, type ReactNode } from "react";
import { Checkbox as RCheckbox, Dialog as RDialog, RadioGroup, Switch, Tooltip } from "radix-ui";
import { ArrowDownAZ, ArrowUpZA, Check, CircleQuestionMark, X } from "lucide-react";
import { cn } from "../lib/cn";
import { ScrollArea } from "./ui/scroll";

const BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg";
export const BTN_PRIMARY = BTN + " bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2";
export const BTN_SECONDARY = BTN + " bg-secondary text-secondary-foreground hover:text-primary-foreground h-10 px-4 py-2";
export const BTN_DESTRUCTIVE = BTN + " bg-destructive text-destructive-foreground h-10 px-4 py-2";
export const BTN_OUTLINE = BTN + " border border-input bg-background hover:bg-accent hover:text-primary-foreground h-10 px-4 py-2";
export const BTN_GHOST = BTN.replace("focus:ring-secondary", "focus:ring-primary") + " hover:bg-accent hover:text-primary-foreground h-10 px-4 py-2";
export const H3 = "text-xl font-semibold mb-2";

const OVERLAY = "fixed inset-0 z-50 bg-black/80  data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0";
const CONTENT = "fixed left-[50%] top-[50%] z-50 flex min-h-0 flex-col w-[90vw] max-w-[90vw] lg:max-w-[80vw] translate-x-[-50%] translate-y-[-50%] gap-4 overflow-hidden bg-background-semilight py-6 px-2-6-clamp shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:rounded-lg max-h-[90vh]";

// Lets anything inside a dialog close it with the closing animation (the parent unmounts it once the animation ends).
const CloseCtx = createContext<() => void>(() => {});
export const useDialogClose = () => useContext(CloseCtx);

/** AREDL's dialog: header, content and footer scroll together; with `noScroll` (its "disableDialogScroll") the content brings its own scrolling part */
export function Dialog({ title, sub, subClass, onClose, children, footer, className, titleClass, footerClass, style, focusSelf, top, headClass, inner, noScroll, bare }: { title: string; sub?: ReactNode; subClass?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; className?: string; titleClass?: string; footerClass?: string; style?: React.CSSProperties; focusSelf?: boolean; top?: ReactNode; headClass?: string; inner?: string; noScroll?: boolean; /** no box around the title and text (AREDL's Edit Submission window) */ bare?: boolean }) {
  const [open, setOpen] = useState(true);
  const close = () => { setOpen(false); setTimeout(onClose, 190); };
  const head = (
    <>
      {top}
      <RDialog.Title className={cn("mb-1 text-secondary-foreground text-2xl font-semibold leading-none tracking-tight", titleClass)}>{title}</RDialog.Title>
      {sub && <RDialog.Description className={cn("text-sm text-muted-foreground", subClass)}>{sub}</RDialog.Description>}
    </>
  );
  const body = (
    <>
      {bare ? head : <div className={cn("flex flex-col space-y-1.5 text-center sm:text-left", headClass)}>{head}</div>}
      {children}
      {footer && <div className={cn("flex flex-col-reverse py-2 gap-2 lg:flex-row lg:justify-end", footerClass)}>{footer}</div>}
    </>
  );
  return (
    <RDialog.Root open={open} onOpenChange={(v) => { if (!v) close(); }}>
      <RDialog.Portal>
        <RDialog.Overlay className={OVERLAY} />
        <RDialog.Content style={style} {...(sub ? {} : { "aria-describedby": undefined })} onOpenAutoFocus={focusSelf ? (e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); } : undefined} className={cn(CONTENT, className)}>
          <CloseCtx.Provider value={close}>
            <div className={cn("mx-4 pr-2 flex min-h-0 flex-1 flex-col overflow-hidden", inner)}>
              {noScroll ? body : <ScrollArea className="flex-1">{body}</ScrollArea>}
            </div>
            <RDialog.Close className="cursor-pointer absolute right-3 top-3 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
              <X className="h-6 w-6" />
              <span className="sr-only">Close</span>
            </RDialog.Close>
          </CloseCtx.Provider>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

// a footer button that closes the dialog (with its animation) after doing its job
export function CloseButton({ className, onClick, children }: { className: string; onClick?: () => void; children: ReactNode }) {
  const close = useDialogClose();
  return <button type="button" className={className} onClick={() => { onClick?.(); close(); }}>{children}</button>;
}

const RADIO = "relative flex h-5 w-5 items-center justify-center rounded-full border border-secondary-foreground bg-background focus:outline-none focus:ring-primary focus:ring-1 disabled:cursor-not-allowed disabled:opacity-50";
// AREDL's radio group: arrow keys move between the choices, like Radix
export function Radios<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; className?: string }) {
  return (
    <RadioGroup.Root value={value} onValueChange={(v) => onChange(v as T)} className={cn("flex flex-col gap-2", className)}>
      {options.map(([k, l], i) => (
        <div key={k} className="flex items-center space-x-2">
          <RadioGroup.Item value={k} id={k} className={cn(RADIO, i === 0 && "clamp-[text-sm-lg-clamp]")}>
            <RadioGroup.Indicator className="absolute inset-0 flex items-center justify-center rounded-full"><div className="h-2.5 w-2.5 rounded-full bg-primary" /></RadioGroup.Indicator>
          </RadioGroup.Item>
          <label htmlFor={k} className="text-sm">{l}</label>
        </div>
      ))}
    </RadioGroup.Root>
  );
}

export const CHECK = "peer h-4 w-4 cursor-pointer shrink-0 rounded-sm border border-secondary-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground";
// AREDL's Radix checkbox (just the box)
export function Box({ on, onClick, id, className, label, disabled }: { on: boolean; onClick?: () => void; id?: string; className?: string; label?: string; disabled?: boolean }) {
  return (
    <RCheckbox.Root id={id} checked={on} disabled={disabled} onCheckedChange={onClick} aria-label={label} className={cn(CHECK, className)}>
      <RCheckbox.Indicator className="flex items-center justify-center text-current"><Check className="h-4 w-4" /></RCheckbox.Indicator>
    </RCheckbox.Root>
  );
}
let uid = 0;
export function CheckBox({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  const [own] = useState(() => id || "cb" + ++uid);
  return (
    <div className="flex items-center gap-2">
      <Box id={own} on={checked} onClick={() => onChange(!checked)} />
      <label htmlFor={own}>{label}</label>
    </div>
  );
}

export const SWITCH = "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-background-light transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary-light data-[state=unchecked]:bg-background-lighttransparent";
export const SWITCH_THUMB = "pointer-events-none block h-5 w-5 rounded-full bg-primary shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0";
// AREDL's Radix switch
export function Toggle({ id, checked, onChange, disabled }: { id?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return <Switch.Root id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} className={SWITCH}><Switch.Thumb className={SWITCH_THUMB} /></Switch.Root>;
}
export function SwitchRow({ checked, onChange, label, help, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; help?: string; id?: string }) {
  return (
    <div className="flex items-center gap-2">
      <Toggle id={id} checked={checked} onChange={onChange} />
      <label htmlFor={id} className="clamp-[text-sm-lg-clamp]">{label}</label>
      {help && <Help text={help} />}
    </div>
  );
}

// AREDL's Radix tooltip: opens after hovering for a moment, black box with small bold text, flips if it would leave the screen
export function Tip({ text, side = "bottom", children }: { text: string; side?: "top" | "bottom" | "left" | "right"; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side={side} sideOffset={4} className="z-50 overflow-hidden rounded-md border px-2 py-1.5 text-sm shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 bg-black text-white">
          <p className="text-xs font-semibold">{text}</p>
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export function TipProvider({ children }: { children: ReactNode }) {
  return <Tooltip.Provider delayDuration={150}>{children}</Tooltip.Provider>;
}
export function Help({ text }: { text: string }) {
  return (
    <Tip text={text} side="right">
      <button type="button" aria-label="More information" className="inline-flex size-6 shrink-0 cursor-help items-center justify-center rounded text-secondary-light hover:text-secondary-foreground">
        <CircleQuestionMark size={16} aria-hidden="true" />
      </button>
    </Tip>
  );
}

// AREDL's ConfirmModal: a title, a question, Cancel and Confirm
export function Confirm({ title = "Confirm", text = "Are you sure you want to perform this action?", button = "Confirm", destructive, onConfirm, onClose }: { title?: string; text?: string; button?: string; destructive?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog title={title} sub={text} onClose={onClose}
      footer={<><CloseButton className={BTN_SECONDARY}>Cancel</CloseButton><CloseButton className={destructive ? BTN_DESTRUCTIVE : BTN_PRIMARY} onClick={onConfirm}>{button}</CloseButton></>}>
      {null}
    </Dialog>
  );
}

// the A→Z arrow next to "Sort Type" flips the order
export function SortArrow({ desc, onClick }: { desc: boolean; onClick: () => void }) {
  const Icon = desc ? ArrowUpZA : ArrowDownAZ;
  return <Icon role="button" aria-label={desc ? "Descending" : "Ascending"} className="inline text-secondary-light hover:text-secondary-foreground cursor-pointer transition-colors" onClick={onClick} />;
}
