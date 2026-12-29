// The activity log in AREDL's words: what kind of thing an entry is about, and whether it was made, changed or removed.
export type LogEntry = { id: string; t: number; /** who did it */ by: string; act: string; /** who or what it is about */ w: string; /** something about it: a level's name, a clan */ n: string; /** "p": the platformer list */ l?: string; /** the changes: { field: [before, after] } */ d?: string };
export type Action = "Create" | "Update" | "Delete";
const A: Record<string, Action> = { add: "Create", edit: "Update", del: "Delete" };
const TYPES: Record<string, [string, Action]> = {
  recAccept: ["Submission", "Update"], recDecline: ["Submission", "Update"], subAdd: ["Submission", "Create"], subDel: ["Submission", "Delete"], subReopen: ["Submission", "Update"], subSettings: ["SubmissionSettings", "Update"],
  recAdd: ["Record", "Create"], recEdit: ["Record", "Update"], recDate: ["Record", "Update"], recRemove: ["Record", "Delete"],
  lvlAdd: ["Level", "Create"], lvlMove: ["Level", "Update"], lvlEdit: ["Level", "Update"], lvlRemove: ["Level", "Delete"], listEdit: ["Level", "Update"],
  mergeOk: ["MergeRequest", "Update"], mergeNo: ["MergeRequest", "Update"], rename: ["User", "Update"], adminAdd: ["RoleUser", "Create"], adminRemove: ["RoleUser", "Delete"], banRemove: ["UserBan", "Update"],
  sugPromote: ["PendingLevel", "Create"], sugRemove: ["PendingLevel", "Delete"], restore: ["Backup", "Update"],
};
const PARTS: [RegExp, string][] = [[/^user/, "User"], [/^ban/, "UserBan"], [/^role/, "Role"], [/^clanMem/, "ClanMember"], [/^clan/, "Clan"], [/^(shift|recur)/, "Shift"], [/^tag/, "Tag"], [/^pack/, "Pack"], [/^tier/, "PackTier"], [/^bounty/, "Bounty"], [/^soon/, "PendingLevel"], [/^badge/, "Badge"], [/^note/, "LevelNote"], [/^upd/, "LevelUpdate"], [/^copy/, "LevelCustomCopy"]];
export function kindOf(act: string): [string, Action] {
  if (TYPES[act]) return TYPES[act]; const p = PARTS.find(([r]) => r.test(act)), e = /(Add|Edit|Del)$/.exec(act);
  return p ? [p[1], e ? A[e[1].toLowerCase()] : "Update"] : ["Website", "Update"];
}
export const ENTITIES = ["User", "UserBan", "Level", "Record", "Submission", "SubmissionSettings", "Pack", "PackTier", "Bounty", "PendingLevel", "Role", "RoleUser", "Clan", "ClanMember", "MergeRequest", "Shift", "Tag", "LevelCustomCopy", "LevelNote", "LevelUpdate", "Badge", "Backup", "Website"];
/** the thing itself and what it belongs to, as AREDL shows them (a record is shown as its level, with the player as its parent) */
export function namesOf(e: LogEntry): { entity: string; parent: string; user?: string; level?: string; record?: boolean } {
  const [type] = kindOf(e.act);
  if (type === "Record" || type === "Submission") return { entity: e.n || "Unknown level", parent: e.w, user: e.w, level: e.n, record: type === "Record" };
  if (type === "User" || type === "RoleUser" || type === "ClanMember") return { entity: e.w, parent: e.act === "rename" || e.act === "userEdit" ? "" : e.n, user: e.w };
  if (type === "UserBan" || type === "Badge") return { entity: type === "Badge" ? e.n : "List Banned", parent: e.w, user: e.w };
  if (type === "Shift") return { entity: new Date(e.t).toLocaleString(), parent: e.w, user: e.w };
  if (type === "Level") return { entity: e.w || e.n, parent: "", level: e.w };
  if (type.startsWith("Level") || type === "Bounty") return { entity: e.n, parent: e.w, level: e.w };
  const from = type === "Backup" && /^Backup from (\d{4}-\d\d-\d\dT.+)$/.exec(e.w);
  if (from) return { entity: "Backup from " + new Date(from[1]).toLocaleString(), parent: "" };
  return { entity: e.w || e.n || "-", parent: e.w ? e.n : "" };
}
/** the state before and after, for the diff viewer */
export function diffOf(e: LogEntry): { before: Record<string, unknown>; after: Record<string, unknown> } | null {
  let d: Record<string, [unknown, unknown]>; try { d = JSON.parse(e.d || ""); } catch { return null; }
  if (!d || typeof d !== "object" || !Object.keys(d).length) return null;
  const side = (i: 0 | 1) => Object.fromEntries(Object.entries(d).filter(([, v]) => Array.isArray(v) && v[i] !== null && v[i] !== undefined).map(([k, v]) => [k, v[i]]));
  return { before: side(0), after: side(1) };
}
