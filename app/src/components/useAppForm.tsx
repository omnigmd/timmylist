// AREDL's form kit (its useAppForm): TanStack Form's createFormHook with AREDL's fields and its SubscribeButton.
// Every form on the site is put together from these.
import { createContext, forwardRef, useContext, useState, type HTMLAttributes, type ReactNode } from "react";
import { createFormHook, createFormHookContexts, formOptions, useStore } from "@tanstack/react-form";
import { ChevronDown, CircleQuestionMark, Eye, EyeOff, LoaderCircleIcon } from "lucide-react";
import { Tooltip } from "radix-ui";
import { cn } from "../lib/cn";
import { levelPrefix, type Level } from "../lib/api";
import { COUNTRIES } from "../lib/countries";
import { SearchBar, fmtTime } from "./aredl";
import { Dropdown, MenuRadios } from "./Menu";
import { Picker } from "./Picker";
import { CloseButton, Dialog, Toggle } from "./SettingsDialog";
import { Button } from "./ui/button";
import { Input, NumberInput, Textarea } from "./ui/input";

export const { fieldContext, formContext, useFieldContext, useFormContext } = createFormHookContexts();

const FieldsDisabled = createContext(false);
/** greys out every field, and the button, inside it */
export const FieldsDisabledProvider = FieldsDisabled.Provider;
export const useFieldsDisabled = () => useContext(FieldsDisabled);

export const DISABLED = "opacity-50 cursor-not-allowed";

export type WrapperProps = { label?: ReactNode; labelNotes?: ReactNode; required?: boolean; showErrorsEvenIfUntouched?: boolean; hideLabelAndErrors?: boolean; wrapperClassname?: string };
/** a field with its label above it. Once you have changed the field and something is wrong with it, the label turns red with a question mark that tells what. */
export function FieldWrapper({ label, labelNotes, required, children, showErrorsEvenIfUntouched = false, hideLabelAndErrors = false, wrapperClassname }: WrapperProps & { children: ReactNode }) {
  const field = useFieldContext(), meta = useStore(field.store, (s) => s.meta);
  const errors = !hideLabelAndErrors && (showErrorsEvenIfUntouched || meta.isTouched) && !meta.isValid ? (meta.errors as (string | { message?: string } | undefined)[]) : null;
  // a form can check on change and on submit; the same message from both is listed once
  const messages = [...new Set(errors?.map((e) => (typeof e === "string" ? e : e?.message)))];
  return (
    <div className={cn("flex flex-col", wrapperClassname)}>
      {!hideLabelAndErrors && (
        <>
          <label className={cn(required && "required")} htmlFor={field.name}>
            {errors ? (
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <p className="cursor-pointer text-red-500 inline-flex items-center">{label}<CircleQuestionMark className="cursor-pointer text-red-500 text-sm h-4" /></p>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content align="start" side="top" sideOffset={4} className="z-50 overflow-hidden rounded-md border px-2 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 bg-background-light border-red-500">
                    <ul className=" list-disc">{messages.map((m, i) => <li key={i} className="max-w-xs">{m}</li>)}</ul>
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            ) : <>{label}</>}
          </label>
          {labelNotes && <p className="text-secondary-light p-0 m-0 wrap-break-word leading-snug">{labelNotes}</p>}
        </>
      )}
      {children}
    </div>
  );
}

/** the box of a field that opens a menu or a window, with an arrow that turns while it is open */
export const InteractableDataWrapper = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { open?: boolean; disabled?: boolean }>(({ children, open, disabled, className, ...props }, ref) => (
  <div
    ref={ref}
    aria-disabled={disabled || undefined}
    className={cn("flex items-center w-full max-w-full rounded-md bg-background-light p-4 text-lg ring-offset-background cursor-pointer hover:bg-background-semilight transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50", className)}
    {...props}
  >
    {children}
    {!disabled && <ChevronDown aria-hidden="true" className={cn("min-h-5 min-w-5 max-h-5 max-w-5 transition-all text-primary", open && "transform rotate-180")} />}
  </div>
));
InteractableDataWrapper.displayName = "InteractableDataWrapper";
/** lets the keyboard open what a click opens */
export const press = (open: () => void) => ({ role: "button", tabIndex: 0, onClick: open, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } } });

export type InputProps = WrapperProps & { placeholder?: string; classname?: string };

function TextField({ placeholder, classname, autoComplete, ...wrapper }: InputProps & { autoComplete?: string }) {
  const field = useFieldContext<string | null>(), disabled = useFieldsDisabled();
  return (
    <FieldWrapper {...wrapper}>
      <Input className={cn("field-sizing-content max-w-lg", classname)} id={field.name} placeholder={placeholder} type="text" autoComplete={autoComplete} required={wrapper.required} value={field.state.value ?? ""} onChange={(e) => field.handleChange(e.target.value === "" ? null : e.target.value)} disabled={disabled} />
    </FieldWrapper>
  );
}

function URLField({ placeholder, classname, ...wrapper }: InputProps) {
  const field = useFieldContext<string | null>(), disabled = useFieldsDisabled();
  return (
    <FieldWrapper {...wrapper}>
      <Input className={cn("field-sizing-content max-w-md", classname)} id={field.name} placeholder={placeholder} type="url" maxLength={300} required={wrapper.required} value={field.state.value ?? ""} onChange={(e) => field.handleChange(e.target.value === "" ? null : e.target.value)} disabled={disabled} />
    </FieldWrapper>
  );
}

// AREDL only has Discord to login with, so it has no field for these two. They are made like the others.
function EmailField({ placeholder, classname, ...wrapper }: InputProps) {
  const field = useFieldContext<string | null>(), disabled = useFieldsDisabled();
  return (
    <FieldWrapper {...wrapper}>
      <Input className={cn("field-sizing-content max-w-lg", classname)} id={field.name} placeholder={placeholder} type="email" autoComplete="email" required={wrapper.required} value={field.state.value ?? ""} onChange={(e) => field.handleChange(e.target.value === "" ? null : e.target.value)} disabled={disabled} />
    </FieldWrapper>
  );
}
function PasswordField({ placeholder, classname, autoComplete, ...wrapper }: InputProps & { autoComplete: "current-password" | "new-password" }) {
  const field = useFieldContext<string | null>(), disabled = useFieldsDisabled(), [shown, setShown] = useState(false), Icon = shown ? EyeOff : Eye;
  return (
    <FieldWrapper {...wrapper}>
      <div className="flex flex-col relative">
        <Input className={cn("field-sizing-content max-w-lg pr-14", classname)} id={field.name} placeholder={placeholder} type={shown ? "text" : "password"} autoComplete={autoComplete} required={wrapper.required} value={field.state.value ?? ""} onChange={(e) => field.handleChange(e.target.value === "" ? null : e.target.value)} disabled={disabled} />
        <button type="button" aria-label={shown ? "Hide password" : "Show password"} className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary-light hover:text-secondary-foreground transition-colors cursor-pointer" onClick={() => setShown(!shown)}><Icon className="size-6" /></button>
      </div>
    </FieldWrapper>
  );
}

function TextAreaField({ placeholder, classname, ...wrapper }: InputProps) {
  const field = useFieldContext<string | null>(), disabled = useFieldsDisabled();
  return (
    <FieldWrapper {...wrapper}>
      <Textarea className={cn("field-sizing-content max-w-lg", disabled && DISABLED, classname)} id={field.name} disabled={disabled} placeholder={placeholder} required={wrapper.required} value={field.state.value ?? ""} onChange={(e) => field.setValue(e.target.value === "" ? null : e.target.value)} />
    </FieldWrapper>
  );
}

function NumberField({ placeholder, classname, decimalPlaces, disabled: off, ...wrapper }: InputProps & { decimalPlaces?: number; disabled?: boolean }) {
  const field = useFieldContext<number | null>(), disabled = useFieldsDisabled() || off;
  return (
    <FieldWrapper {...wrapper}>
      <NumberInput className={cn("field-sizing-content max-w-lg", classname)} id={field.name} placeholder={placeholder} required={wrapper.required} value={field.state.value ?? null} onChange={field.handleChange} disabled={disabled} decimalPlaces={decimalPlaces} />
    </FieldWrapper>
  );
}

function SearchField({ searchClassName, searchInputClassName, ...wrapper }: WrapperProps & { searchClassName?: string; searchInputClassName?: string }) {
  const field = useFieldContext<string | null>();
  return (
    <FieldWrapper {...wrapper}>
      <SearchBar className={cn("field-sizing-content max-w-lg", searchClassName)} inputClassName={cn("w-full hover:bg-transparent", searchInputClassName)} value={field.state.value ?? ""} onChange={(v) => field.handleChange(v === "" ? null : v)} />
    </FieldWrapper>
  );
}

export type DropdownProps = WrapperProps & { placeholder: string; classname?: string; allowNull?: boolean; dropdownOpen?: boolean; setDropdownOpen?: (open: boolean) => void; preventCloseAutoFocus?: boolean };
/** what DropdownField and DropdownBooleanField share: the box with the chosen name, and the menu under it */
function FieldMenu({ text, chosen, value, options, onChange, classname, menuClass, dropdownOpen, setDropdownOpen, preventCloseAutoFocus }: Pick<DropdownProps, "classname" | "dropdownOpen" | "setDropdownOpen" | "preventCloseAutoFocus"> & { menuClass?: string; text: string; chosen: boolean; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const field = useFieldContext(), disabled = useFieldsDisabled();
  return (
    <Dropdown align="start" className={menuClass} open={dropdownOpen} onOpenChange={setDropdownOpen} preventCloseAutoFocus={preventCloseAutoFocus} trigger={(open) => (
      <button type="button" disabled={disabled} className="focus:outline-none">
        <InteractableDataWrapper id={field.name} disabled={disabled} open={open} className={cn(chosen ? "text-secondary-foreground" : "text-secondary-light", classname, disabled && DISABLED)}>{text}</InteractableDataWrapper>
      </button>
    )}>
      <MenuRadios value={value} onChange={onChange} options={options} />
    </Dropdown>
  );
}
function DropdownField({ options, optionsDisplay, placeholder, classname, allowNull = false, dropdownOpen, setDropdownOpen, preventCloseAutoFocus, ...wrapper }: DropdownProps & { options: (string | number)[]; optionsDisplay?: string[] }) {
  const field = useFieldContext<string | number | null>(), names = optionsDisplay ?? options.map(String), at = options.indexOf(field.state.value ?? "");
  return (
    <FieldWrapper {...wrapper}>
      <FieldMenu menuClass="max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] overflow-x-hidden overflow-y-auto" text={at >= 0 ? names[at] : placeholder} chosen={!!field.state.value} value={String(field.state.value ?? "")} onChange={(v) => field.handleChange(options.find((o) => String(o) === v) ?? null)}
        options={[...(allowNull ? [{ value: "", label: placeholder }] : []), ...options.map((value, i) => ({ value: String(value), label: names[i] }))]} {...{ classname, dropdownOpen, setDropdownOpen, preventCloseAutoFocus }} />
    </FieldWrapper>
  );
}
function DropdownBooleanField({ optionDisabled, optionEnabled, placeholder, classname, allowNull = false, dropdownOpen, setDropdownOpen, preventCloseAutoFocus, ...wrapper }: DropdownProps & { optionDisabled: string; optionEnabled: string }) {
  const field = useFieldContext<boolean | null>(), value = field.state.value, name = value == null ? "" : value ? optionEnabled : optionDisabled;
  return (
    <FieldWrapper {...wrapper}>
      <FieldMenu text={name || placeholder} chosen={!!name} value={name} onChange={(v) => field.handleChange(v ? v === optionEnabled : null)}
        options={[...(allowNull ? [{ value: "", label: placeholder }] : []), { value: optionDisabled, label: optionDisabled }, { value: optionEnabled, label: optionEnabled }]} {...{ classname, dropdownOpen, setDropdownOpen, preventCloseAutoFocus }} />
    </FieldWrapper>
  );
}

function SwitchField({ switchONLabel, switchOFFLabel, disabled: off = false, ...wrapper }: WrapperProps & { switchONLabel: string; switchOFFLabel: string; disabled?: boolean }) {
  const field = useFieldContext<boolean>(), disabled = useFieldsDisabled() || off;
  return (
    <FieldWrapper {...wrapper}>
      <div className="flex gap-2 py-2">
        <Toggle disabled={disabled} className={cn(disabled && DISABLED)} id={field.name} checked={field.state.value} onChange={(v) => field.handleChange(v)} />
        <label htmlFor={field.name}>{field.state.value ? switchONLabel : switchOFFLabel}</label>
      </div>
    </FieldWrapper>
  );
}

function SegmentedRadioField({ options, allowClearOnReselect = true, className, buttonClassName = "bg-background-dark text-foreground hover:bg-destructive-transparent hover:text-white", selectedClassName = "bg-destructive-transparent text-white", ...wrapper }: WrapperProps & { options: { label: string; value: string }[]; allowClearOnReselect?: boolean; className?: string; buttonClassName?: string; selectedClassName?: string }) {
  const field = useFieldContext<string | null>(), disabled = useFieldsDisabled();
  return (
    <FieldWrapper hideLabelAndErrors {...wrapper}>
      <div role="radiogroup" aria-disabled={disabled || undefined} className={cn("flex flex-wrap justify-center gap-4", className)}>
        {options.map((o) => {
          const on = field.state.value === o.value;
          return <Button key={o.value} type="button" role="radio" aria-checked={on} disabled={disabled} onClick={() => field.handleChange(allowClearOnReselect && on ? null : o.value)} className={cn("px-6 py-2 font-semibold rounded-xl transition", buttonClassName, on && selectedClassName, disabled && DISABLED)}>{o.label}</Button>;
        })}
      </div>
    </FieldWrapper>
  );
}

type Named = Pick<Level, "id" | "name">;
const pickable = (levels: Level[]) => levels.map((l) => ({ key: String(l.id), label: l.name, prefix: levelPrefix(l) }));
function LevelField({ levels, placeholder, className, forceDisabled, ...wrapper }: WrapperProps & { levels: Level[]; placeholder: string; className?: string; forceDisabled?: boolean }) {
  const field = useFieldContext<Named | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, level = field.state.value;
  return (
    <FieldWrapper {...wrapper}>
      <InteractableDataWrapper id={field.name} disabled={disabled} open={open} className={cn(level ? "text-secondary-foreground" : "text-secondary-light", className, disabled && "opacity-50")} {...(disabled ? {} : press(() => setOpen(true)))}>
        <p className="text-ellipsis text-nowrap overflow-clip w-11/12">{level?.name || placeholder}</p>
      </InteractableDataWrapper>
      {/* like on AREDL, levels of the legacy list are not offered */}
      {open && <Picker kind="level" value={level ? String(level.id) : ""} items={pickable(levels.filter((l) => !l.legacy))} onClose={() => setOpen(false)} onSave={(v) => field.handleChange(levels.find((l) => String(l.id) === v) ?? null)} />}
    </FieldWrapper>
  );
}

/** the picture behind your profile: one of the levels you have beaten, or the hardest of them when you don't pick one */
function LevelThumbnailField({ availableLevelsToPick, defaultLevelID, classname, forceDisabled, ...wrapper }: WrapperProps & { availableLevelsToPick: Level[]; defaultLevelID: Level["id"] | null; classname?: string; forceDisabled?: boolean }) {
  const field = useFieldContext<Level["id"] | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled;
  const id = field.state.value ?? defaultLevelID, level = availableLevelsToPick.find((l) => String(l.id) === String(id));
  return (
    <FieldWrapper {...wrapper}>
      <p className="text-secondary-light text-sm leading-snug">You can select here the background image that should be displayed on your profile, among the levels you&apos;ve beaten. If you don&apos;t select any, your hardest beaten level will be used as the default one.</p>
      <div className="w-full flex justify-center">
        <button disabled={disabled} type="button" onClick={() => setOpen(true)} className={cn("group max-w-xs w-full border border-border rounded-xl overflow-hidden transition-all duration-200 transform hover:scale-[1.015] hover:shadow-md hover:border-primary cursor-pointer", disabled && DISABLED, classname)}>
          <div className="relative">
            {/* AREDL: with nothing picked it points at its level-0 thumbnail, which doesn't exist, so the browser shows a broken picture */}
            <img src={level?.thumbnail || "https://raw.githubusercontent.com/All-Rated-Extreme-Demon-List/Thumbnails/main/levels/full/0.webp"} alt="Profile background" className="w-full object-cover aspect-video" />
            <div className="absolute bottom-0 w-full bg-black/50 text-white text-center text-sm py-1 px-2">{level ? level.name + (String(id) === String(defaultLevelID) ? " (Default)" : "") : "None"}</div>
          </div>
        </button>
      </div>
      {open && <Picker kind="level" value={level ? String(level.id) : ""} items={pickable(availableLevelsToPick)} onClose={() => setOpen(false)} onSave={(v) => field.handleChange(availableLevelsToPick.find((l) => String(l.id) === v)?.id ?? null)} />}
    </FieldWrapper>
  );
}

function CountryField({ placeholder, classname, forceDisabled, ...wrapper }: InputProps & { forceDisabled?: boolean }) {
  const field = useFieldContext<string | null>(), [open, setOpen] = useState(false), disabled = useFieldsDisabled() || forceDisabled, code = field.state.value;
  return (
    <FieldWrapper {...wrapper}>
      <Button variant="outline" className={cn("w-fit", classname, disabled && DISABLED)} type="button" id={field.name} disabled={disabled} onClick={() => setOpen(true)}>
        <span className="text-secondary-foreground flex gap-2 items-center">{code ? <><img className="min-w-8 min-h-8 max-w-8 max-h-8 object-contain" src={"/assets/flags/" + code + ".svg"} alt={code.toUpperCase()} />{COUNTRIES.find(([c]) => c === code)?.[1] || placeholder}</> : "None"}</span>
      </Button>
      {open && <Picker kind="country" value={code ?? ""} items={COUNTRIES.map(([c, n]) => ({ key: c, label: n, img: "/assets/flags/" + c + ".svg" }))} onClose={() => setOpen(false)} onSave={(v) => field.handleChange(v || null)} />}
    </FieldWrapper>
  );
}

const PARTS = { hours: 0, minutes: 0, seconds: 0, milliseconds: 0 };
/** shows hh:mm:ss.mmm and opens the "Set completion time" window */
function CompletionTimeField(wrapper: WrapperProps) {
  const field = useFieldContext<number | null>(), disabled = useFieldsDisabled(), value = field.state.value ?? 0;
  const [open, setOpen] = useState(false), [t, setT] = useState(PARTS);
  const show = () => { setT({ hours: Math.floor(value / 3600000), minutes: Math.floor(value / 60000) % 60, seconds: Math.floor(value / 1000) % 60, milliseconds: value % 1000 }); setOpen(true); };
  const save = () => field.handleChange(t.hours * 3600000 + t.minutes * 60000 + t.seconds * 1000 + t.milliseconds || null);
  const part = (k: keyof typeof PARTS, label: string, digits: number, max?: number) => (
    <div className="flex flex-col">
      <label htmlFor={k}>{label}</label>
      <NumberInput className="lg:max-w-40 bg-background-dark hover:bg-background-light" id={k} placeholder={"0".repeat(digits)} padZeroStart={digits} min={0} max={max} value={t[k]} onChange={(n) => setT({ ...t, [k]: Math.floor(n ?? 0) })} />
    </div>
  );
  return (
    <FieldWrapper {...wrapper}>
      <div id={field.name} aria-haspopup="dialog" aria-expanded={open} aria-disabled={disabled || undefined} {...(disabled ? {} : press(show))}
        className={cn("rounded-md bg-background-light p-4 text-lg ring-offset-background hover:cursor-pointer hover:bg-background-semilight transition-colors placeholder:text-secondary-light disabled:cursor-not-allowed disabled:opacity-50", disabled && "cursor-not-allowed! opacity-50")}>
        <p className={value ? "text-secondary-foreground" : "text-secondary-light"}>{fmtTime(value)}</p>
      </div>
      {open && (
        <Dialog title="Set completion time" className="w-max" onClose={() => setOpen(false)} footer={<><CloseButton variant="secondary">Cancel</CloseButton><CloseButton onClick={save}>Save</CloseButton></>}>
          <div className="flex flex-col lg:flex-row gap-4">
            {part("hours", "Hours:", 2)}<div className="mt-auto pb-4 hidden lg:block">:</div>
            {part("minutes", "Minutes:", 2, 59)}<div className="mt-auto pb-4 hidden lg:block">:</div>
            {part("seconds", "Seconds:", 2, 59)}<div className="mt-auto pb-4 hidden lg:block">.</div>
            {part("milliseconds", "Milliseconds:", 3, 999)}
          </div>
        </Dialog>
      )}
    </FieldWrapper>
  );
}

/** a form's button: greyed out while something in the form is wrong, with a spinner while it is sent */
function SubscribeButton({ label, classname }: { label: string; classname?: string }) {
  const form = useFormContext(), disabled = useFieldsDisabled();
  return (
    <form.Subscribe selector={(s) => ({ isSubmitting: s.isSubmitting, canSubmit: s.canSubmit })}>
      {({ canSubmit, isSubmitting }) => (
        <Button type="submit" className={cn("flex justify-center disabled:cursor-not-allowed", classname)} disabled={!canSubmit || disabled}>
          {isSubmitting && <LoaderCircleIcon className="animate-spin" />}
          <p>{label}</p>
        </Button>
      )}
    </form.Subscribe>
  );
}

/** a day and time: the box shows and takes your own time, the form keeps milliseconds */
function DateTimeField({ placeholder, classname, forceDisabled, ...wrapper }: InputProps & { forceDisabled?: boolean }) {
  const field = useFieldContext<number | null>(), disabled = useFieldsDisabled() || forceDisabled, t = field.state.value;
  const local = t ? new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
  return (
    <FieldWrapper {...wrapper}>
      <Input className={cn("w-fit field-sizing-content max-w-lg", disabled ? "cursor-not-allowed" : "cursor-text", classname)} id={field.name} placeholder={placeholder} required={wrapper.required} type="datetime-local" value={local} onChange={(e) => field.handleChange(e.target.value ? new Date(e.target.value).getTime() || null : null)} disabled={disabled} />
    </FieldWrapper>
  );
}

export const FIELDS = { DateTimeField, TextField, URLField, EmailField, PasswordField, TextAreaField, NumberField, SearchField, DropdownField, DropdownBooleanField, SwitchField, SegmentedRadioField, LevelField, LevelThumbnailField, CountryField, CompletionTimeField };
export const { useAppForm } = createFormHook({ fieldContext, formContext, fieldComponents: FIELDS, formComponents: { SubscribeButton } });
export { SubscribeButton };
export { formOptions };

/** what a form does when it is sent */
export const submits = (form: { handleSubmit: () => unknown }) => (e: React.FormEvent) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); };
