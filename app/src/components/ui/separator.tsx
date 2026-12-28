import { Separator as RSeparator } from "radix-ui";
import { cn } from "../../lib/cn";

// AREDL's Separator: the thin line in its menus, on the level page and in the header's phone menu
export function Separator({ className, orientation = "horizontal", decorative = true }: { className?: string; orientation?: "horizontal" | "vertical"; decorative?: boolean }) {
  return <RSeparator.Root decorative={decorative} orientation={orientation} className={cn("shrink-0 bg-border", orientation === "horizontal" ? "h-0.5 w-full" : "h-full w-0.5", className)} />;
}
