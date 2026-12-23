import { useEffect, useState } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import clsx from "clsx";

// Small pop-up messages in the bottom-right corner after an action ("Clan created", errors), like AREDL's toasts.
type T = { id: number; text: string; bad: boolean };
let items: T[] = [], n = 0;
const subs = new Set<(t: T[]) => void>();
const emit = () => subs.forEach((f) => f(items));
export function toast(text: string, bad = false) {
  const t = { id: ++n, text, bad };
  items = [...items, t].slice(-4); emit();
  setTimeout(() => { items = items.filter((x) => x.id !== t.id); emit(); }, 4000);
}
export function Toaster() {
  const [list, setList] = useState<T[]>([]);
  useEffect(() => { subs.add(setList); return () => { subs.delete(setList); }; }, []);
  return (
    <section aria-label="Notifications alt+T" className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2 w-[356px] max-w-[calc(100vw-3rem)] pointer-events-none">
      {list.map((t) => (
        <div key={t.id} role="status" className={clsx("pointer-events-auto flex items-center gap-2 rounded-lg border p-4 text-sm shadow-lg bg-background-light text-secondary-foreground animate-in fade-in-0 slide-in-from-bottom-2", t.bad ? "border-destructive" : "border-border")}>
          {t.bad ? <CircleX className="size-5 shrink-0 text-destructive" /> : <CircleCheck className="size-5 shrink-0 text-confirm" />}
          <span>{t.text}</span>
        </div>
      ))}
    </section>
  );
}
