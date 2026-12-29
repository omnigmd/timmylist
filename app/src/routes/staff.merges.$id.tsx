import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useUrl } from "../lib/url";
import { useStaff } from "../lib/staff";
import { Load } from "../components/Load";
import { NotFoundInline } from "../components/NotFound";
import { Toggle } from "../components/SettingsDialog";
import { StatusTag } from "../components/staff/chips";
import { Summary, type UserSummary } from "../components/staff/Summary";
import { Button } from "../components/ui/button";
import { useMergeClaim } from "./staff.merges";
import { useMergeActions, type MergeRow } from "./staff.merges.index";

// AREDL's merge request: both users side by side, with Accept, Deny and Unclaim. With Auto-claim on, the next request opens after each one
export const Route = createFileRoute("/staff/merges/$id")({ component: Request });
const CARD = "w-full border rounded-lg p-4 bg-background-darker";
function Request() {
  const { id } = Route.useParams(), nav = useNavigate(), q = useStaff<{ request: MergeRow; primary: UserSummary; secondary: UserSummary }>("adGetMerge", { id });
  const [auto, setAuto] = useUrl<boolean>("auto_claim", false, (v) => (typeof v === "boolean" ? v : undefined)), claim = useMergeClaim();
  const { accept, reject, unclaim } = useMergeActions(() => { if (auto) claim.mutate({}, { onError: () => nav({ to: "/staff/merges" }) }); else nav({ to: "/staff/merges" }); });
  const busy = claim.isPending || accept.isPending || reject.isPending || unclaim.isPending, r = q.data?.request;
  if (q.isPending) return <div className="flex min-h-[60vh] items-center justify-center"><Load /></div>;
  if (!q.data || !r) return <NotFoundInline text={(q.error as Error)?.message || "Not found"} />;
  return (
    <>
      <div className="flex mr-auto ml-auto lg:mr-0 gap-2 my-2 w-fit border p-2 rounded-lg"><Toggle id="auto-claim" disabled={busy} checked={auto} onChange={(v) => setAuto(v)} /><label htmlFor="auto-claim">Auto-claim</label></div>
      <div className="flex flex-col lg:flex-row gap-4 w-full">
        <div className={CARD}><h2>Primary User</h2><p className="mb-2">This user will be kept after the merge</p><Summary user={q.data.primary} /></div>
        <div className={CARD}><h2>Secondary User</h2><p className="mb-2">This user will have all its data merged into the primary user, and will then be deleted.</p><Summary user={q.data.secondary} /></div>
      </div>
      <div className="p-4 flex flex-wrap gap-4 justify-center">
        {r.status === "Accepted" ? <StatusTag item="Accepted" /> : (
          <>
            <Button disabled={busy} className="bg-confirm hover:bg-confirm w-lg max-w-full" onClick={() => accept.mutate({ id })}>Accept</Button>
            {r.status !== "Denied" && <Button disabled={busy} className="bg-destructive hover:bg-destructive w-lg max-w-full" onClick={() => reject.mutate({ id })}>Deny</Button>}
            {r.status === "Claimed" && <Button disabled={busy} className="bg-pending hover:bg-pending w-lg max-w-full" onClick={() => unclaim.mutate({ id })}>Unclaim</Button>}
          </>
        )}
      </div>
    </>
  );
}
