import { createFileRoute, redirect } from "@tanstack/react-router";
import { get, type Pack } from "../lib/api";
import { TIERS } from "../lib/packs";

// Like AREDL, /packs opens the first pack.
export const Route = createFileRoute("/packs/")({
  loader: async () => {
    const packs = await get<Pack[]>("/packs");
    const first = TIERS.map((t) => packs.find((p) => p.tier === t.key)).find(Boolean) || packs[0];
    if (first) throw redirect({ to: "/packs/$id", params: { id: first.name }, search: true, replace: true });
    return null;
  },
});
