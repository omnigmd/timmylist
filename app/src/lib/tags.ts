// AREDL's tags, in AREDL's order with their categories and descriptions (api.aredl.net/v2/api/{aredl,arepl}/tags).
// The same file feeds /api/v2/tags; staff pick from these in the level editor.
import { useQuery } from "@tanstack/react-query";
import { get } from "./api";
import data from "../../../functions/_lib/tags.json";
export type Tag = { name: string; description: string; category: string };
export const TAGS: { classic: Tag[]; platformer: Tag[] } = data as never;
/** the tags as they are now: staff can add, rename and describe them */
export function useTags(platformer = false): Tag[] {
  const list = platformer ? "platformer" : "classic";
  return useQuery({ queryKey: ["tags", list], queryFn: () => get<Tag[]>("/tags?list=" + list), staleTime: 600_000, placeholderData: TAGS[list] }).data || TAGS[list];
}
export const tagDescription = (tags: Tag[], tag: string): string | undefined => (tags.find((t) => t.name === tag) ?? tags.find((t) => t.name.toLowerCase() === tag.toLowerCase()))?.description;
