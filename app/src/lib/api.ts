import { isCancelledError } from "@tanstack/react-query";
import { queryClient } from "./query";
// Reads the Timmylist public API (functions/api/v2 in this repo), the same data the old site shows.
export const API = "/api/v2";

export type LevelRef = { id: number | string; position: number | null; name: string };
export type Level = LevelRef & {
  points: number; pending: boolean; legacy?: boolean; upcoming?: boolean; platformer?: boolean; level_id: number | null; verifier: string | null; publisher: string | null;
  creators: string[]; tags: string[]; song: { name: string | null; newgrounds_id: number | null; url: string | null };
  thumbnail: string | null; youtube_id?: string | null; url: string;
  nlw_tier?: string | null; edel_enjoyment?: number | null; is_edel_pending?: boolean; gddl_tier?: number | null; records_count?: number; created_at?: string | null;
  custom_copies?: { id: number | string; type: string | null; notes: string | null }[];
};
export type Record = {
  level: LevelRef | null; submitted_by: { name: string; country: string; clan_tag: string | null };
  video_url: string | null; youtube_id: string | null; is_verification: boolean; achieved_at: string | null;
};
export type LevelDetails = Level & { description: string | null; verification: Record | null; records_count: number; records: Record[]; packs: { name: string; tier: string }[] };
export type Badge = { code: string; tier: number; tiers?: number; title: string; description: string; icon: string; section: string; unlocked?: boolean; unlocked_at?: string | null; earned_for?: string | null; progress?: { value: number; max: number } };
export type BadgeSet = { name: string; featured_badge: Badge | null; single: Badge[]; global: { code: string; tiers: Badge[] }[]; tags: { code: string; tiers: Badge[] }[] };
export type LeaderboardEntry = {
  featured_badge?: Badge | null;
  name: string; rank: number | null; country: string; country_name: string; clan: { tag: string | null; name: string | null } | null;
  total_points: number; level_points: number; pack_points: number; extremes: number; verifications: number; hardest: LevelRef | null; url: string;
};
/** what AREDL writes before a level's name: "#5 ", "Legacy - " or "Pending - " */
export const levelPrefix = (l: { position: number | null; legacy?: boolean }) => (l.position ? "#" + l.position + " " : l.legacy ? "Legacy - " : "Pending - ");
export type LevelUpdate = { id: string; t: string; d: string; x: string };
export type Profile = LeaderboardEntry & { records: Record[]; packs: { name: string; tier: string; points: number }[]; created: LevelRef[] };
export type Pack = { name: string; tier: string; points: number; levels: (LevelRef & { points: number })[] };
export type Change = { date: string | null; kind: "placed" | "raised" | "lowered" | "removed" | "legacy" | "unlegacy" | null; level: { id: number | null; name: string | null }; from: number | null; to: number | null; above: { id: number; name: string } | null; below: { id: number; name: string } | null; platformer?: boolean };
export type TeamGroup = { role: string; members: string[] };
export type LeaderboardPage = { data: LeaderboardEntry[]; page: number; per_page: number; pages: number; total: number };

// The API writes full https://www.timmylist.org/... links; make our own files relative so previews and local builds work.
const SITE = /^https:\/\/www\.timmylist\.org(?=\/)/;
export function get<T>(path: string): Promise<T> {
  // cached through TanStack Query (lib/query.ts); identical reads made at the same time share one request
  const read = () => queryClient.fetchQuery({ queryKey: ["v2", path], queryFn: () => load<T>(path) });
  // clearReads() can drop a read that is still on its way: ask again instead of showing "CancelledError"
  const go = (left: number): Promise<T> => read().catch((e) => { if (isCancelledError(e)) return left > 0 ? go(left - 1) : load<T>(path); throw e; });
  return go(5);
}

async function load<T>(path: string): Promise<T> {
  const r = await fetch(API + path, { headers: { accept: "application/json" } });
  if (r.status === 429) throw new Error("You are being rate limited. Please try again later.");
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.message || "Request failed (" + r.status + ")");
  const t = await r.text();
  return JSON.parse(t, (k, v) => (k === "thumbnail" && typeof v === "string" ? v.replace(SITE, "") : v));
}
