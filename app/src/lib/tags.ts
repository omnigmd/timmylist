// AREDL's tags, in AREDL's order with their categories and descriptions (api.aredl.net/v2/api/{aredl,arepl}/tags).
// The same file feeds /api/v2/tags; staff pick from these in the level editor.
import data from "../../../functions/_lib/tags.json";
export type Tag = { name: string; description: string; category: string };
export const TAGS: { classic: Tag[]; platformer: Tag[] } = data as never;
export const tagsFor = (platformer = false) => (platformer ? TAGS.platformer : TAGS.classic);
export function tagDescription(tag: string, platformer = false): string | undefined {
  const l = tagsFor(platformer);
  return (l.find((t) => t.name === tag) ?? l.find((t) => t.name.toLowerCase() === tag.toLowerCase()))?.description;
}
