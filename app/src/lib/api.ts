import { isCancelledError } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { justSaved, queryClient } from "./query";
// Reads the Timmylist public API (functions/api/v2 in this repo), the same data the old site shows.
export const API = "/api/v2";

export type LevelRef = { id: number | string; position: number | null; name: string };
export type Level = LevelRef & {
  points: number; pending: boolean; legacy?: boolean; upcoming?: boolean; platformer?: boolean; level_id: number | null; verifier: string | null; publisher: string | null;
  creators: string[]; tags: string[]; song: { name: string | null; newgrounds_id: number | null; url: string | null };
  thumbnail: string | null; url: string;
  /** its verification, or another completion while that has no video */
  video_url?: string | null;
  nlw_tier?: string | null; edel_enjoyment?: number | null; is_edel_pending?: boolean; gddl_tier?: number | null; records_count?: number; created_at?: string | null;
  /** where a pending level is expected to land, and whether its records need raw footage */
  nlw_tier_estimate?: string | null; requires_raw_footage?: boolean;
  custom_copies?: { id: number | string; type: string | null; notes: string | null; status?: "Allowed" | "Banned"; published?: boolean }[];
};
export type Record = {
  level: LevelRef | null; submitted_by: { name: string; country: string; clan_tag: string | null };
  video_url: string | null; youtube_id: string | null; is_verification: boolean; achieved_at: string | null;
  mobile?: boolean; completion_time?: number | null; /** a platformer time in milliseconds; staff can say that it isn't verified */ completion_time_verified?: boolean;
};
export type LevelDetails = Level & { description: string | null; verification: Record | null; records_count: number; records: Record[]; packs: { name: string; tier: string; tier_color: string }[] };
export type Badge = { code: string; tier: number; tiers?: number; title: string; description: string; icon: string; section: string; unlocked?: boolean; unlocked_at?: string | null; earned_for?: string | null; progress?: { value: number; max: number } };
export type BadgeSet = { name: string; featured_badge: Badge | null; single: Badge[]; global: { code: string; tiers: Badge[] }[]; tags: { code: string; tiers: Badge[] }[] };
/** AREDL's account status: 0 normal, 1 unranked but counting for country and clan, 2 unranked, 3 banned */
export type LeaderboardEntry = {
  account_status?: number;
  featured_badge?: Badge | null;
  name: string; rank: number | null; country: string; country_name: string; clan: { tag: string | null; name: string | null } | null;
  total_points: number; level_points: number; pack_points: number; extremes: number; verifications: number; hardest: LevelRef | null; url: string;
};
/** what AREDL writes before a level's name: "#5 ", "Legacy - " or "Pending - " */
export const levelPrefix = (l: { position: number | null; legacy?: boolean }) => (l.position ? "#" + l.position + " " : l.legacy ? "Legacy - " : "Pending - ");
export type LevelUpdate = { id: string; t: string; d: string; x: string };
/** AREDL's rank object: with packs, points only, levels beaten and hardest level; on the whole list and in the player's country */
export type Ranks = { [k in "rank" | "raw_rank" | "extremes_rank" | "hardest_rank" | "country_rank" | "country_raw_rank" | "country_extremes_rank" | "country_hardest_rank"]: number };
export type Profile = LeaderboardEntry & { ranks: Ranks | null; records: Record[]; packs: { name: string; tier: string; points: number }[]; /** the levels they made: as one of the creators, as the publisher, or both */ created: (LevelRef & { created: boolean; published: boolean })[] };
export type Pack = { name: string; /** the ID of its tier, and what that tier is called and looks like */ tier: string; tier_name: string; tier_color: string; tier_placement: number; points: number; platformer?: boolean; levels: (LevelRef & { points: number })[] };
export type Change = { date: string | null; kind: "placed" | "pending" | "raised" | "lowered" | "swapped" | "removed" | "legacy" | "unlegacy" | null; level: { id: number | null; name: string | null }; from: number | null; to: number | null; above: { id: number; name: string } | null; below: { id: number; name: string } | null; other: { id: number; name: string } | null; platformer?: boolean };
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

/** when that answer was read from the server (for "Last updated ...") */
export const readAt = (path: string) => queryClient.getQueryState(["v2", path])?.dataUpdatedAt || Date.now();

async function load<T>(path: string): Promise<T> {
  const saved = justSaved(), url = API + path + (saved ? (path.includes("?") ? "&" : "?") + "since=" + saved : "");
  const r = await fetch(url, { headers: { accept: "application/json" } });
  if (r.status === 429) throw Object.assign(new Error("You are being rate limited. Please try again later."), { status: 429 });
  if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => null))?.message || "Request failed (" + r.status + ")"), { status: r.status });
  const t = await r.text();
  return JSON.parse(t, (k, v) => (k === "thumbnail" && typeof v === "string" ? v.replace(SITE, "") : v));
}

/** For page loaders: something that doesn't exist shows the page's own "not found" text, any other problem the error page. */
export const orNotFound = (e: unknown): never => { if ((e as { status?: number } | null)?.status === 404) throw notFound(); throw e; };
