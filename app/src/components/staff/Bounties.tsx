// AREDL's staff windows of the Bounty Board: "Post Bounty" and "Edit Bounty".
import { useState } from "react";
import { Trash } from "lucide-react";
import { z } from "zod";
import type { Level } from "../../lib/api";
import { useLevels, useStaffSave, type StaffLevel } from "../../lib/staff";
import type { Mode } from "../../lib/url";
import { Confirm } from "../SettingsDialog";
import { FieldsDisabledProvider, submits } from "../useAppForm";
import { Button } from "../ui/button";
import { useStaffForm } from "./form";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "./Sheet";

export type StaffBounty = { id: string; type: string; difficulty: string; level: StaffLevel; start: number; end: number | null; target: number | null; is_target_public: boolean; completions: number };
const TYPES = ["Bounty", "Weekly", "Monthly", "Event"], DIFFICULTIES = ["Easy", "Medium", "Hard"], DAY = 86400000;

export function BountySheet({ open, onOpenChange, bounty: b, list, onDeleted }: SheetState & { bounty?: StaffBounty; list: Mode; onDeleted?: () => void }) {
  const levels = useLevels(list), [asking, setAsking] = useState(false), did = b ? "updated" : "created", now = () => Math.floor(Date.now() / 60000) * 60000;
  const values = { bounty_type: (b?.type ?? null) as string | null, bounty_difficulty: (b?.difficulty ?? null) as string | null, level: (b ? { id: b.level.id, name: b.level.name } : null) as Pick<Level, "id" | "name"> | null, start_date: (b?.start ?? now()) as number | null, end_date: (b?.end ?? null) as number | null, target_submissions: (b?.target ?? null) as number | null, is_target_public: (b?.is_target_public ?? false) as boolean | null };
  const save = useStaffSave<Record<string, unknown>>("adBountySave", { loading: (b ? "Updating" : "Creating") + " bounty...", error: "Failed to " + (b ? "update" : "create") + " bounty: ", success: "Bounty " + did + " successfully" }, () => { onOpenChange(false); if (!b) form.reset({ ...values, start_date: now() }); });
  const del = useStaffSave<{ id: string }>("adBountyDel", { loading: "Deleting bounty...", error: "Failed to delete bounty: ", success: "Bounty deleted successfully" }, () => { onOpenChange(false); onDeleted?.(); }), busy = save.isPending || del.isPending;
  const form = useStaffForm({
    formId: (b ? "edit" : "add") + "-bounty-staff", defaultValues: values,
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ bounty_type: z.string({ error: "No bounty type selected." }), bounty_difficulty: z.string({ error: "No bounty difficulty selected." }), level: z.custom((l) => !!l, "No level selected."), start_date: z.number({ error: "No start date selected." }), end_date: z.number().nullable(), target_submissions: z.number().int().min(1, "Target submissions must be a positive integer.").nullable(), is_target_public: z.any() }).superRefine((v, x) => { if (v.end_date && v.end_date <= v.start_date) x.addIssue({ code: "custom", path: ["end_date"], message: "End date must be after start date." }); }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ ...(b ? { id: b.id } : {}), type: v.bounty_type, difficulty: v.bounty_difficulty, level: v.level?.id, start: v.start_date, end: v.end_date, target: v.target_submissions, is_target_public: !!v.is_target_public }).catch(() => {}),
  });
  // a weekly bounty ends after 7 days, a monthly one after 30
  const ends = (type: string | null) => { const start = form.state.values.start_date; if (start) form.setFieldValue("end_date", type === "Weekly" ? start + 7 * DAY : type === "Monthly" ? start + 30 * DAY : null); };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={b ? "Edit Bounty" : "Post Bounty"} sub={b ? "Update this existing bounty." : "Add a new bounty to the board."} className="overflow-y-scroll">
      <FieldsDisabledProvider value={busy}>
        <form id={(b ? "edit" : "add") + "-bounty-staff"} onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="bounty_type" listeners={{ onChange: ({ value }) => ends(value) }}>{(x) => <x.DropdownField options={TYPES} label="Bounty Type" required placeholder="Select a type" />}</form.AppField>
            <form.AppField name="bounty_difficulty">{(x) => <x.DropdownField options={DIFFICULTIES} label="Bounty Difficulty" labelNotes="An estimate of how hard the level of this bounty is." classname="w-fit" required placeholder="Select a difficulty" />}</form.AppField>
            <form.AppField name="level">{(x) => <x.LevelField levels={levels} label="Level" required placeholder="Select level" />}</form.AppField>
            <form.AppField name="start_date">{(x) => <x.DateTimeField label="Start Date" required labelNotes="The date after which this bounty is active. Every record sent in after this date and, if set, before the end date counts towards this bounty." />}</form.AppField>
            <form.AppField name="end_date">{(x) => <x.DateTimeField label="End Date" labelNotes="The date until which this bounty is active. If unset, any record sent in after the start date counts towards this bounty." />}</form.AppField>
            <form.AppField name="target_submissions">{(x) => <x.NumberField label="Target Submissions Count" labelNotes="If set, this bounty is closed by itself once this many submissions for this level have been accepted (counted after the start date)." placeholder="Target count" />}</form.AppField>
            <form.AppField name="is_target_public">{(x) => <x.CheckboxField label="Public target" labelNotes="Whether or not the target submissions count, if set, should be visible to users, or only to staff." />}</form.AppField>
          </SheetFields>
          <SheetFooter>
            {b ? (
              <div className="w-full flex gap-2">
                <form.AppForm><form.SubscribeButton label="Edit Bounty" classname="w-2/3" /></form.AppForm>
                <Button disabled={busy} variant="destructive" type="button" onClick={() => setAsking(true)}><Trash /> Delete bounty</Button>
              </div>
            ) : <form.AppForm><form.SubscribeButton label="Create Bounty" classname="w-11/12" /></form.AppForm>}
          </SheetFooter>
        </form>
      </FieldsDisabledProvider>
      {asking && b && <Confirm title="Delete bounty" text="Are you sure you want to delete this bounty? This action cannot be undone." onClose={() => setAsking(false)} onConfirm={() => del.mutate({ id: b.id })} />}
    </Sheet>
  );
}
