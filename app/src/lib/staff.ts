// What the admin panel reads and saves: every page asks /api/social for its own list (functions/_lib/staff.js), through TanStack Query
// like the rest of the site, and shows AREDL's pop-ups when something is saved.
import { useMemo } from "react";
import { useRouter } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./auth";
import { get, type Level } from "./api";
import { act, type ToastMessages } from "../components/Toaster";
import type { Mode } from "./url";

export type SubStatus = "Pending" | "Claimed" | "UnderConsideration" | "UnderReview" | "CopyReview" | "Denied" | "Accepted";
export const SUB_STATUSES: SubStatus[] = ["Pending", "Claimed", "UnderConsideration", "UnderReview", "CopyReview", "Denied", "Accepted"];
export const MOD_MENUS = ["None", "Mega Hack v9", "Mega Hack v8", "Mega Hack v7", "Mega Hack v6", "QOLMod", "Eclipse", "iCreate", "Prism Menu", "GDHM", "GDH", "Other (specify in notes)"];
/** a player: `name` is the name on the list, `username` their account's name when that is another one */
export type StaffUser = { name: string; username?: string; uid?: string; discord?: string };
export type StaffLevel = { id: number; name: string; position: number | null; legacy?: boolean; platformer?: boolean; level_id?: number | null; requires_raw_footage?: boolean; /** no longer on the list */ gone?: boolean };
export type ClanRef = { id: string; tag: string; name: string };
export type LevelTag = { name: string; description: string; category: string };
export type Role = { id: string; name: string; level: number; hidden: boolean; users: StaffUser[]; perms: string[]; /** the admins: all permissions, only the owner can change who they are */ fixed?: boolean };
export type Zone = { name: string; alternativeName: string; abbreviation: string; offset: number };

/** AREDL's permissions with its explanations; the ones for things the Timmylist doesn't have are left out */
export const PERMISSIONS: { [k: string]: string } = {
  level_modify: "Allows placing and editing levels on the list",
  level_custom_copies_modify: "Allows editing custom copy IDs for a level",
  level_updates_modify: "Allows editing updates for a level (nerfs, buffs, balances, etc.)",
  level_notes_modify: "Allows editing public or reviewer notes for a level",
  level_tags_modify: "Allows adding and removing tags on levels",
  tag_modify: "Allows creating, editing, and deleting tags",
  record_modify: "Allows editing existing records for a level",
  pack_tier_modify: "Allows editing pack tiers",
  pack_modify: "Allows editing pack and their levels",
  placeholder_create: "Allows creating an empty placeholder user account",
  user_modify: "Allows editing user names, country, etc",
  user_ban: "Allows banning a user",
  role_assign: "Allows assigning roles below your highest role to users",
  role_modify: "Allows editing roles and permissions below your highest role",
  merge_review: "Allows reviewing merge requests submitted through the site",
  direct_merge: "Allows directly merging two users",
  clan_modify: "Allows editing clans and their members",
  submission_review: "Allows reviewing submissions",
  submission_edit_non_self_claimed: "Allows editing submissions that you do not have claimed through the claim system",
  submission_edit_with_raw_footage: "Allows editing submissions that have raw footage attached",
  submission_see_statistics: "Allows seeing submission statistics (total and own)",
  submission_see_other_reviewer_statistics: "Allows seeing other reviewers' statistics. Otherwise, you can only see your own.",
  shift_manage: "Allows editing reviewers shifts",
  shift_create_own: "Allows editing your own shifts",
  submission_status_manage: "Allows opening/closing new submissions and editing submissions claim settings.",
  maintenance_run: "Allows manually running scheduled actions",
  bounty_manage: "Allows editing weekly, monthly, event and bounty levels",
  view_audit_log: "Allows viewing the website audit log",
};

type Answer = { ok?: boolean; message?: string };
/** one list or page of the admin panel. `a` starts with adGet, so the site knows that nothing is saved by it */
export function useStaff<T>(a: `adGet${string}`, body: Record<string, unknown> = {}, on = true) {
  const A = useAuth();
  return useQuery(queryOptions({
    queryKey: ["staff", a, body], enabled: on && A.ready && !!A.user, staleTime: 15_000,
    queryFn: async () => { const r = await A.call<T>(a, body); if (!r?.ok) throw Object.assign(new Error(r?.message || "Something went wrong."), { status: (r as { status?: number } | null)?.status }); return r as T & Answer; },
  }));
}
/** saves something: AREDL's pop-ups while it runs, then every list of the panel and the page you are on are read again */
export function useStaffSave<V extends Record<string, unknown>, R = Answer>(a: string, messages: ToastMessages<R & Answer>, done?: (r: R & Answer, v: V) => void) {
  const A = useAuth(), qc = useQueryClient(), router = useRouter();
  return useMutation({
    mutationFn: async (v: V) => {
      const r = await act<R & Answer>(messages, () => A.call<R>(a, v) as Promise<R & Answer>);
      if (r.ok === false) throw new Error(r.message || "Something went wrong.");
      return r;
    },
    onSuccess: (r, v) => { done?.(r, v); router.invalidate(); return qc.invalidateQueries({ queryKey: ["staff"] }); },
  });
}

/** what the signed-in person may do */
export function useScope() {
  const A = useAuth();
  return useMemo(() => ({ hasScope: (p: string) => A.isAdmin || A.perms.includes(p), admin: A.isAdmin }), [A.isAdmin, A.perms]);
}

/** the levels of one list, for the level pickers */
export function useLevels(list: Mode) {
  const q = useQuery({ queryKey: ["staff", "levels"], queryFn: () => get<Level[]>("/levels"), staleTime: 60_000 });
  return useMemo(() => (q.data || []).filter((l) => !l.upcoming && !!l.platformer === (list === "platformer")), [q.data, list]);
}
export type UserRow = StaffUser & { country: string; clan: ClanRef | null; created_at: number; status: number; placeholder: boolean; picture: string; records: number };
export const useUsers = (on = true) => useStaff<{ users: UserRow[] }>("adGetUsers", {}, on);

let ZONES: Zone[] | null = null;
/** every time zone, from west to east: { "America/New_York", "Eastern Time", "ET" } */
export function zones(): Zone[] {
  if (ZONES) return ZONES;
  const now = new Date(), part = (z: string, style: "longGeneric" | "shortGeneric" | "longOffset") => { try { return new Intl.DateTimeFormat("en-US", { timeZone: z, timeZoneName: style }).formatToParts(now).find((p) => p.type === "timeZoneName")?.value || z; } catch { return z; } };
  const names: string[] = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") || [myZone()];
  ZONES = [...new Set(["UTC", ...names])].map((name) => {
    const m = /GMT(?:([+-])(\d{2}):(\d{2}))?/.exec(part(name, "longOffset")), offset = m?.[1] ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
    return { name, alternativeName: name === "UTC" ? "Coordinated Universal Time" : part(name, "longGeneric"), abbreviation: name === "UTC" ? "UTC" : part(name, "shortGeneric"), offset };
  }).sort((a, b) => a.offset - b.offset || a.alternativeName.localeCompare(b.alternativeName));
  return ZONES;
}
export const myZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };

/** AREDL's useFormatDate / useFormatDateTime */
export const day = (t: number | null | undefined) => (t ? new Date(t).toLocaleDateString() : "N/A");
export const dayTime = (t: number | null | undefined) => (t ? new Date(t).toLocaleString() : "N/A");
