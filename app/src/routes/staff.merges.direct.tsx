import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useScope, useStaff, useStaffSave, type StaffUser } from "../lib/staff";
import { Load } from "../components/Load";
import { Confirm } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { Summary, type UserSummary } from "../components/staff/Summary";

// AREDL's direct merge: pick both users yourself
export const Route = createFileRoute("/staff/merges/direct")({ component: Direct });
function One({ user }: { user: StaffUser | null }) {
  const q = useStaff<{ user: UserSummary }>("adGetSummary", { name: user?.name || "" }, !!user);
  return !user ? null : q.isPending ? <Load /> : q.data ? <div className="mt-2"><Summary user={q.data.user} /></div> : null;
}
function Direct() {
  const { hasScope } = useScope(), [ask, setAsk] = useState<{ primary: string; secondary: string } | null>(null);
  const merge = useStaffSave<{ primary: string; secondary: string }>("adMergeDirect", { loading: "Merging users...", error: "Failed to merge users: ", success: "Users merged successfully" }, () => form.reset());
  const form = useStaffForm({ defaultValues: { primary: null as StaffUser | null, secondary: null as StaffUser | null }, onSubmit: ({ value: v }) => { if (v.primary && v.secondary && v.primary.name !== v.secondary.name) setAsk({ primary: v.primary.name, secondary: v.secondary.name }); } });
  if (!hasScope("direct_merge")) return null;
  return (
    <FieldsDisabledProvider value={merge.isPending}>
      <form id="direct-merge" onSubmit={submits(form)}>
        <div className="flex flex-col lg:flex-row gap-4 w-full">
          <div className="w-full border rounded-lg p-4">
            <h2>Primary User</h2><p className="mb-2">This user will be kept after the merge</p>
            <form.AppField name="primary">{(x) => <x.UserField hideLabelAndErrors tagOptions={{ showFullName: true }} classname="w-fit" />}</form.AppField>
            <form.Subscribe selector={(s) => s.values.primary}>{(u) => <One user={u} />}</form.Subscribe>
          </div>
          <div className="w-full border rounded-lg p-4">
            <h2>Secondary User</h2><p className="mb-2">This user will have all its data merged into the primary user, and will then be deleted.</p>
            <form.AppField name="secondary">{(x) => <x.UserField hideLabelAndErrors onlyPlaceholder tagOptions={{ showFullName: true }} classname="w-fit" />}</form.AppField>
            <form.Subscribe selector={(s) => s.values.secondary}>{(u) => <One user={u} />}</form.Subscribe>
          </div>
        </div>
        <div className="p-4 flex gap-4 justify-center"><form.AppForm><form.SubscribeButton label="Merge Users" /></form.AppForm></div>
      </form>
      {ask && <Confirm title="Merge Users" text={"Are you sure you want to merge " + ask.secondary + " into " + ask.primary + "? This action cannot be undone."} onClose={() => setAsk(null)} onConfirm={() => merge.mutate(ask)} />}
    </FieldsDisabledProvider>
  );
}
