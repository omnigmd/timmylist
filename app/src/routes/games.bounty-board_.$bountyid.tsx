import { createFileRoute } from "@tanstack/react-router";
import { get } from "../lib/api";
import { BountyBoard, type Bounty } from "./games.bounty-board";

// AREDL: one bounty's own address shows the board with that bounty open in the side panel
export const Route = createFileRoute("/games/bounty-board_/$bountyid")({
  loader: () => get<Bounty[]>("/bounties").catch(() => [] as Bounty[]),
  head: () => ({ meta: [{ title: "Bounty Board" }] }),
  component: Board,
});

function Board() {
  const { bountyid } = Route.useParams();
  return <BountyBoard key={bountyid} list={Route.useLoaderData()} initial={bountyid} />;
}
