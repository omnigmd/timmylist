// The list team's roles and the staff icon each one gets, shared by the home page (List Editors) and player profiles.
import type { TeamGroup } from "./api";

export const ROLE_ICONS: [RegExp, string][] = [
  [/^(owners?|leaders?)$/i, "/assets/staff-icons/Leader.svg"], [/^developers?$/i, "/assets/staff-icons/Developer.svg"],
  [/^head ?moderators?$/i, "/assets/staff-icons/Head Moderator.svg"], [/^moderators?$/i, "/assets/staff-icons/Moderator.svg"], [/^helpers?$/i, "/assets/staff-icons/Helper.svg"],
];
const has = (a: string[], n: string) => a.some((x) => x.toLowerCase() === n.toLowerCase());
/** AREDL shows a player's staff roles as icons next to their name. Highest role first. */
export function rolesOf(name: string, team: TeamGroup[]): { title: string; icon: string }[] {
  const all: TeamGroup[] = [{ role: "Owner", members: ["omni"] }, { role: "Leader", members: ["zZephyrGMD"] }, ...team];
  const out: { title: string; icon: string }[] = [];
  for (const [re, icon] of ROLE_ICONS) for (const t of all) if (re.test(t.role.trim()) && has(t.members, name)) {
    const title = t.role.trim().replace(/s$/i, "");
    if (!out.some((o) => o.title.toLowerCase() === title.toLowerCase())) out.push({ title, icon });
  }
  return out;
}
