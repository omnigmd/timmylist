// AREDL's staff roles in AREDL's order, for the home page (List Editors) and the icons next to a player's name.
import type { TeamGroup } from "./api";

const ROLES = ["Leader", "Developer", "Head Moderator", "Moderator", "Helper"];
export const SUPPORTER = "Supporter"; // AREDL+
export const roleIcon = (role: string) => (role === SUPPORTER ? "/staff-icons/Plus.svg" : ROLES.includes(role) ? "/assets/staff-icons/" + role + ".svg" : "");
// always leaders, whatever the team list in the staff panel says
const LEADERS: TeamGroup = { role: "Leader", members: ["omni", "zZephyrGMD"] };
/** the staff panel says "Head Moderators", AREDL "Head Moderator" */
const roleOf = (r: string) => { const one = r.trim().replace(/s$/i, "").replace(/^owner$/i, "Leader"), k = one.toLowerCase().replace(/\s/g, ""); return [...ROLES, SUPPORTER].find((x) => x.toLowerCase().replace(/\s/g, "") === k) || one; };
/** everyone by role, in AREDL's order; a role AREDL doesn't have comes after its own */
export function staffOf(team: TeamGroup[]): { role: string; members: string[] }[] {
  const by = new Map<string, Map<string, string>>();
  for (const t of [LEADERS, ...team]) {
    const role = roleOf(t.role), m = by.get(role) || new Map<string, string>();
    for (const n of t.members) if (n && !m.has(n.toLowerCase())) m.set(n.toLowerCase(), n);
    by.set(role, m);
  }
  const at = (r: string) => (ROLES.includes(r) ? ROLES.indexOf(r) : ROLES.length);
  return [...by].filter(([, m]) => m.size).map(([role, m]) => ({ role, members: [...m.values()] })).sort((a, b) => at(a.role) - at(b.role));
}
/** AREDL shows a player's staff roles as icons next to their name. Highest role first. */
export const rolesOf = (name: string, team: TeamGroup[]) =>
  staffOf(team).filter((t) => t.role !== SUPPORTER && roleIcon(t.role) && t.members.some((x) => x.toLowerCase() === name.toLowerCase())).map((t) => ({ title: t.role, icon: roleIcon(t.role) }));
