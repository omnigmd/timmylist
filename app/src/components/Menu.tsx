// AREDL's dropdown menus (index.js on aredl.net): the Radix menu panel, its items, radio items and separators,
// with AREDL's exact classes. Opens on click, closes on outside click / Escape / choosing an item.
import { useState, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { Check, Circle } from "lucide-react";
import { cn } from "../lib/cn";

export const MENU_CONTENT =
  "z-50 min-w-32 overflow-hidden border p-1 text-popover-foreground shadow-xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 rounded-xl font-medium bg-background-light";
const MENU_ITEM =
  "relative flex text-secondary-light cursor-pointer select-none items-center rounded-sm m-2 px-2 py-1.5 text-lg outline-none transition-colors focus:bg-primary focus:text-primary-foreground hover:bg-primary hover:text-primary-foreground data-highlighted:bg-primary data-highlighted:text-primary-foreground data-disabled:pointer-events-none data-disabled:opacity-50";
export const MENU_RADIO =
  "relative flex select-none items-center rounded-sm py-1.5 pl-8 pr-2 outline-none transition-colors focus:bg-muted focus:text-foreground text-secondary-light hover:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50 text-lg cursor-pointer";
// the CHALLENGES/GAMES panel (navigation menu content)
export const NAV_CONTENT =
  "absolute top-full right-0 mt-2 w-max rounded-xl shadow-md font-medium bg-background-light p-2 data-[motion^=from-]:animate-in data-[motion^=to-]:animate-out data-[motion^=from-]:fade-in data-[motion^=to-]:fade-out data-[motion=from-end]:slide-in-from-right-2 data-[motion=from-start]:slide-in-from-left-2 data-[motion=to-end]:slide-out-to-right-2 data-[motion=to-start]:slide-out-to-left-2 min-w-55 flex flex-col border";

// AREDL's Radix DropdownMenu: a trigger plus the menu panel under it (sideOffset 4). Radix handles the opening and
// closing animation, arrow keys, typing to jump to an item, flipping near the screen edge and giving focus back.
// trigger(open): the element that opens it. open / onOpenChange: only for a menu whose page needs to know when it is open.
export function Dropdown({ trigger, children, align = "end", className, label, open: given, onOpenChange, preventCloseAutoFocus }: { trigger: (open: boolean) => ReactNode; children: ReactNode | ((close: () => void) => ReactNode); align?: "start" | "end"; className?: string; label?: string; open?: boolean; onOpenChange?: (open: boolean) => void; preventCloseAutoFocus?: boolean }) {
  const [own, setOwn] = useState(false), [open, setOpen] = given !== undefined && onOpenChange ? [given, onOpenChange] : [own, setOwn];
  const close = () => setOpen(false);
  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenu.Trigger asChild>{trigger(open)}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align={align} sideOffset={4} aria-label={label} onCloseAutoFocus={preventCloseAutoFocus ? (e) => e.preventDefault() : undefined} className={cn(MENU_CONTENT, className)}>
          {typeof children === "function" ? children(close) : children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
// a menu item (Radix: highlighted with the arrow keys, closes the menu when chosen). asChild lets a Link be the item.
export function MenuItem({ className, onSelect, children, asChild }: { className?: string; onSelect?: () => void; children: ReactNode; asChild?: boolean }) {
  return <DropdownMenu.Item className={cn(MENU_ITEM, className)} onSelect={onSelect} asChild={asChild}>{children}</DropdownMenu.Item>;
}
export function MenuSep({ className }: { className?: string }) {
  return <DropdownMenu.Separator className={cn("-mx-1 my-1 h-px bg-muted", className)} />;
}
export function MenuLabel({ children }: { children: ReactNode }) {
  return <DropdownMenu.Label className="px-2 py-1.5 text-sm font-semibold">{children}</DropdownMenu.Label>;
}
// AREDL's radio items with a dot on the chosen one
export function MenuRadios({ value, onChange, options, className = MENU_RADIO }: { value: string; onChange: (v: string) => void; options: { value: string; label: ReactNode }[]; className?: string }) {
  return (
    <DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
      {options.map((o) => (
        <DropdownMenu.RadioItem key={o.value} value={o.value} className={className}>
          <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center"><DropdownMenu.ItemIndicator><Circle className="h-2 w-2 fill-current" /></DropdownMenu.ItemIndicator></span>
          {o.label}
        </DropdownMenu.RadioItem>
      ))}
    </DropdownMenu.RadioGroup>
  );
}

const MENU_CHECK =
  "relative flex select-none items-center rounded-sm py-1.5 pl-8 pr-2 outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 text-lg cursor-pointer";
/** items that can be ticked on and off; the menu stays open */
export function MenuChecks({ value, onChange, options }: { value: string[]; onChange: (v: string[]) => void; options: { value: string; label: ReactNode }[] }) {
  return (
    <>
      {options.map((o) => (
        <DropdownMenu.CheckboxItem key={o.value} checked={value.includes(o.value)} onSelect={(e) => e.preventDefault()} onCheckedChange={() => onChange(value.includes(o.value) ? value.filter((v) => v !== o.value) : [...value, o.value])} className={MENU_CHECK}>
          <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center"><DropdownMenu.ItemIndicator><Check className="h-4 w-4" /></DropdownMenu.ItemIndicator></span>
          {o.label}
        </DropdownMenu.CheckboxItem>
      ))}
    </>
  );
}
