// AREDL's form field label (from its useAppForm code): once a field has been touched or the form submitted and
// it is invalid, the label turns red with a question-mark icon, and hovering it shows a tooltip listing the errors.
import type { ReactNode } from "react";
import { Tooltip } from "radix-ui";
import { CircleQuestionMark } from "lucide-react";
import clsx from "clsx";

const ERR_TIP =
  "z-50 overflow-hidden rounded-md border px-2 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 bg-background-light border-red-500";

type Err = string | { message?: string } | undefined | null;
export const errText = (e: Err) => (typeof e === "string" ? e : e?.message || "");

export function FieldLabel({ htmlFor, label, required, errors, help }: { htmlFor: string; label: ReactNode; required?: boolean; errors?: Err[] | null; help?: ReactNode }) {
  // the form checks on change and on submit; the same message from both is listed once
  const list = [...new Set((errors || []).map(errText).filter(Boolean))];
  return (
    <>
      <label className={clsx(required && "required")} htmlFor={htmlFor}>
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
