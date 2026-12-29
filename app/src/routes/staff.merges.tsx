import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useScope, useStaffSave } from "../lib/staff";
import { Panel } from "../components/staff/parts";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";

// AREDL's "Merge Requests Review"
export const Route = createFileRoute("/staff/merges")({ component: MergesLayout });
export const useMergeClaim = () => { const nav = useNavigate(); return useStaffSave<Record<string, never>, { id: string }>("adMergeClaim", { error: "Failed to claim merge request: ", loading: "Claiming merge request...", success: "Merge request claimed" }, (r) => nav({ to: "/staff/merges/$id", params: { id: r.id }, search: true })); };
function MergesLayout() {
  const claim = useMergeClaim(), { hasScope } = useScope();
  return (
    <Panel>
      <ScrollArea className="w-full p-4 lg:h-[calc(100vh-150px)]">
        <div className="flex flex-col xl:flex-row xl:justify-between items-center my-2 gap-2">
          <div className="flex flex-col xl:flex-row items-center gap-2"><div className="flex items-center gap-2"><Link to="/staff/merges"><h1 className="text-secondary-foreground hover:text-secondary-light transition-colors">Merge Requests Review</h1></Link></div></div>
          <div className="flex flex-col lg:flex-row lg:items-end gap-2">
            {hasScope("merge_review") && <Button disabled={claim.isPending} onClick={() => claim.mutate({})}><LogOut /> Claim a merge request</Button>}
            {hasScope("direct_merge") && <Button asChild><Link to="/staff/merges/direct">Direct merge</Link></Button>}
          </div>
        </div>
        <Outlet />
      </ScrollArea>
    </Panel>
  );
}
