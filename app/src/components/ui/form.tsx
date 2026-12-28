// AREDL's form field label (from its useAppForm code): once a field has been touched or the form submitted and
// it is invalid, the label turns red with a question-mark icon, and hovering it shows a tooltip listing the errors.
import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Tooltip } from "radix-ui";
import { CircleQuestionMark, Eye, EyeOff, LoaderCircleIcon } from "lucide-react";
import { useStore, type AnyFieldApi, type AnyFormApi } from "@tanstack/react-form";
import { cn } from "../../lib/cn";
import { BTN_PRIMARY } from "../SettingsDialog";

const ERR_TIP =
  "z-50 overflow-hidden rounded-md border px-2 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 bg-background-light border-red-500";

type Err = string | { message?: string } | undefined | null;
export const errText = (e: Err) => (typeof e === "string" ? e : e?.message || "");

export function FieldLabel({ htmlFor, label, required, errors, help }: { htmlFor: string; label: ReactNode; required?: boolean; errors?: Err[] | null; help?: ReactNode }) {
  // the form checks on change and on submit; the same message from both is listed once
  const list = [...new Set((errors || []).map(errText).filter(Boolean))];
  return (
    <>
      <label className={cn(required && "required")} htmlFor={htmlFor}>
        {list.length ? (
          <Tooltip.Root>
            <Tooltip.Trigger asChild>
              <p className="cursor-pointer text-red-500 inline-flex items-center">
                {label}
                <CircleQuestionMark className="cursor-pointer text-red-500 text-sm h-4" />
              </p>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content align="start" side="top" sideOffset={4} className={ERR_TIP}>
                <ul className=" list-disc">{list.map((e, i) => <li key={i} className="max-w-xs">{e}</li>)}</ul>
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        ) : label}
      </label>
      {help && <p className="text-secondary-light p-0 m-0 wrap-break-word leading-snug">{help}</p>}
    </>
  );
}

// AREDL's Input
export const INPUT =
  "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

// AREDL's NumberInput: only takes numbers, keeps them between min and max, and shows them with a fixed number of decimals
// (once you leave the box) or with zeros in front
export function NumberInput({ className, value, min, max, padZeroStart = 0, decimalPlaces, onChange, onFocus, onBlur, ...props }: { value: number | null; min?: number; max?: number; padZeroStart?: number; decimalPlaces?: number; onChange: (v: number | null) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "min" | "max">) {
  const [typing, setTyping] = useState<string | null>(null);
  const shown = value == null ? "" : decimalPlaces == null ? String(value).padStart(padZeroStart, "0") : value.toFixed(decimalPlaces);
  return (
    <input type="text" inputMode={decimalPlaces == null ? "numeric" : "decimal"} {...props} className={cn(INPUT, className)} value={typing ?? shown}
      onFocus={(e) => { if (decimalPlaces != null) setTyping(shown); onFocus?.(e); }}
      onBlur={(e) => { setTyping(null); onBlur?.(e); }}
      onChange={(e) => {
        const t = e.target.value, n = Number(t);
        if (decimalPlaces != null) setTyping(t);
        if (t === "") onChange(null); else if (!isNaN(n)) onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
      }} />
  );
}

/** a field's problems, like AREDL shows them: only once you have been in it (pressing the button counts for every field) */
export const fieldErrors = (f: AnyFieldApi) => (f.state.meta.isTouched && !f.state.meta.isValid ? (f.state.meta.errors as Err[]) : null);

/** AREDL's TextField: a text box of a form with its label (and a note under it). A password gets an eye that shows what you typed; `side` stands across from the label. */
export function TextField({ f, id = f.name, label, notes, required, side, type = "text", className, wrapper, ...input }: { f: AnyFieldApi; id?: string; label: string; notes?: string; required?: boolean; side?: ReactNode; type?: "text" | "email" | "password"; className?: string; wrapper?: string } & Pick<InputHTMLAttributes<HTMLInputElement>, "placeholder" | "autoComplete" | "maxLength" | "disabled">) {
  const [shown, setShown] = useState(false), pw = type === "password", Icon = shown ? EyeOff : Eye;
  const head = <FieldLabel htmlFor={id} label={label} required={required} errors={fieldErrors(f)} help={notes} />;
  return (
    <div className={cn("flex flex-col", wrapper)}>
      {side ? <div className="flex justify-between gap-2"><div>{head}</div>{side}</div> : head}
      <div className={cn("flex flex-col", pw && "relative")}>
        <input {...input} id={id} name={id} type={pw && shown ? "text" : type} required={required} className={cn(INPUT, "field-sizing-content max-w-lg", pw && "pr-14", className)} value={f.state.value} onBlur={f.handleBlur} onChange={(e) => f.handleChange(e.target.value)} />
        {pw && <button type="button" aria-label={shown ? "Hide password" : "Show password"} className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary-light hover:text-secondary-foreground transition-colors cursor-pointer" onClick={() => setShown(!shown)}><Icon className="size-6" /></button>}
      </div>
    </div>
  );
}

/** AREDL's NumberField: a number box of a form with its label */
export function NumberField({ f, label, placeholder, className, wrapper }: { f: AnyFieldApi; label: string; placeholder: string; className?: string; wrapper?: string }) {
  return (
    <div className={cn("flex flex-col", wrapper)}>
      <FieldLabel htmlFor={f.name} label={label} errors={fieldErrors(f)} />
      <NumberInput id={f.name} className={cn("field-sizing-content max-w-lg", className)} placeholder={placeholder} value={f.state.value} onChange={f.handleChange} />
    </div>
  );
}

/** AREDL's SubscribeButton: a form's button, greyed out while something in the form is wrong and with a spinner while it is sent */
export function SubscribeButton({ form, label, className, disabled }: { form: AnyFormApi; label: string; className?: string; disabled?: boolean }) {
  const can = useStore(form.store, (s) => s.canSubmit), sending = useStore(form.store, (s) => s.isSubmitting);
  return (
    <button type="submit" className={cn(BTN_PRIMARY, "flex justify-center disabled:cursor-not-allowed", className)} disabled={!can || disabled}>
      {sending && <LoaderCircleIcon className="animate-spin" />}
      <p>{label}</p>
    </button>
  );
}
