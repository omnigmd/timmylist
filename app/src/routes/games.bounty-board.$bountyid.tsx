import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { Victors } from "../components/Victors";
import { ProgressBar } from "../components/ui/progress";
import { fmtDate } from "../components/aredl";
import { KIND, bountiesOn, endsIn, isLive, placeOf } from "../lib/bounties";
import { usePageScope } from "../lib/staffMode";
import { EditBountyTool, HiddenGoal, SyncBountyTool } from "../lib/onPage";

// AREDL's side panel: one bounty with its dates, its goal and who completed it
export const Route = createFileRoute("/games/bounty-board/$bountyid")({
  loaderDeps: ({ search }) => ({ list: (search as { list?: string }).list }),
  loader: async ({ params, deps }) => {
    const b = (await bountiesOn(deps.list)).find((x) => x.id === params.bountyid);
    if (!b) throw redirect({ to: "/games/bounty-board", search: true, replace: true });
    return b;
  },
  component: Panel,
});

function Panel() {
  const b = Route.useLoaderData(), n = b.completions.length, manage = usePageScope()("bounty_manage");
  const start = Date.parse(b.added_at || "") || 0, end = Date.parse(b.ends_at || "") || 0;
  return (
    <div className="p-4 w-full h-full flex flex-col gap-4">
      <div className="flex justify-between"><h2 className="uppercase font-semibold w-fit border-b-2 border-secondary-foreground pb-2">{KIND[b.kind]} Timmy Level</h2>{manage && <EditBountyTool key={b.id} id={b.id} list={b.level.platformer ? "platformer" : "classic"} />}</div>
      <Link to="/list/$id" params={{ id: String(b.level.id) }} className="text-secondary-foreground clamp-[text-xl-2xl-clamp] font-semibold"><span className="text-secondary-light">{placeOf(b.level)} </span>{b.level.name}</Link>
      <div className="flex flex-col gap-0.5">
        <div className="flex justify-between font-semibold"><p>{fmtDate(b.added_at)}</p>{b.ends_at && <p>{fmtDate(b.ends_at)}</p>}</div>
        <ProgressBar height={20} value={end ? ((Date.now() - start) / Math.max(1, end - start)) * 100 : 100} max={100} text={!b.ends_at ? "No end date" : isLive(b) ? endsIn(b.ends_at) : "Ended"} />
      </div>
      {manage && <SyncBountyTool id={b.id} />}
      {manage && !b.goal && b.is_target_public === false && <HiddenGoal id={b.id} />}
      {b.goal > 0 && (
        <>
          <p>{"This bounty will be closed after"}{" "}{b.goal}{" people have completed it."}</p>
          <ProgressBar height={20} value={n} max={b.goal} text={n + "/" + b.goal + " completions"} />
        </>
      )}
      {n > 0 ? (
        <div className="mt-4 flex min-h-0 flex-1 flex-col">
          <h3 className="text-lg font-semibold">Completed by: ({n})</h3>
          <Victors trophies className="min-h-0 flex-1" list={b.completions.map((c) => ({ name: c.name, badge: c.featured_badge, at: c.achieved_at })).sort((x, y) => (Date.parse(x.at || "") || 0) - (Date.parse(y.at || "") || 0))} />
        </div>
      ) : <p className="text-center text-secondary-light mt-4">No one has completed this bounty.</p>}
    </div>
  );
}
