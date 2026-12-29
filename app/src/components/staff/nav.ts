// The pages of the admin panel, in the order of AREDL's STAFF menu with the Timmylist's own ones between them
export type StaffHome = { counts: { submissions: number; merges: number }; open: { classic: boolean; platformer: boolean; why: string }; shift: { id: string; start: number; end: number; done: number; goal: number } | null };
export type PanelPage = { label: string; to: string; need: string[]; count?: keyof StaffHome["counts"] };
/** `need`: one of these permissions opens the page */
export const NAV: (PanelPage | "line")[] = [
  { label: "SUBMISSIONS", to: "/staff/submissions", need: ["submission_review"], count: "submissions" },
  { label: "RECORDS", to: "/staff/records", need: ["record_modify"] },
  { label: "SHIFTS", to: "/staff/shifts", need: ["submission_review", "shift_manage", "shift_create_own"] },
  "line",
  { label: "LEVELS", to: "/staff/levels", need: ["level_modify", "level_updates_modify", "level_notes_modify", "level_tags_modify", "level_custom_copies_modify"] },
  { label: "PACKS", to: "/staff/packs", need: ["pack_modify", "pack_tier_modify"] },
  { label: "PENDING", to: "/staff/pending", need: ["level_modify"] },
  { label: "TAGS", to: "/staff/tags", need: ["tag_modify"] },
  "line",
  { label: "USERS", to: "/staff/users", need: ["user_modify", "user_ban"] },
  { label: "CLANS", to: "/staff/clans", need: ["clan_modify"] },
  { label: "MERGES", to: "/staff/merges", need: ["merge_review", "direct_merge"], count: "merges" },
  { label: "ROLES", to: "/staff/roles", need: ["role_modify", "role_assign"] },
  { label: "BADGES", to: "/staff/badges", need: ["user_modify"] },
  "line",
  { label: "STATS", to: "/staff/stats", need: ["submission_see_statistics"] },
  { label: "ADMIN", to: "/staff/admin", need: ["view_audit_log", "maintenance_run", "submission_status_manage"] },
];
