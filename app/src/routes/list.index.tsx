import { createFileRoute, redirect } from "@tanstack/react-router";
import { get, type Level } from "../lib/api";

// Like AREDL, /list opens the #1 level. The search, filters and time machine date in the address are kept.
export const Route = createFileRoute("/list/")({
  loaderDeps: ({ search }) => ({ list: (search as { list?: string }).list }),
  loader: async ({ deps }) => {
    const levels = await get<Level[]>("/levels");
    const all = levels.filter((l) => !!l.platformer === (deps.list === "platformer")), first = all.find((l) => l.position === 1) || all[0] || levels.find((l) => l.position === 1) || levels[0];
    if (first) throw redirect({ to: "/list/$id", params: { id: String(first.id) }, search: true, replace: true });
    return null;
  },
});
