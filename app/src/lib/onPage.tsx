// The staff's tools on the public pages (components/staff/OnPage.tsx) are only downloaded by the staff, when one of them is shown.
import { Suspense, lazy, type ComponentType, type ReactNode } from "react";
import { Load } from "../components/Load";

type Tools = typeof import("../components/staff/OnPage");
function tool<P extends object>(pick: (m: Tools) => ComponentType<P>, fallback: ReactNode = null) {
  const C = lazy(() => import("../components/staff/OnPage").then((m) => ({ default: pick(m) }))) as unknown as ComponentType<P>;
  return (p: P) => <Suspense fallback={fallback}><C {...p} /></Suspense>;
}
export const LevelTools = tool((m) => m.LevelTools), LevelIdTool = tool((m) => m.LevelIdTool), LevelTables = tool((m) => m.LevelTables, <Load />), AddLevelTool = tool((m) => m.AddLevelTool), RemovedLevel = tool((m) => m.RemovedLevel);
export const TierTool = tool((m) => m.TierTool), NewTierTool = tool((m) => m.NewTierTool), PackTool = tool((m) => m.PackTool);
export const ClanTool = tool((m) => m.ClanTool), MemberTool = tool((m) => m.MemberTool), MemberWindow = tool((m) => m.MemberWindow), AddMemberTool = tool((m) => m.AddMemberTool);
export const UserTools = tool((m) => m.UserTools), BadgeTools = tool((m) => m.BadgeTools);
export const PostBountyTool = tool((m) => m.PostBountyTool), EditBountyTool = tool((m) => m.EditBountyTool), SyncBountyTool = tool((m) => m.SyncBountyTool), HiddenGoal = tool((m) => m.HiddenGoal);
