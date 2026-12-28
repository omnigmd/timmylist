import { createFileRoute, redirect } from "@tanstack/react-router";
import { byDefault, bountiesOn } from "../lib/bounties";

// Like AREDL, the board opens its first bounty
export const Route = createFileRoute("/games/bounty-board/")({
  loaderDeps: ({ search }) => ({ list: (search as { list?: string }).list }),
  loader: async ({ deps }) => {
    const first = (await bountiesOn(deps.list)).sort(byDefault)[0];
    if (first) throw redirect({ to: "/games/bounty-board/$bountyid", params: { bountyid: first.id }, search: true, replace: true });
    return null;
  },
});
