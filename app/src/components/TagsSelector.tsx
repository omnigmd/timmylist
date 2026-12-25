import { ScrollView } from "./ui/scroll";
import type { Tag } from "../lib/tags";

// AREDL's ListTagsSelector: tags you picked come first (must have before must not have), then the rest in AREDL's order.
// A click cycles a tag: off -> must have (green) -> must not have (red) -> off.
export function TagsSelector({ tags, states, onChange }: { tags: Tag[]; states: Record<string, boolean>; onChange: (s: Record<string, boolean>) => void }) {
  const click = (t: string) => {
    const n = { ...states };
    if (!(t in n)) n[t] = true; else if (n[t]) n[t] = false; else delete n[t];
    onChange(n);
  };
  const sorted = [
    ...tags.filter((t) => t.name in states).sort((a, b) => (states[b.name] ? 1 : -1) - (states[a.name] ? 1 : -1)),
    ...tags.filter((t) => !(t.name in states)),
  ];
  return (
    <div className="bg-background-dark  lg:h-[40vh] rounded-lg p-4 w-full">
      <ScrollView root="relative flex flex-col overflow-hidden h-full" className="min-h-0 flex-1 px-3 w-full">
        <div className="flex flex-wrap gap-2">
          {sorted.map((t) => (
            <button key={t.name} type="button" onClick={() => click(t.name)} className={"px-2 py-1 clamp-[text-xs-sm-clamp] font-medium rounded cursor-pointer transition-colors " + (states[t.name] === undefined ? "bg-background-light text-secondary-light hover:bg-secondary hover:text-secondary-foreground" : states[t.name] ? "bg-confirm text-secondary-foreground hover:bg-confirm-transparent" : "bg-destructive text-secondary-foreground hover:bg-destructive-transparent")}>{t.name}</button>
          ))}
        </div>
      </ScrollView>
    </div>
  );
}
