// AREDL's class helper: joins class names and, where two of them set the same thing, keeps the last one.
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
