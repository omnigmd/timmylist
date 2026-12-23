import { createFileRoute, redirect } from "@tanstack/react-router";
import { get, type Level } from "../lib/api";

// Like AREDL, /list opens the #1 level.
export const Route = createFileRoute("/list/")({
  loader: async () => {
    const levels = await get<Level[]>("/levels");
    const first = levels.find((l) => l.position === 1) || levels[0];
    if (first) throw redirect({ to: "/list/$id", params: { id: String(first.id) }, replace: true });
    return null;
  },
});
