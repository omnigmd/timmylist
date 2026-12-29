// AREDL's Sheet: the panel that slides in from the right with a form in it ("New submission", "Edit User", "New role" ...).
import type { ReactNode } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "../../lib/cn";

const OVERLAY = "fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0";
const CONTENT = "fixed z-50 gap-4 bg-background-semilight/70 shadow-lg transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:duration-300 data-[state=open]:duration-500 inset-y-0 right-0 h-full w-3/4 border-l data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right sm:max-w-sm";
export type SheetState = { open: boolean; onOpenChange: (open: boolean) => void };

export function Sheet({ open, onOpenChange, title, sub, className, children }: SheetState & { title: ReactNode; sub?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={OVERLAY} />
        <Dialog.Content {...(sub ? {} : { "aria-describedby": undefined })} className={cn(CONTENT, "w-full sm:w-auto sm:min-w-150 sm:max-w-150 overflow-y-auto", className)}>
          <div className="w-full p-3 text-center sm:text-left sticky border-b-2">
            <Dialog.Title className="text-lg font-semibold text-foreground">{title}</Dialog.Title>
            {sub && <Dialog.Description className="text-sm text-muted-foreground">{sub}</Dialog.Description>}
          </div>
          {children}
          <Dialog.Close className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none disabled:pointer-events-none data-[state=open]:bg-secondary">
            <X className="h-4 w-4 cursor-pointer" /><span className="sr-only">Close</span>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
/** the fields of a sheet's form, under each other */
export const SheetFields = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("flex flex-col justify-start items-start gap-x-6 gap-y-3 p-6 pt-6 *:max-w-full", className)}>{children}</div>;
export const SheetFooter = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("p-3 flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 sm:justify-center", className)}>{children}</div>;
