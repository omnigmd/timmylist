import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { levelPrefix } from "../lib/api";
import { useList, type Mode } from "../lib/url";
import { dayTime, useStaff, useStaffSave, type StaffUser } from "../lib/staff";
import type { Level } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Load } from "../components/Load";
import { ApiError } from "../components/NotFound";
import { Box } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { UserTags } from "../components/staff/chips";
import { DiscordLink, Notice, fmtTime, listParam } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { Separator } from "../components/ui/separator";
import { VideoPlayer } from "../components/VideoPlayer";
import { recSchema, type RecRow } from "./staff.records.index";

// AREDL's record page: the video, everything about the record, "Edit Record" and its submission
export const Route = createFileRoute("/staff/records/$id")({ component: Page });

type Rec = RecRow & { submission: string };
function Page() {
  const { id } = Route.useParams(), q = useStaff<{ record: Rec; own: boolean }>("adGetRec", { id }), A = useAuth(), [list, setList] = useList(), [editing, setEditing] = useState(false), r = q.data?.record;
  useEffect(() => { const m = r?.level.platformer ? "platformer" : "classic"; if (r && m !== list) setList(m); }, [r?.level.platformer]); // eslint-disable-line react-hooks/exhaustive-deps
  if (q.isPending) return <div className="flex min-h-[60vh] items-center justify-center"><Load /></div>;
  if (!r) return <ApiError error={q.error} />;
  const own = !!q.data?.own && !A.isAdmin, row = "flex items-center gap-2";
  return (
    <>
      {own && <Notice bad className="px-2 py-2">You cannot edit your own record.</Notice>}
      <div className="flex flex-col my-4 gap-4">
        <div className="flex flex-col xl:flex-row w-full items-center justify-center gap-4">
          <div className="w-full xl:w-1/2 h-full rounded-xl"><VideoPlayer videoUrl={r.video} /></div>
          <div className="max-xl:w-full xl:w-5/12 xl:border-l-2 xl:border-secondary-light p-2 xl:pl-6 xl:ml-6">
            <h2 className="text-3xl font-semibold leading-tight">
              <span className="text-secondary-light">{levelPrefix(r.level).trim()}</span>{" "}
              <Link to="/list/$id" params={{ id: String(r.level.id) }} search={listParam(list)} target="_blank">{r.level.name}</Link>
            </h2>
            <div className="flex flex-col">
              <h3 className="font-bold">Submitted by:</h3>
              <div className={row}><UserTags highContrast item={r.user} showFullName />{r.user.discord && <DiscordLink id={r.user.discord} />}</div>
            </div>
            <Separator className="my-2" />
            <div className="flex flex-col xl:flex-row xl:justify-between">
              <div>
                <div className="flex gap-8">
                  <div className="flex flex-col"><h3 className="font-bold">Device:</h3><p>{r.mobile ? "Mobile" : "PC"}</p></div>
                  {!!r.ct && <div className="flex flex-col"><h3 className="font-bold">Completion time:</h3><p>{fmtTime(r.ct)}</p></div>}
                </div>
                <div className="flex flex-col">
                  <h3 className="font-bold">Completion link:</h3>
                  {r.video ? <a href={r.video} target="_blank" rel="noopener noreferrer" className="text-blue-500 underline break-all hover:text-blue-700">{r.video}</a> : "N/A"}
                </div>
                <div className={row}><h3 className="font-bold">Verification:</h3><Box on={r.verification} label="Verification" className="pointer-events-none" /></div>
                <div className={row}><h3 className="font-bold">Hidden video:</h3><Box on={r.hidden} label="Hidden video" className="pointer-events-none" /></div>
                {!!r.ct && <div className={row}><h3 className="font-bold">Completion Time Verified:</h3><Box on={r.ct_verified} label="Completion Time Verified" className="pointer-events-none" /></div>}
                <div className="flex gap-2"><h3 className="font-bold">Achieved on:</h3>{dayTime(r.achieved)}</div>
              </div>
            </div>
            <Separator className="my-2" />
            <div className="flex flex-col gap-2">
              <Button className="w-full" onClick={() => setEditing(true)}>Edit Record</Button>
              {r.submission && <Link to="/staff/submissions/$id" params={{ id: r.submission }} search={listParam(list)} target="_blank"><Button className="w-full" variant="secondary">Open corresponding submission <ExternalLink /></Button></Link>}
            </div>
          </div>
        </div>
      </div>
      <EditRecord open={editing} onOpenChange={setEditing} rec={r} list={list} own={own} />
    </>
  );
}

function EditRecord({ open, onOpenChange, rec: r, list, own }: SheetState & { rec: Rec; list: Mode; own: boolean }) {
  const save = useStaffSave<Record<string, unknown>>("adRecSave", { loading: "Updating record...", success: "Record updated successfully!", error: "Failed to update record: " }, () => onOpenChange(false));
  const values = { submitted_by: r.user as StaffUser | null, level: r.level as unknown as Level | null, video_url: (r.video || null) as string | null, mobile: r.mobile as boolean | null, completion_time: (r.ct || null) as number | null, is_verification: r.verification, hide_video: r.hidden, completion_time_verified: r.ct_verified, achieved_at: (r.achieved || null) as number | null };
  const form = useStaffForm({
    formId: "edit-record-staff", defaultValues: values, validators: { onChangeAsyncDebounceMs: 500, onChange: recSchema(list, true) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ id: r.id, video: v.video_url || "", mobile: v.mobile, ct: v.completion_time, verification: v.is_verification, hidden: v.hide_video, ...(list === "platformer" ? { ct_verified: v.completion_time_verified } : {}), achieved: v.achieved_at }).catch(() => {}),
  });
  useEffect(() => { form.reset(values); }, [JSON.stringify(values)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Edit record" sub="Update this record.">
      <form id="edit-record-staff" onSubmit={submits(form)}>
        <FieldsDisabledProvider value={own || save.isPending}>
          <h3 className="text-xl font-semibold ml-4 mt-4">Submission info</h3>
          <p className="ml-4">This will update the existing record for this submitter/level pair.</p>
          <SheetFields>
            <form.AppField name="video_url">{(x) => <x.URLField label="Completion Link" placeholder="Video link to the completion" />}</form.AppField>
            <form.AppField name="mobile">{(x) => <x.DropdownBooleanField optionDisabled="PC" optionEnabled="Mobile" label="Device" required placeholder="Device used" />}</form.AppField>
            {list === "platformer" && <form.AppField name="completion_time">{(x) => <x.CompletionTimeField label="Completion Time" required />}</form.AppField>}
          </SheetFields>
          <h3 className="text-xl font-semibold ml-4 mt-4">Record info</h3>
          <SheetFields>
            <form.AppField name="is_verification">{(x) => <x.CheckboxField label="Verification" switchLabel="Whether this submission should be considered the level's verification or not." />}</form.AppField>
            <form.AppField name="hide_video">{(x) => <x.CheckboxField label="Hide Video" switchLabel="Whether the video for this submission should be hidden on the public website or not." />}</form.AppField>
            {list === "platformer" && <form.AppField name="completion_time_verified">{(x) => <x.CheckboxField label="Completion Time Verified" switchLabel="Whether the completion time of this record was checked. Without it, the record is listed below the verified ones on the level's page, and its time isn't shown there." />}</form.AppField>}
            <form.AppField name="achieved_at">{(x) => <x.DateTimeField label="Achieved date" labelNotes="When this record was achieved. This is used for records ordering" />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Save changes" classname="w-11/12" /></form.AppForm></SheetFooter>
        </FieldsDisabledProvider>
      </form>
    </Sheet>
  );
}
