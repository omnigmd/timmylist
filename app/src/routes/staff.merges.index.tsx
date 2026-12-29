import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Minus, X } from "lucide-react";
import { cn } from "../lib/cn";
import { day, useScope, useStaff, useStaffSave, type StaffUser, type SubStatus } from "../lib/staff";
import { Pager } from "../components/Picker";
import { Confirm, Tip } from "../components/SettingsDialog";
import { useStaffForm } from "../components/staff/form";
import { StatusTag, UserTags } from "../components/staff/chips";
import { FilterBar, NewTabButton, paged, useFilters } from "../components/staff/parts";
import { DataTable } from "../components/ui/table";

// AREDL's list of merge requests, with accept, reject and unclaim on every row
export const Route = createFileRoute("/staff/merges/")({ component: Merges });

export type MergeRow = { id: string; primary: StaffUser; secondary: StaffUser; created: number; updated: number; status: SubStatus; claimer: StaffUser | null; mine: boolean };
type Filters = { status: string | null };
const DEF: Filters = { status: null };
export const useMergeActions = (done?: () => void) => ({
  accept: useStaffSave<{ id: string }>("adMergeAccept", { loading: "Accepting merge request...", error: "Failed to accept merge request: ", success: "Merge request accepted successfully" }, done),
  reject: useStaffSave<{ id: string }>("adMergeReject", { loading: "Rejecting merge request...", error: "Failed to reject merge request: ", success: "Merge request rejected successfully" }, done),
  unclaim: useStaffSave<{ id: string }>("adMergeUnclaim", { loading: "Unclaiming merge request...", error: "Failed to unclaim merge request: ", success: "Merge request unclaimed successfully" }),
});

function Merges() {
  const { hasScope } = useScope(), q = useStaff<{ rows: MergeRow[] }>("adGetMerges", {}, hasScope("merge_review")), f = useFilters("merges-filters", DEF), { accept, reject, unclaim } = useMergeActions();
  const found = useMemo(() => (q.data?.rows || []).filter((r) => (f.filters.status ? r.status === f.filters.status : r.status !== "Accepted")), [q.data, f.filters.status]), p = paged(found, f.page, 20);
  const [ask, setAsk] = useState<{ what: "accept" | "reject"; id: string } | null>(null), busy = accept.isPending || reject.isPending || unclaim.isPending, pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />;
  const form = useStaffForm({ defaultValues: f.filters, listeners: { onChange: ({ formApi }) => f.set(formApi.state.values), onChangeDebounceMs: 500 } });
  const act = (tip: string, Icon: typeof Check, colour: string, go: () => void) => (
    <Tip text={tip} side="top"><button type="button" aria-label={tip} disabled={busy} onClick={(e) => { e.stopPropagation(); go(); }} className="cursor-pointer disabled:cursor-default"><Icon className={cn("size-7 p-1 rounded-md hover:scale-110 transition-transform", colour, busy && "pointer-events-none opacity-50")} /></button></Tip>
  );
  if (!hasScope("merge_review")) return null;
  return (
    <div>
      <FilterBar onReset={() => { f.reset(); form.reset(DEF); }}>
        <form.AppField name="status">{(x) => <x.DropdownField label="Status" placeholder="All" allowNull options={["Pending", "Claimed", "Denied", "Accepted"]} />}</form.AppField>
      </FilterBar>
      <div className="flex justify-between py-2">{pager}</div>
      <DataTable isLoading={q.isPending} rows={p.rows} id={(r) => r.id} noHeadOnMobile link={(r) => ({ to: "/staff/merges/$id", params: { id: r.id }, search: true })}
        columns={[
          { head: "Last updated", cell: (r) => day(r.updated) },
          { head: "Status", cell: (r) => <StatusTag item={r.status} /> },
          { head: "Primary User", cell: (r) => <UserTags highContrast item={r.primary} showFullName /> },
          { head: "Secondary User", cell: (r) => <UserTags highContrast item={r.secondary} showFullName /> },
          { head: "", cell: (r) => (
            <div className="flex items-center gap-1">
              {r.status !== "Accepted" && act("Accept merge request", Check, "bg-confirm", () => setAsk({ what: "accept", id: r.id }))}
              {r.status !== "Accepted" && r.status !== "Denied" && act("Reject merge request", X, "bg-destructive", () => setAsk({ what: "reject", id: r.id }))}
              {r.status === "Claimed" && act("Unclaim merge request", Minus, "bg-pending", () => unclaim.mutate({ id: r.id }))}
              <NewTabButton to={{ to: "/staff/merges/$id", params: { id: r.id } }} />
            </div>
          ) },
        ]}
        mobileRow={(r) => (
          <div className="bg-background-darker p-2 space-y-1">
            <h3><StatusTag item={r.status} /></h3>
            <div className="flex items-center gap-2">
              <div className="flex flex-col"><p className="text-xs">Primary user:</p><UserTags highContrast showFullName item={r.primary} /></div>
              <div className="flex flex-col"><p className="text-xs">Secondary user:</p><UserTags highContrast showFullName item={r.secondary} /></div>
            </div>
            <p className="text-right text-secondary-light text-xs">Created on {day(r.created)}</p>
          </div>
        )} />
      <div className="py-2">{pager}</div>
      {ask && <Confirm title={ask.what === "accept" ? "Accept Merge Request" : "Reject Merge Request"} text={"Are you sure you want to " + ask.what + " this merge request?" + (ask.what === "accept" ? " This action cannot be undone." : "")} onClose={() => setAsk(null)} onConfirm={() => (ask.what === "accept" ? accept : reject).mutate({ id: ask.id })} />}
    </div>
  );
}
