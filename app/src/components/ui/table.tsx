import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "../../lib/cn";
import { CELL } from "../../lib/ui";
import { NotFoundInline } from "../NotFound";

export type Column<T> = { head: ReactNode; cell: (row: T) => ReactNode; /** for its header and its cells */ className?: string };
export const TR = "border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted";
export const TD = "p-4 align-middle has-[[role=checkbox]]:pr-0";

/** AREDL's DataTable: a bordered table whose rows can be links or buttons, with "No results" when it is empty */
export function DataTable<T>({ columns, rows, id, link, onRow, selected, styledHeader, className, rowClass }: {
  columns: Column<T>[]; rows: T[]; id: (row: T) => string | number;
  link?: (row: T) => { to: string; params?: Record<string, string>; search?: unknown }; onRow?: (row: T) => void; selected?: (row: T) => boolean;
  styledHeader?: boolean; /** for every header and cell */ className?: string | { head: string; cell: string }; rowClass?: (row: T) => string;
}) {
  const [head, cell] = typeof className === "object" ? [className.head, className.cell] : [className, className];
  return (
    <div>
      <div className="rounded-lg border overflow-hidden">
        {/* never a scroll bar down the side: a badge hanging 2px under the last picture would be enough for one */}
        <div className="relative w-full overflow-x-auto overflow-y-hidden">
          <table className="w-full caption-bottom text-sm">
            <thead className="[&_tr]:border-b">
              <tr className={TR}>
                {columns.map((c, n) => <th key={n} className={cn("h-12 px-4 text-left align-middle font-medium text-muted-foreground has-[[role=checkbox]]:pr-0", styledHeader && "bg-primary text-primary-foreground", head, c.className)}>{c.head}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const to = link?.(row);
                return (
                  <tr key={id(row)} data-state={selected?.(row) ? "selected" : undefined} onClick={onRow && (() => onRow(row))} className={cn(TR, "group", to && "relative cursor-pointer", (to || onRow) && "cursor-pointer hover:bg-secondary transition-colors", rowClass?.(row))}>
                    {columns.map((c, n) => (
                      <td key={n} className={cn(TD, to && "relative", cell, c.className)}>
                        <div className={CELL}>{c.cell(row)}</div>
                        {to && <Link {...(to as { to: "/" })} preload="intent" preloadDelay={200} className="absolute inset-0 z-0 cursor-pointer" aria-label="Open row" tabIndex={n ? -1 : undefined} />}
                      </td>
                    ))}
                  </tr>
                );
              })}
              {!rows.length && <tr className={cn(TR, "hover:bg-inherit!")}><td colSpan={columns.length} className={cn(TD, "h-24 text-center")}><NotFoundInline text="No results" /></td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flex justify-center" />
    </div>
  );
}
