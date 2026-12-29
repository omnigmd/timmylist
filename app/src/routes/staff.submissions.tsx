import { useState } from "react";
import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronDown, Lock, LockOpen, LogOut } from "lucide-react";
import { cn } from "../lib/cn";
import { useList } from "../lib/url";
import { useRelative } from "../lib/time";
import { dayTime, useScope, useStaff, useStaffSave } from "../lib/staff";
import type { StaffHome } from "../components/staff/nav";
import { ListTabs } from "../components/aredl";
import { Panel, listName, listParam } from "../components/staff/parts";
import { Tip } from "../components/SettingsDialog";
import { Button } from "../components/ui/button";
import { ProgressBar } from "../components/ui/progress";
import { ScrollArea } from "../components/ui/scroll";

// AREDL's "Submissions Review": its title, lock, list tabs and claim button, and the box with your shift. Under it the queue, or one submission.
export const Route = createFileRoute("/staff/submissions")({ component: SubmissionsLayout });

function SubmissionsLayout() {
  const [list] = useList(), nav = useNavigate(), home = useStaff<StaffHome>("adGetHome");
  const claim = useStaffSave<{ list: string }, { id: string }>("adSubClaim", { loading: "Claiming submission...", success: "Submission claimed successfully!", error: "Failed to claim submission: " }, (r) => nav({ to: "/staff/submissions/$id", params: { id: r.id }, search: listParam(list) }));
  const open = home.data?.open[list] ?? true;
  return (
    <Panel>
      <ScrollArea className="w-full p-4 lg:h-[calc(100vh-150px)]">
        <div className="flex flex-col xl:flex-row xl:justify-between items-center my-2 gap-2">
          <div className="flex flex-col xl:flex-row items-center gap-2">
            <div className="flex items-center gap-2">
              <Link to="/staff/submissions" search={listParam(list)}><h1 className="text-secondary-foreground hover:text-secondary-light transition-colors">Submissions Review</h1></Link>
              <Tip text={listName(list) + " submissions are currently " + (open ? "opened" : "closed") + "."}>{open ? <LockOpen className="w-10 h-10 p-1" color="green" /> : <Lock className="w-10 h-10 p-1" color="red" />}</Tip>
            </div>
            <ListTabs plain value={list} onChange={(m) => nav({ to: "/staff/submissions", search: listParam(m) })} />
          </div>
          <Button disabled={claim.isPending} onClick={() => claim.mutate({ list })}><LogOut /> Claim a submission</Button>
        </div>
        <ShiftBox shift={home.data?.shift ?? null} />
        <Outlet />
      </ScrollArea>
    </Panel>
  );
}

function ShiftBox({ shift }: { shift: StaffHome["shift"] }) {
  const [open, setOpen] = useState(false), ends = useRelative(shift?.end), { hasScope } = useScope();
  return (
    <div className={cn("flex flex-col gap-2 w-full relative", shift ? "bg-pending-transparent border-pending" : "bg-confirm-transparent border-confirm", "border-2 p-2 rounded-lg")}>
      {shift ? (
        <div className="flex flex-col">
          <ProgressBar value={shift.done} max={shift.goal || Math.max(1, shift.done)} text={"Current shift: " + shift.done + (shift.goal ? "/" + shift.goal : "")} textClass="text-base" animate className="bg-pending-transparent" barClass="bg-pending" height="24px" />
          <div className={cn("overflow-y-hidden transition-[max-height,opacity,transform] duration-300 ease-in-out", open ? "max-h-150 opacity-100 translate-y-0" : "max-h-0 opacity-0")} aria-hidden={!open}>
            <h2 className="text-lg font-semibold mt-2">Current Shift</h2>
            <div className="flex justify-between gap-2">
              <div className="flex flex-col gap-2"><p>Started on: {dayTime(shift.start)}</p><p>Ends on: {dayTime(shift.end)}</p></div>
              <div className="flex flex-col gap-2"><p>Ends {ends}.</p></div>
            </div>
          </div>
        </div>
      ) : <p>You do not have any active shift.</p>}
      {open && <Button asChild variant="ghost" className="w-max mt-3 border-2 border-white hover:bg-white hover:text-black"><Link to="/staff/shifts"><LogOut /> {hasScope("shift_manage") ? "Check shifts planning" : "Check my previous shifts"}</Link></Button>}
      <Button className={cn("h-8 absolute top-1 lg:top-[unset] lg:-bottom-5 clamp-[right-1-5-clamp] px-1 py-0", shift ? "bg-pending hover:bg-pending/95" : "bg-confirm hover:bg-confirm/95")} onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Shift details">
        <ChevronDown className={cn(open ? "rotate-180" : "", "transition-transform duration-200")} />
      </Button>
    </div>
  );
}
