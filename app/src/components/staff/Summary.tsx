// AREDL's summary of a user on the merge pages: who they are, their points and ranks, and the levels that carry their name
import { Link } from "@tanstack/react-router";
import { Copy, ExternalLink } from "lucide-react";
import type { StaffLevel } from "../../lib/staff";
import { PickedAvatar } from "../Avatar";
import { toast } from "../Toaster";
import { DiscordIcon } from "../icons";
import { Tip } from "../SettingsDialog";
import { AccountTag, LevelTags } from "./chips";
import { RowButton } from "./parts";

type Side = { points: number; rank: number | null; levelPoints: number; levelRank: number | null; count: number; countRank: number | null; verified: StaffLevel[]; published: StaffLevel[]; created: StaffLevel[] };
export type UserSummary = { name: string; cc: string; clan: string; classic: Side; platformer: Side; username: string; placeholder: boolean; discord: string; banned: boolean };

export function Summary({ user: u }: { user: UserSummary }) {
  const top = [u.classic, u.platformer].some((s) => (s.rank && s.rank <= 1000) || s.created.length || s.published.length || s.verified.length);
  return (
    <div className="flex flex-col gap-2 ">
      <div className="flex flex-col lg:flex-row gap-2">
        <div className="flex gap-2">
          <PickedAvatar name={u.name} className="size-12 mr-1" />
          {u.cc && <img className="min-w-8 min-h-8 max-w-8 max-h-8 object-contain inline mr-1" src={"/assets/flags/" + u.cc.slice(0, 2) + ".svg"} alt={u.cc.toUpperCase()} />}
          <div className="flex flex-col gap-1">
            <p className="text-2xl">{u.clan && "[" + u.clan + "] "}{u.name}</p>
            <p className="text-xl text-muted-foreground">{u.username}<span>{u.placeholder ? " (Placeholder)" : ""}</span></p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link to="/profile/user/$name" params={{ name: u.name }} target="_blank" aria-label="Open profile"><ExternalLink className="hover:text-secondary-light transition-colors" /></Link>
          {u.discord && (
            <>
              <Tip text={"Open discord profile (might not work depending on your OS or their privacy settings). Discord ID: " + u.discord} side="top"><a href={"discord://-/users/" + u.discord} aria-label="Open Discord profile"><DiscordIcon className="hover:text-secondary-light transition-colors" /></a></Tip>
              <RowButton tip="Copy discord ID" icon={Copy} onClick={() => navigator.clipboard?.writeText(u.discord).then(() => toast("Discord ID copied to clipboard!"))} />
            </>
          )}
        </div>
      </div>
      {u.banned && <AccountTag item={3} />}
      {([["Classic", u.classic], ["Platformer", u.platformer]] as const).map(([name, s]) => (
        <div key={name}><h3 className="border-b pb-1 font-semibold text-2xl">{name}</h3><Points side={s} plat={name === "Platformer"} /></div>
      ))}
      {top && <div className="p-2 rounded-xl bg-destructive-transparent border-destructive border">This profile is either in the top 1000, or verified, published, or created a level on the list; Make sure that the account requesting this merge is the right owner.</div>}
    </div>
  );
}
function Points({ side: s, plat }: { side: Side; plat: boolean }) {
  const tags = (l: StaffLevel[]) => <LevelTags highContrast items={l.map((x) => ({ ...x, position: x.position ?? 1, platformer: plat }))} />;
  return (
    <div className="flex flex-col gap-2 py-2">
      <ul className="list-disc list-inside">
        <li>Total Points: {s.points} (<span>#{s.rank ?? "-"}</span>)</li>
        <li>Level Points: {s.levelPoints} (<span>#{s.levelRank ?? "-"}</span>)</li>
        <li>Extremes Count: {s.count} (<span>#{s.countRank ?? "-"}</span>)</li>
      </ul>
      <div>Verified: {tags(s.verified)}</div>
      <div>Published: {tags(s.published)}</div>
      <div>Created: {tags(s.created)}</div>
    </div>
  );
}
