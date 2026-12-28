import { forwardRef, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

/** AREDL's Input */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    className={cn(
      "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = "Input";

/** AREDL's NumberInput: only takes numbers, keeps them between min and max, and shows them with a fixed number of decimals (once you leave the box) or with zeros in front */
export function NumberInput({ value, min, max, padZeroStart = 0, decimalPlaces, onChange, onFocus, onBlur, ...props }: { value: number | null; min?: number; max?: number; padZeroStart?: number; decimalPlaces?: number; onChange: (v: number | null) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "min" | "max">) {
  const [typing, setTyping] = useState<string | null>(null);
  const shown = value == null ? "" : decimalPlaces == null ? String(value).padStart(padZeroStart, "0") : value.toFixed(decimalPlaces);
  return (
    <Input type="text" inputMode={decimalPlaces == null ? "numeric" : "decimal"} {...props} value={typing ?? shown}
      onFocus={(e) => { if (decimalPlaces != null) setTyping(shown); onFocus?.(e); }}
      onBlur={(e) => { setTyping(null); onBlur?.(e); }}
      onChange={(e) => {
        const t = e.target.value, n = Number(t);
        if (decimalPlaces != null) setTyping(t);
        if (t === "") onChange(null); else if (!isNaN(n)) onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
      }} />
  );
}

/** AREDL's Textarea */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea
    className={cn(
      "flex w-full min-h-10 max-h-30 rounded-md bg-background-light hover:bg-background-semilight px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    ref={ref}
    {...props}
  />
));
Textarea.displayName = "Textarea";
