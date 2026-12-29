// AREDL's ItemSelector windows for the staff pages: "Select user", "Select Role", "Select Permissions", "Select Timezone", "Select Tags" ...
// A table with tick boxes, what you picked under it, and Cancel / Save.
import { useMemo, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { SearchBar } from "../aredl";
import { Pager } from "../Picker";
import { Box, CloseButton, Dialog } from "../SettingsDialog";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll";
import { Load } from "../Load";
import { ApiError } from "../NotFound";
import { DataTable } from "../ui/table";
import { TAGS } from "../../lib/tags";
import { PERMISSIONS, useScope, useStaff, useStaffSave, useUsers, zones, type ClanRef, type LevelTag, type Role, type StaffUser, type Zone } from "../../lib/staff";
import type { Mode } from "../../lib/url";
import { ClanTags, LevelTagTags, PermissionTags, UserTags, ZoneTags } from "./chips";

type Common<T> = { /** only one can be picked */ single?: boolean; initial: T[]; onSave: (picked: T[]) => void; onClose: () => void };

export function ItemSelector<T>({ title, items, idOf, head, cell, tags, search, per, isLoading, error, whole, below, single, initial, onSave, onClose }: Common<T> & {
  title: string; items: T[]; idOf: (x: T) => string; head: string; cell: (x: T) => ReactNode;
  /** the "Selected ...:" line */ tags?: (picked: T[], drop: (x: T) => void) => ReactNode;
  /** does this one match what was typed */ search?: (x: T, q: string) => boolean; per?: number; isLoading?: boolean; /** the list couldn't be read */ error?: unknown;
  /** something else than a table */ whole?: (picked: T[], flip: (x: T) => void) => ReactNode;
  /** under the table: what was typed, how many were found, and how to pick something else */ below?: (q: string, found: number, pick: (x: T) => void) => ReactNode;
}) {
  const [sel, setSel] = useState<T[]>(initial), [q, setQ] = useState(""), [page, setPage] = useState(1);
  const has = (x: T) => sel.some((y) => idOf(y) === idOf(x));
  const flip = (x: T) => setSel((s) => (s.some((y) => idOf(y) === idOf(x)) ? s.filter((y) => idOf(y) !== idOf(x)) : single ? [x] : [...s, x]));
  const found = useMemo(() => items.filter((x) => !search || !q.trim() || search(x, q.trim().toLowerCase())), [items, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = per ? Math.max(1, Math.ceil(found.length / per)) : 1, at = Math.min(page, pages);
  return (
    <Dialog title={title} onClose={onClose} noScroll headClass="pl-3" footer={<><CloseButton variant="secondary">Cancel</CloseButton><CloseButton onClick={() => onSave(sel)}>Save</CloseButton></>}>
      <ScrollArea className="min-h-0 flex-1 mr-1 pr-3">
        {error ? <ApiError error={error} /> : whole ? (isLoading ? <Load /> : whole(sel, flip)) : (
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-2 lg:gap-0 lg:flex-row lg:justify-between align-items">
              <div className="flex-1">{search && <SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} />}</div>
              <div className="flex items-center">{per && <Pager page={at} pages={pages} setPage={setPage} />}</div>
            </div>
            <DataTable className="p-2 lg:p-4" isLoading={isLoading} rows={per ? found.slice((at - 1) * per, at * per) : found} id={idOf} selected={has} onRow={flip}
              columns={[{ head: "", cell: (x) => <div className="h-full flex items-center justify-center"><Box on={has(x)} label={idOf(x)} /></div> }, { head, cell }]} />
            {below && <div className="flex justify-center">{below(q.trim(), found.length, flip)}</div>}
          </div>
        )}
      </ScrollArea>
      {tags && <div className="ml-6 py-2">{tags(sel, (x) => setSel((s) => s.filter((y) => idOf(y) !== idOf(x))))}</div>}
    </Dialog>
  );
}
const s = (single?: boolean) => (single ? "" : "s");
const Picked = ({ what, children }: { what: string; children: ReactNode }) => <div className="flex items-center gap-2">{"Selected " + what + ": "}{children}</div>;

export function UserSelector({ single, onlyPlaceholder, onlyVerified, showFullName, users, ...p }: Common<StaffUser> & { onlyPlaceholder?: boolean; onlyVerified?: boolean; showFullName?: boolean; /** instead of everyone */ users?: StaffUser[] }) {
  const { hasScope } = useScope(), q = useUsers(!users);
  const all = users || (q.data?.users || []).filter((u) => (onlyPlaceholder ? u.placeholder : !onlyVerified || !u.placeholder));
  const make = useStaffSave<{ name: string }, { user: StaffUser }>("adUserAdd", { loading: "Creating placeholder user...", success: "Placeholder user created!", error: "Failed to create placeholder user: " });
  return (
    <ItemSelector title={"Select user" + s(single)} items={all} idOf={(u) => u.name} head="Name" per={10} isLoading={!users && q.isPending} error={q.error} single={single}
      search={(u, t) => u.name.toLowerCase().includes(t) || (u.username || "").toLowerCase().includes(t)}
      cell={(u) => <UserTags className="bg-transparent text-secondary-foreground" disableClick highContrast item={u} showFullName={showFullName} />}
      tags={(l, drop) => <Picked what={"user" + s(single)}>{l.length ? <UserTags items={l} highContrast disableClick onRemove={drop} showFullName={showFullName} /> : "None"}</Picked>}
      below={(t, found, pick) => (users || onlyVerified || !hasScope("placeholder_create") || !t || (found && all.some((u) => u.name.toLowerCase() === t.toLowerCase())) ? null : (
        <Button type="button" disabled={make.isPending} variant="outline" className="gap-2 h-fit mt-2" onClick={() => make.mutate({ name: t }, { onSuccess: (r) => pick(r.user) })}>
          <Plus className="h-8 w-8" />{" "}
          <div className="flex flex-col"><p>Create placeholder user:</p><p className="italic">{t}</p></div>
        </Button>
      ))} {...p} />
  );
}
export function ClanSelector({ single, ...p }: Common<ClanRef>) {
  const q = useStaff<{ clans: ClanRef[] }>("adGetClans");
  return (
    <ItemSelector title={"Select clan" + s(single)} items={q.data?.clans || []} idOf={(c) => c.id} head="Name" per={20} isLoading={q.isPending} error={q.error} single={single}
      search={(c, t) => (c.tag + " " + c.name).toLowerCase().includes(t)} cell={(c) => <ClanTags className="bg-transparent text-secondary-foreground" disableClick highContrast showFullName item={c} />}
      tags={(l, drop) => <Picked what={"clan" + s(single)}>{l.length ? <ClanTags disableClick highContrast items={l} onRemove={drop} /> : "None"}</Picked>} {...p} />
  );
}
export function RoleSelector({ single, except, ...p }: Common<Role> & { /** for "Inherits From Role": not the role being edited, and only roles that have permissions */ except?: string | true }) {
  const q = useStaff<{ roles: Role[] }>("adGetRoles"), list = (q.data?.roles || []).filter((r) => !r.fixed && r.id !== except && !(except && r.id.startsWith("t:"))).sort((a, b) => b.level - a.level);
  return <ItemSelector title={"Select Role" + s(single)} items={list} idOf={(r) => r.id} head="Role" isLoading={q.isPending} error={q.error} single={single} cell={(r) => <div className="flex items-center gap-2"><p className="text-secondary-foreground bg-transparent">{r.name}</p></div>} {...p} />;
}
export function PermissionSelector({ single, allowed, ...p }: Common<string> & { allowed?: (x: string) => boolean }) {
  return (
    <ItemSelector title={"Select Permission" + s(single)} items={Object.keys(PERMISSIONS).filter((x) => !allowed || allowed(x))} idOf={(x) => x} head="Permission" single={single}
      cell={(x) => <><PermissionTags item={x} highContrast disableClick /><p className="text-secondary-light text-sm">{PERMISSIONS[x]}</p></>}
      tags={(l, drop) => <Picked what={"permission" + s(single)}>{l.length ? <PermissionTags highContrast disableClick items={l} onRemove={drop} /> : "None"}</Picked>} {...p} />
  );
}
export function ZoneSelector(p: Common<Zone>) {
  return (
    <ItemSelector title="Select Timezone" items={zones()} idOf={(z) => z.name} head="Timezone" single
      search={(z, t) => (z.name + " " + z.alternativeName + " " + z.abbreviation).toLowerCase().replace(/_/g, " ").includes(t.replace(/_/g, " "))} cell={(z) => <ZoneTags item={z} highContrast disableClick />}
      tags={(l, drop) => <Picked what="timezone">{l.length ? <ZoneTags highContrast disableClick items={l} onRemove={drop} /> : "None"}</Picked>}
      below={(t, found) => (found || !t ? null : <p className="italic text-gray-500">No timezones found matching &quot;{t}&quot;</p>)} {...p} />
  );
}
export const TAG_GROUPS = [...new Set([...TAGS.classic, ...TAGS.platformer].map((t) => t.category))];
/** AREDL's "Select Tags": every tag under its category */
export function LevelTagSelector({ list, ...p }: Common<LevelTag> & { list: Mode }) {
  const q = useStaff<{ classic: LevelTag[]; platformer: LevelTag[] }>("adGetTags"), items = q.data?.[list] || TAGS[list], groups = [...new Set([...TAG_GROUPS, ...items.map((t) => t.category)])];
  return (
    <ItemSelector title="Select Tags" items={items} idOf={(t) => t.name} head="Tag" cell={(t) => <LevelTagTags item={t} highContrast disableClick />}
      whole={(sel, flip) => !items.length ? <p className="text-secondary-light">No tags available.</p> : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {groups.map((g) => (
            <section key={g} className="min-w-0">
              <h4 className="mb-3 border-b border-secondary-light/30 pb-2 font-semibold text-secondary-foreground">{g}</h4>
              <div className="flex flex-col items-start gap-2">
                {items.filter((t) => t.category === g).map((t) => (
                  <div key={t.name} className="flex items-center gap-2">
                    <Box on={sel.some((x) => x.name === t.name)} onClick={() => flip(t)} label={t.name} />
                    <LevelTagTags item={t} highContrast onClick={flip} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      tags={(l, drop) => <Picked what="tags">{l.length ? <LevelTagTags highContrast disableClick items={l} onRemove={drop} /> : "None"}</Picked>} {...p} />
  );
}
