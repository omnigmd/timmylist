// AREDL's form kit with the fields only its staff pages use: players, clans, roles, permissions, statuses, dates, time zones,
// sliders, tick boxes and colours. The other fields (text, links, levels ...) are the ones every form of the site has.
import { useState, type ReactNode } from "react";
import { createFormHook } from "@tanstack/react-form";
import { Slider } from "radix-ui";
import { cn } from "../../lib/cn";
import { type Level } from "../../lib/api";
import type { Mode } from "../../lib/url";
import { PERMISSIONS, SUB_STATUSES, zones, type ClanRef, type LevelTag, type Role, type StaffUser, type SubStatus } from "../../lib/staff";
import { Dropdown, MENU_RADIO, MenuChecks, MenuRadios } from "../Menu";
import { Picker } from "../Picker";
import { Box, Dialog } from "../SettingsDialog";
import { Input } from "../ui/input";
import { DISABLED, FIELDS, FieldWrapper, InteractableDataWrapper, SubscribeButton, fieldContext, formContext, press, useFieldContext, useFieldsDisabled, type InputProps, type WrapperProps } from "../useAppForm";
import { AccountTag, LevelTagTags, LevelTags, PermissionTags, RoleTags, StatusTag, UserTags, ZoneTags, type ChipProps } from "./chips";
import { ClanSelector, LevelTagSelector, PermissionSelector, RoleSelector, UserSelector, ZoneSelector } from "./Select";
import { levelPrefix } from "../../lib/api";

function CheckboxField({ switchLabel, disabled: off, ...wrapper }: WrapperProps & { switchLabel?: ReactNode; disabled?: boolean }) {
  const field = useFieldContext<boolean | null>(), disabled = useFieldsDisabled() || off;
  return (
    <FieldWrapper {...wrapper}>
      <div className="flex gap-2 py-2 items-center">
        <Box disabled={disabled} className={cn(disabled && DISABLED)} id={field.name} on={field.state.value === true} onClick={() => field.handleChange(field.state.value !== true)} />
        {switchLabel && <label htmlFor={field.name}>{switchLabel}</label>}
      </div>
    </FieldWrapper>
  );
}

function DateTimeField({ placeholder, classname, forceDisabled, ...wrapper }: InputProps & { forceDisabled?: boolean }) {
  // the box shows and takes your own time, the form keeps milliseconds
  const field = useFieldContext<number | null>(), disabled = useFieldsDisabled() || forceDisabled, t = field.state.value;
  const local = t ? new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
  return (
    <FieldWrapper {...wrapper}>
      <Input className={cn("w-fit field-sizing-content max-w-lg", disabled ? "cursor-not-allowed" : "cursor-text", classname)} id={field.name} placeholder={placeholder} required={wrapper.required} type="datetime-local" value={local} onChange={(e) => field.handleChange(e.target.value ? new Date(e.target.value).getTime() || null : null)} disabled={disabled} />
    </FieldWrapper>
  );
}
function DateField({ placeholder, classname, forceDisabled, ...wrapper }: InputProps & { forceDisabled?: boolean }) {
  const field = useFieldContext<string | null>(), disabled = useFieldsDisabled() || forceDisabled;
  return (
    <FieldWrapper {...wrapper}>
      <Input className={cn("w-fit field-sizing-content max-w-lg", disabled ? "cursor-not-allowed" : "cursor-text", classname)} id={field.name} placeholder={placeholder} required={wrapper.required} type="date" value={field.state.value ?? ""} onChange={(e) => field.handleChange(e.target.value || null)} disabled={disabled} />
    </FieldWrapper>
  );
}

function SliderField({ min = 0, max = 100, step = 1, unit = "", disabled: off, ...wrapper }: WrapperProps & { min?: number; max?: number; step?: number; unit?: string; disabled?: boolean }) {
  const field = useFieldContext<number>(), disabled = useFieldsDisabled() || off;
  return (
    <FieldWrapper {...wrapper}>
      <div className="flex items-center gap-4 py-2">
        <Slider.Root id={field.name} min={min} max={max} step={step} value={[field.state.value]} onValueChange={([v]) => field.handleChange(v)} onBlur={field.handleBlur} disabled={disabled} className={cn("relative flex w-full touch-none select-none items-center cursor-pointer data-disabled:cursor-not-allowed data-disabled:opacity-50 data-[orientation=vertical]:h-full data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col")}>
          <Slider.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-background-light data-[orientation=vertical]:h-full data-[orientation=vertical]:w-2"><Slider.Range className="absolute h-full bg-primary data-[orientation=vertical]:w-full" /></Slider.Track>
          <Slider.Thumb aria-label={typeof wrapper.label === "string" ? wrapper.label : undefined} className="block size-5 shrink-0 rounded-full border-2 border-primary bg-background-light shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" />
        </Slider.Root>
        <span className="text-right tabular-nums min-w-12">{field.state.value}{unit}</span>
      </div>
    </FieldWrapper>
  );
}

/** a menu whose choices are drawn as status labels */
function TagMenu({ classname, value, options, onChange, children, forceDisabled, allowNull, placeholder }: { classname: string; value: string; options: { value: string; tag: ReactNode }[]; onChange: (v: string) => void; children: ReactNode; forceDisabled?: boolean; allowNull?: boolean; placeholder?: string }) {
  const field = useFieldContext(), disabled = useFieldsDisabled() || forceDisabled;
  return (
    <Dropdown align="start" trigger={(open) => (
      <button type="button" disabled={disabled} className="focus:outline-none">
        <InteractableDataWrapper id={field.name} disabled={disabled} open={open} className={cn(classname, disabled && DISABLED)}>{children}</InteractableDataWrapper>
      </button>
    )}>
      <MenuRadios value={value} onChange={onChange} className={MENU_RADIO} options={[...(allowNull ? [{ value: "", label: placeholder || "None" }] : []), ...options.map((o) => ({ value: o.value, label: o.tag }))]} />
    </Dropdown>
  );
}
function SubmissionStatusField({ placeholder, classname, allowNull = false, only, ...wrapper }: InputProps & { allowNull?: boolean; /** these statuses instead of all of them */ only?: SubStatus[] }) {
  const field = useFieldContext<SubStatus | null>(), value = field.state.value;
  return (
    <FieldWrapper {...wrapper}>
      <TagMenu classname={cn("bg-transparent hover:bg-transparent p-2 pl-0 w-fit", value ? "text-secondary-foreground" : "text-secondary-light", classname)} value={value || ""} allowNull={allowNull} placeholder={placeholder}
        options={(only || SUB_STATUSES).map((x) => ({ value: x, tag: <StatusTag item={x} /> }))} onChange={(v) => field.handleChange((v || null) as SubStatus | null)}>
        {value ? <StatusTag item={value} /> : placeholder}
      </TagMenu>
    </FieldWrapper>
  );
}
function AccountStatusField({ placeholder, classname, allowNull = false, forceDisabled, showDataWrapperStyling, only, ...wrapper }: InputProps & { allowNull?: boolean; forceDisabled?: boolean; showDataWrapperStyling?: boolean; only?: number[] }) {
  const field = useFieldContext<number | null>(), value = field.state.value;
  return (
    <FieldWrapper {...wrapper}>
      <TagMenu classname={cn(!showDataWrapperStyling && "bg-transparent hover:bg-transparent pl-0 w-fit", value == null ? "text-secondary-light" : "text-secondary-foreground p-3", classname)} value={value == null ? "" : String(value)} allowNull={allowNull} placeholder={placeholder} forceDisabled={forceDisabled}
        options={(only || [0, 1, 2, 3]).map((x) => ({ value: String(x), tag: <AccountTag item={x} /> }))} onChange={(v) => field.handleChange(v === "" ? null : Number(v))}>
        {value === null ? placeholder : <AccountTag item={value} />}
      </TagMenu>
    </FieldWrapper>
  );
}

function DropdownMultipleField({ options, optionsDisplay, placeholder, classname, ...wrapper }: InputProps & { options: string[]; optionsDisplay?: string[] }) {
  const field = useFieldContext<string[] | null>(), disabled = useFieldsDisabled(), value = field.state.value ?? [], names = optionsDisplay ?? options, on = options.filter((o) => value.includes(o));
  return (
    <FieldWrapper {...wrapper}>
      <Dropdown align="start" trigger={(open) => (
        <button type="button" disabled={disabled} className="focus:outline-none"><InteractableDataWrapper id={field.name} disabled={disabled} open={open} className={cn(on.length ? "text-secondary-foreground" : "text-secondary-light", classname, disabled && DISABLED)}>{on.length ? on.map((o) => names[options.indexOf(o)]).join(", ") : placeholder}</InteractableDataWrapper></button>
      )}>
        <MenuChecks value={value} onChange={(v) => field.handleChange(v)} options={options.map((o, i) => ({ value: o, label: names[i] }))} />
      </Dropdown>
    </FieldWrapper>
  );
}
const LISTS: Mode[] = ["classic", "platformer"], LIST_NAMES = ["Classic", "Platformer"];
function ListField({ placeholder = "Select list", classname, allowNull = false, ...wrapper }: InputProps & { allowNull?: boolean }) {
  const field = useFieldContext<Mode | null>(), disabled = useFieldsDisabled(), value = field.state.value, at = LISTS.indexOf(value as Mode);
  return (
    <FieldWrapper {...wrapper}>
      <Dropdown align="start" trigger={(open) => (
        <button type="button" disabled={disabled} className="focus:outline-none">
          <InteractableDataWrapper id={field.name} disabled={disabled} open={open} className={cn(value ? "text-secondary-foreground" : "text-secondary-light", "w-fit", classname, disabled && DISABLED)}>{at >= 0 ? LIST_NAMES[at] : placeholder}</InteractableDataWrapper>
        </button>
      )}>
        <MenuRadios value={value ?? ""} onChange={(v) => field.handleChange((v || null) as Mode | null)} options={[...(allowNull ? [{ value: "", label: placeholder }] : []), ...LISTS.map((v, i) => ({ value: v, label: LIST_NAMES[i] }))]} />
      </Dropdown>
    </FieldWrapper>
  );
}

function UserField({ classname, forceDisabled, placeholder, tagOptions, onlyPlaceholder, onlyVerified, users, ...wrapper }: InputProps & { forceDisabled?: boolean; tagOptions?: { showFullName?: boolean }; onlyPlaceholder?: boolean; onlyVerified?: boolean; users?: StaffUser[] }) {
  const field = useFieldContext<StaffUser | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, value = field.state.value;
  return (
    <FieldWrapper {...wrapper}>
      <InteractableDataWrapper id={field.name} open={open} disabled={disabled} className={cn(value ? "text-secondary-foreground" : "text-secondary-light", classname, disabled && "opacity-50")} {...(disabled ? {} : press(() => setOpen(true)))}>
        {value?.name ?? placeholder ?? "None"}
      </InteractableDataWrapper>
      {open && <UserSelector single initial={value ? [value] : []} onClose={() => setOpen(false)} onSave={(l) => field.handleChange(l[0] ?? null)} onlyPlaceholder={onlyPlaceholder} onlyVerified={onlyVerified} showFullName={tagOptions?.showFullName} users={users} />}
    </FieldWrapper>
  );
}
function UsersField({ forceDisabled, tagOptions, onlyVerified, ...wrapper }: WrapperProps & { forceDisabled?: boolean; tagOptions?: ChipProps<StaffUser> & { showFullName?: boolean }; onlyVerified?: boolean }) {
  const field = useFieldContext<StaffUser[] | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, list = field.state.value ?? [];
  return (
    <FieldWrapper {...wrapper}>
      <UserTags {...tagOptions} items={list} editable={!disabled} onEdit={() => setOpen(true)} onRemove={disabled ? undefined : (u) => field.handleChange(list.filter((x) => x.name !== u.name))} />
      {open && <UserSelector initial={list} onClose={() => setOpen(false)} onSave={(l) => field.handleChange(l)} onlyVerified={onlyVerified} showFullName={tagOptions?.showFullName} />}
    </FieldWrapper>
  );
}
function ClanField({ classname, forceDisabled, placeholder, ...wrapper }: InputProps & { forceDisabled?: boolean }) {
  const field = useFieldContext<ClanRef | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, value = field.state.value;
  return (
    <FieldWrapper {...wrapper}>
      <InteractableDataWrapper id={field.name} open={open} disabled={disabled} className={cn(value ? "text-secondary-foreground" : "text-secondary-light", classname, disabled && "opacity-50")} {...(disabled ? {} : press(() => setOpen(true)))}>
        {value?.name ?? placeholder ?? "None"}
      </InteractableDataWrapper>
      {open && <ClanSelector single initial={value ? [value] : []} onClose={() => setOpen(false)} onSave={(l) => field.handleChange(l[0] ?? null)} />}
    </FieldWrapper>
  );
}
function RolesField({ options, forceDisabled, ...wrapper }: WrapperProps & { options?: ChipProps<Role>; forceDisabled?: boolean }) {
  const field = useFieldContext<Role[] | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, list = field.state.value ?? [];
  return (
    <FieldWrapper {...wrapper}>
      <RoleTags items={list} editable={!disabled} onEdit={() => setOpen(true)} {...options} />
      {open && <RoleSelector initial={list} onClose={() => setOpen(false)} onSave={(l) => field.handleChange(l)} />}
    </FieldWrapper>
  );
}
function RoleField({ classname, forceDisabled, except, ...wrapper }: InputProps & { forceDisabled?: boolean; except?: string | true }) {
  const field = useFieldContext<Role | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, value = field.state.value;
  return (
    <FieldWrapper {...wrapper}>
      <InteractableDataWrapper id={field.name} open={open} disabled={disabled} className={cn(value ? "text-secondary-foreground" : "text-secondary-light", classname, disabled && "opacity-50")} {...(disabled ? {} : press(() => setOpen(true)))}>
        {value?.name || "None"}
      </InteractableDataWrapper>
      {open && <RoleSelector single except={except} initial={value ? [value] : []} onClose={() => setOpen(false)} onSave={(l) => field.handleChange(l[0] ?? null)} />}
    </FieldWrapper>
  );
}
function PermissionsField({ forceDisabled, tagOptions, allowed, ...wrapper }: WrapperProps & { forceDisabled?: boolean; tagOptions?: ChipProps<string>; allowed?: (x: string) => boolean }) {
  const field = useFieldContext<string[] | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, list = (field.state.value ?? []).filter((x) => PERMISSIONS[x]);
  return (
    <FieldWrapper {...wrapper}>
      <PermissionTags items={list} editable={!disabled} highContrast onEdit={() => setOpen(true)} onRemove={disabled ? undefined : (x) => field.handleChange(list.filter((y) => y !== x))} {...tagOptions} />
      {open && <PermissionSelector allowed={allowed} initial={list} onClose={() => setOpen(false)} onSave={(l) => field.handleChange(l)} />}
    </FieldWrapper>
  );
}
function TimezoneField({ forceDisabled, ...wrapper }: WrapperProps & { forceDisabled?: boolean }) {
  const field = useFieldContext<string | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled;
  const zone = field.state.value ? zones().find((z) => z.name === field.state.value) ?? zones().find((z) => z.name === "UTC") : undefined;
  return (
    <FieldWrapper {...wrapper}>
      <ZoneTags items={zone ? [zone] : []} editable={!disabled} onEdit={() => setOpen(true)} />
      {open && <ZoneSelector initial={zone ? [zone] : []} onClose={() => setOpen(false)} onSave={(l) => field.handleChange(l[0]?.name ?? null)} />}
    </FieldWrapper>
  );
}
function LevelTagsField({ forceDisabled, list, ...wrapper }: WrapperProps & { forceDisabled?: boolean; list: Mode }) {
  const field = useFieldContext<LevelTag[]>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, tags = field.state.value ?? [];
  return (
    <FieldWrapper {...wrapper}>
      <LevelTagTags items={tags} editable={!disabled} highContrast onEdit={() => setOpen(true)} onRemove={disabled ? undefined : (t) => field.handleChange(tags.filter((x) => x.name !== t.name))} />
      {open && <LevelTagSelector list={list} initial={tags} onClose={() => setOpen(false)} onSave={(l) => field.handleChange(l)} />}
    </FieldWrapper>
  );
}
type PickLevel = Pick<Level, "id" | "name" | "position" | "legacy" | "platformer">;
function LevelsField({ levels, placeholder, forceDisabled, ...wrapper }: WrapperProps & { levels: Level[]; placeholder?: string; forceDisabled?: boolean }) {
  const field = useFieldContext<PickLevel[] | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, list = field.state.value ?? [];
  return (
    <FieldWrapper {...wrapper}>
      <LevelTags items={list.map((l) => ({ ...l, id: Number(l.id) }))} editable={!disabled} onEdit={() => setOpen(true)} highContrast placeholder={placeholder} onRemove={disabled ? undefined : (l) => field.handleChange(list.filter((x) => Number(x.id) !== l.id))} />
      {open && <Picker kind="level" multi value={list.map((l) => l.id).join(",")} items={levels.map((l) => ({ key: String(l.id), label: l.name, prefix: levelPrefix(l) }))} onClose={() => setOpen(false)} onSave={(v) => field.handleChange(v.split(",").flatMap((k) => levels.find((l) => String(l.id) === k) ?? []))} />}
    </FieldWrapper>
  );
}

/** the colour wheel: hue around, white in the middle, and how light or dark under it */
function ColorField({ placeholder, classname, forceDisabled, ...wrapper }: InputProps & { forceDisabled?: boolean }) {
  const field = useFieldContext<string | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, value = field.state.value;
  return (
    <FieldWrapper {...wrapper}>
      <InteractableDataWrapper id={field.name} disabled={disabled} open={open} className={cn("p-0 bg-transparent hover:bg-transparent", classname, disabled && "opacity-50")} {...(disabled ? {} : press(() => setOpen(true)))}>
        <div className={cn("h-6 rounded-sm", (value || !placeholder) && "w-16")} style={{ background: value ?? (placeholder ? undefined : "#000000") }}>{value || !placeholder ? "" : placeholder}</div>
      </InteractableDataWrapper>
      {open && <Dialog title="Select color" className="w-fit" onClose={() => setOpen(false)}><div className="flex flex-col items-start"><ColorPicker value={value ?? "#3478f6"} onChange={field.handleChange} /></div></Dialog>}
    </FieldWrapper>
  );
}

const hsv = (hex: string) => { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, v = Math.max(r, g, b), d = v - Math.min(r, g, b); return { h: d ? ((v === r ? (g - b) / d + 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) % 360 : 0, s: v ? d / v : 0, v }; };
const hexOf = (h: number, sat: number, v: number) => "#" + [5, 3, 1].map((n) => { const k = (n + h / 60) % 6; return Math.round((v - v * sat * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0"); }).join("");
const okHex = (x: string) => /^#[0-9a-f]{6}$/i.test(x);
export function ColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const [c, setC] = useState(() => hsv(okHex(value) ? value : "#3478f6")), [typed, setTyped] = useState("");
  const set = (n: Partial<typeof c>) => { const x = { ...c, ...n }; setC(x); onChange(hexOf(x.h, x.s, x.v)); };
  const at = (e: React.PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1; set({ h: (Math.atan2(y, x) * 180 / Math.PI + 450) % 360, s: Math.min(1, Math.hypot(x, y)) }); };
  const a = (c.h - 90) * Math.PI / 180, hex = hexOf(c.h, c.s, c.v);
  const keys = (e: React.KeyboardEvent) => { const m = ({ ArrowLeft: { h: (c.h + 357) % 360 }, ArrowRight: { h: (c.h + 3) % 360 }, ArrowUp: { s: Math.min(1, c.s + 0.03) }, ArrowDown: { s: Math.max(0, c.s - 0.03) } } as Record<string, Partial<typeof c>>)[e.key]; if (m) { e.preventDefault(); set(m); } };
  return (
    <div className="flex flex-col gap-4 w-64 select-none">
      <div role="slider" tabIndex={0} aria-label="Color" aria-valuetext={hex} aria-valuenow={Math.round(c.h)} aria-valuemin={0} aria-valuemax={359} onKeyDown={keys} className="relative size-64 rounded-full cursor-crosshair touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ background: "radial-gradient(closest-side, white, transparent), conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); at(e); }} onPointerMove={(e) => { if (e.buttons) at(e); }}>
        <div className="absolute inset-0 rounded-full pointer-events-none" style={{ background: "#000", opacity: 1 - c.v }} />
        <div className="absolute size-5 rounded-full border-2 border-white shadow-sm pointer-events-none -translate-x-1/2 -translate-y-1/2" style={{ left: 50 + Math.cos(a) * c.s * 50 + "%", top: 50 + Math.sin(a) * c.s * 50 + "%", background: hex }} />
      </div>
      <Slider.Root min={0} max={100} value={[Math.round(c.v * 100)]} onValueChange={([v]) => set({ v: v / 100 })} className="relative flex w-full touch-none select-none items-center cursor-pointer">
        <Slider.Track className="relative h-2 w-full grow overflow-hidden rounded-full" style={{ background: `linear-gradient(to right, #000, ${hexOf(c.h, c.s, 1)})` }} />
        <Slider.Thumb aria-label="Brightness" className="block size-5 shrink-0 rounded-full border-2 border-primary bg-background-light shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" />
      </Slider.Root>
      <div className="flex items-center gap-2">
        <div className="size-10 shrink-0 rounded-md" style={{ background: hex }} />
        <Input aria-label="Hex color" className="w-full" maxLength={7} value={typed || hex} onChange={(e) => { const t = e.target.value; setTyped(t); const x = t.startsWith("#") ? t : "#" + t; if (okHex(x)) { setC(hsv(x)); onChange(x.toLowerCase()); } }} onBlur={() => setTyped("")} />
      </div>
    </div>
  );
}

export const { useAppForm: useStaffForm } = createFormHook({
  fieldContext, formContext, formComponents: { SubscribeButton },
  fieldComponents: { ...FIELDS, CheckboxField, DropdownMultipleField, DateField, DateTimeField, SliderField, SubmissionStatusField, AccountStatusField, ListField, UserField, UsersField, ClanField, RoleField, RolesField, PermissionsField, TimezoneField, LevelTagsField, LevelsField, ColorField },
});
