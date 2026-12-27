import { createFileRoute, redirect } from "@tanstack/react-router";
import { NotFoundInline } from "../components/NotFound";
import { get, type Pack } from "../lib/api";
import { TIERS } from "../lib/packs";

// Like AREDL, /packs opens the first pack: the first tier's, in alphabetical order.
export const Route = createFileRoute("/packs/")({
  loaderDeps: ({ search }) => ({ list: (search as { list?: string }).list }),
  loader: async ({ deps }) => {
    const packs = (await get<Pack[]>("/packs")).filter((p) => !!p.platformer === (deps.list === "platformer")).sort((a, b) => a.name.localeCompare(b.name));
    const first = TIERS.map((t) => packs.find((p) => (p.tier || "iron") === t.key)).find(Boolean) || packs[0];
    if (first) throw redirect({ to: "/packs/$id", params: { id: first.name }, search: true, replace: true });
    return null;
  },
  component: () => <div className="m-auto"><NotFoundInline text="No packs found." /></div>,
});
