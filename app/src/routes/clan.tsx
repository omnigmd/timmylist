import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Check, Ellipsis, ExternalLink, LogOut, Plus, Trash, X } from "lucide-react";
import clsx from "clsx";
import { get, type LeaderboardPage } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Avatar } from "../components/Avatar";
import { Dropdown, MENU_ITEM, MENU_SEPARATOR } from "../components/Menu";
import { Picker } from "../components/Picker";
import { BTN_DESTRUCTIVE, BTN_PRIMARY, Confirm, Tip } from "../components/SettingsDialog";
import { LoginDialog } from "../components/LoginDialog";
import { toast } from "../components/Toaster";

// AREDL's /clan page ("Your clan"): run your clan, or create one and answer invitations. The clan data and every
// change go through the same clan code the classic site used (/api/social "clanLead").
export const Route = createFileRoute("/clan")({ head: () => ({ meta: [{ title: "Clan Settings" }] }), component: ClanPage });

type Member = { name: string; role: number; joined: number };
type Mine = { clan: { id: string; tag: string; name: string; desc: string; role: number; members: Member[]; inv: { name: string; at: number }[] } | null; invites: { id: string; tag: string; name: string; at: number }[] };

const FIELD = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content";
const AREA = "flex w-full min-h-10 max-h-30 rounded-md bg-background-light hover:bg-background-semilight px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content";
const SUBMIT = "cursor-pointer items-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2 flex justify-center disabled:cursor-not-allowed w-full";
const TH = "h-12 px-4 text-left align-middle font-medium has-[[role=checkbox]]:pr-0 bg-primary text-primary-foreground";
const TD = "align-middle has-[[role=checkbox]]:pr-0 relative p-1 clamp-[p-2-4-clamp]";
const CELL = "relative z-1 pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_select]:pointer-events-auto [&_textarea]:pointer-events-auto [&_div[role=button]]:pointer-events-auto";
const ROLE = ["Member", "Vice-Leader", "Leader"];
const PH_NAME = "Full displayed name of your clan", PH_TAG = "Short tag for your clan, that will be displayed next to the members's name", PH_DESC = "Type a short description of your clan here";

function Field({ id, label, value, onChange, placeholder, required, max = "max-w-lg", wrap = "" }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string; required?: boolean; max?: string; wrap?: string }) {
  return (
    <div className={clsx("flex flex-col", wrap)}>
      <label htmlFor={id} className={required ? "required" : undefined}>{label}</label>
      <input id={id} type="text" className={clsx(FIELD, max)} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
function Area({ value, onChange, max }: { value: string; onChange: (v: string) => void; max: string }) {
  return (
    <div className="flex flex-col w-full">
      <label htmlFor="description">Description:</label>
      <textarea id="description" className={clsx(AREA, max)} placeholder={PH_DESC} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
function UserCell({ name }: { name: string }) {
  return (
    <div className="flex items-center">
      <Avatar name={name} className="size-8 mr-2" />
      <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
        <Link to="/profile/user/$name" params={{ name }}>
          <div className="group rounded-sm cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors text-secondary-foreground bg-transparent p-1"><p>{name}</p></div>
        </Link>
      </div>
    </div>
  );
}

function ClanPage() {
  const A = useAuth();
  const [mine, setMine] = useState<Mine | null>(null);
  const [busy, setBusy] = useState(false);
  const [login, setLogin] = useState(false);
  const load = () => A.call<Mine>("clanLead", { op: "mine" }).then((j) => {
    if (!j.ok) toast(j.message || "Couldn't load your clan.", true);
    setMine({ clan: j.clan ?? null, invites: j.invites || [] });
  });
  useEffect(() => { if (A.user && A.profile) load(); }, [A.user, A.profile?.username]);
  // run one clan change, show AREDL-style feedback, then reload
  const run = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true);
    const j = await A.call("clanLead", body);
    if (j.ok) { toast(ok); await load(); } else toast(j.message || "Something went wrong.", true);
    setBusy(false);
  };
  if (!A.ready) return <div className="p-8 text-center text-secondary-light">Loading…</div>;
  if (!A.user || !A.profile) return (
    <div className="w-full lg:h-[calc(100vh-150px)] bg-background-dark rounded-xl flex flex-col items-center justify-center clamp-[p-4-8-clamp] gap-4">
      <p className="text-xl text-secondary-light">Log in to see your clan.</p>
      <button type="button" className={BTN_PRIMARY} onClick={() => setLogin(true)}>LOGIN</button>
      {login && <LoginDialog onClose={() => setLogin(false)} />}
    </div>
  );
  const clan = mine?.clan;
  return (
    <div className="w-full lg:h-[calc(100vh-150px)] bg-background-dark rounded-xl flex flex-col clamp-[p-4-8-clamp]">
      <div className="relative flex min-h-0 flex-col overflow-hidden">
        <div className="scroll-area min-h-0 flex-1 px-3 w-full">
          <h1 className="text-secondary-foreground clamp-[text-3xl-5xl-clamp] font-medium inline-flex">
            Your clan{" "}
            {clan && <Link to="/profile/clan/$tag" params={{ tag: clan.tag }} className="flex items-center"><ExternalLink height={40} width={40} className="ml-1 cursor-pointer hover:text-primary transition-colors" /></Link>}
          </h1>
          <main>
            {!mine ? <p className="text-secondary-light py-6">Loading…</p> : clan ? <InClan key={clan.id} clan={clan} me={A.profile.username} busy={busy} run={run} /> : <NoClan invites={mine.invites} busy={busy} run={run} />}
          </main>
        </div>
      </div>
    </div>
  );
}

function InClan({ clan, me, busy, run }: { clan: NonNullable<Mine["clan"]>; me: string; busy: boolean; run: (b: Record<string, unknown>, ok: string) => Promise<void> }) {
  const [name, setName] = useState(clan.name), [tag, setTag] = useState(clan.tag), [desc, setDesc] = useState(clan.desc);
  const [ask, setAsk] = useState<null | { kind: "leave" | "delete" | "transfer" | "kick"; who?: string }>(null);
  const [invite, setInvite] = useState(false);
  const [players, setPlayers] = useState<string[]>([]);
  useEffect(() => { if (invite && !players.length) get<LeaderboardPage>("/leaderboard?per_page=500").then((b) => setPlayers(b.data.map((u) => u.name)), () => {}); }, [invite]);
  const leader = clan.role === 2, alone = clan.members.length <= 1;
  const members = useMemo(() => clan.members, [clan]);
  const save = (e: React.FormEvent) => { e.preventDefault(); if (!busy) run({ op: "save", name, tag, desc }, "Clan settings saved."); };
  return (
    <div className="mr-4">
      <div className="flex flex-col items-center lg:flex-row lg:justify-between">
        <div className="w-full lg:w-[50%]">
          <fieldset disabled={!leader || busy}>
            <form id="submit-clan-settings" className="w-full flex flex-col gap-4 items-center py-6 px-2" onSubmit={save}>
              <div className="flex flex-col lg:flex-row w-full gap-2">
                <Field id="global_name" label="Global Name:" required value={name} onChange={setName} placeholder={PH_NAME} wrap="w-full" />
                <Field id="tag" label="Clan tag:" required value={tag} onChange={setTag} placeholder={PH_TAG} wrap="w-full" />
              </div>
              <Area value={desc} onChange={setDesc} max="max-w-none" />
              {leader && <button type="submit" className={SUBMIT}><p>Save changes</p></button>}
            </form>
          </fieldset>
        </div>
        <div className="flex mb-4 lg:flex-col lg:mr-4 gap-2 ">
          <button type="button" disabled={busy} onClick={() => setInvite(true)} className={clsx(BTN_PRIMARY, clan.role === 0 && "hidden")}><Plus className="w-4 h-4 mr-2" /><p>Invite Member</p></button>
          {!leader && <button type="button" disabled={busy} onClick={() => setAsk({ kind: "leave" })} className={BTN_DESTRUCTIVE}><LogOut className="w-4 h-4 mr-2" /><p>Leave Clan</p></button>}
          {leader && (
            <Tip text="You cannot delete a clan unless you are the only member left in it." side="left">
              <button type="button" disabled={busy} onClick={() => { if (alone) setAsk({ kind: "delete" }); }} className={clsx(BTN_DESTRUCTIVE, !alone && "cursor-not-allowed hover:scale-100 bg-destructive-transparent opacity-70")}><Trash className="w-4 h-4 mr-2" /><p>Delete Clan</p></button>
            </Tip>
          )}
        </div>
      </div>
      <div className="rounded-lg border overflow-hidden">
        <div className="relative w-full overflow-auto">
          <table className="w-full caption-bottom text-sm">
            <thead className="[&_tr]:border-b">
              <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                <th className={clsx(TH, "clamp-[text-xs-base-clamp]")}>User</th>
                <th className={clsx(TH, "clamp-[text-xs-base-clamp]")}>Role</th>
                <th className={clsx(TH, "hidden lg:table-cell clamp-[text-xs-base-clamp]")}>Joined on</th>
                <th className={clsx(TH, "clamp-[text-xs-base-clamp]")}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.name} className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted group">
                  <td className={clsx(TD, "clamp-[text-xs-base-clamp]")}><div className={CELL}><UserCell name={m.name} /></div></td>
                  <td className={clsx(TD, "clamp-[text-xs-base-clamp]")}><div className={CELL}>{ROLE[m.role]}</div></td>
                  <td className={clsx(TD, "hidden lg:table-cell clamp-[text-xs-base-clamp]")}><div className={CELL}>{m.joined ? new Date(m.joined).toDateString() : "-"}</div></td>
                  <td className={clsx(TD, "clamp-[text-xs-base-clamp]")}>
                    <div className={CELL}>
                      {clan.role > m.role && m.name.toLowerCase() !== me.toLowerCase() && (
                        <Dropdown align="end" trigger={(open, toggle) => (
                          <button type="button" disabled={busy} aria-haspopup="menu" aria-expanded={open} data-state={open ? "open" : "closed"} onClick={toggle} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg hover:bg-accent hover:text-primary-foreground focus:ring-primary h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span><Ellipsis className="h-4 w-4" />
                          </button>
                        )}>
                          {(close) => (
                            <>
                              <div className="px-2 py-1.5 text-sm font-semibold">Actions</div>
                              {leader && (
                                <>
                                  <div role="menuitem" className={MENU_ITEM.replace("text-lg", "text-sm")} onClick={() => { close(); run({ op: "role", user: m.name, role: m.role === 0 ? 1 : 0 }, m.role === 0 ? m.name + " is now a Vice-Leader." : m.name + " is now a Member."); }}>{m.role === 0 ? "Promote to Vice-Leader" : "Demote to Member"}</div>
                                  <div role="menuitem" className={MENU_ITEM.replace("text-lg", "text-sm")} onClick={() => { close(); setAsk({ kind: "transfer", who: m.name }); }}>Transfer leadership</div>
                                </>
                              )}
                              <div role="separator" className={MENU_SEPARATOR.replace("h-0.5", "h-1")} />
                              <div role="menuitem" className={MENU_ITEM.replace("text-lg", "text-sm")} onClick={() => { close(); setAsk({ kind: "kick", who: m.name }); }}>Kick from clan</div>
                            </>
                          )}
                        </Dropdown>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {clan.inv.length > 0 && clan.role > 0 && (
        <p className="text-secondary-light text-sm mt-3">Pending invitations: {clan.inv.map((i, k) => (
          <span key={i.name}>{k ? ", " : ""}{i.name}{leader && <button type="button" aria-label={"Cancel the invitation to " + i.name} className="ml-1 align-middle text-secondary-light hover:text-destructive cursor-pointer" onClick={() => run({ op: "uninvite", user: i.name }, "Invitation cancelled.")}><X className="inline size-3.5" /></button>}</span>
        ))}</p>
      )}
      {invite && <Picker title="Select User" head="User" value="" allowTyped items={players.filter((p) => !members.some((m) => m.name.toLowerCase() === p.toLowerCase())).map((p) => ({ key: p, label: p }))} onClose={() => setInvite(false)} onSave={(v) => { setInvite(false); if (v) run({ op: "invite", user: v }, "Invitation sent to " + v + "."); }} />}
      {ask?.kind === "leave" && <Confirm title="Leave clan" text="Are you sure you want to leave the clan? This action cannot be undone." onClose={() => setAsk(null)} onConfirm={() => run({ op: "leave" }, "You left the clan.")} />}
      {ask?.kind === "delete" && <Confirm title="Delete clan" text="Are you sure you want to delete the clan? This action cannot be undone." onClose={() => setAsk(null)} onConfirm={() => run({ op: "delete" }, "Clan deleted.")} />}
      {ask?.kind === "transfer" && <Confirm title="Transfer leadership" text={"Are you sure you want to transfer leadership to " + ask.who + "? This action cannot be undone."} onClose={() => setAsk(null)} onConfirm={() => run({ op: "transfer", user: ask.who }, ask.who + " is now the clan leader.")} />}
      {ask?.kind === "kick" && <Confirm title="Kick member" text={"Are you sure you want to kick " + ask.who + " from the clan? This action cannot be undone."} onClose={() => setAsk(null)} onConfirm={() => run({ op: "kick", user: ask.who }, ask.who + " was kicked from the clan.")} />}
    </div>
  );
}

function NoClan({ invites, busy, run }: { invites: Mine["invites"]; busy: boolean; run: (b: Record<string, unknown>, ok: string) => Promise<void> }) {
  const [name, setName] = useState(""), [tag, setTag] = useState(""), [desc, setDesc] = useState("");
  const [ask, setAsk] = useState<null | { kind: "accept" | "reject"; inv: Mine["invites"][number] }>(null);
  const create = (e: React.FormEvent) => { e.preventDefault(); if (!busy) run({ op: "create", name, tag, desc }, "Clan created."); };
  return (
    <>
      <p className="text-xl mb-2 font-medium inline-flex text-stone-500">You are not currently in any clan. You can either create one or accept an invite.</p>
      <div className="flex flex-col lg:flex-row gap-8 w-full h-full">
        <div className="flex flex-col w-full lg:w-[50%]">
          <h2 className="clamp-[text-2xl-3xl-clamp]">CREATE A NEW CLAN</h2>
          <fieldset disabled={busy}>
            <form id="submit-clan-create" className="w-full flex flex-col gap-4 py-6 px-2" onSubmit={create}>
              <div className="flex flex-col 2xl:flex-row w-full gap-2">
                <Field id="global_name" label="Global Name:" required value={name} onChange={setName} placeholder={PH_NAME} />
                <Field id="tag" label="Clan tag:" required value={tag} onChange={setTag} placeholder={PH_TAG} />
              </div>
              <Area value={desc} onChange={setDesc} max="max-w-2xl" />
              <button type="submit" className={SUBMIT}><p>Create Clan</p></button>
            </form>
          </fieldset>
        </div>
        <div className="flex flex-col w-full lg:w-[50%]">
          <h2 className="clamp-[text-2xl-3xl-clamp] mb-2">MY INVITES</h2>
          <div className="rounded-lg border overflow-hidden">
            <div className="relative w-full overflow-auto">
              <table className="w-full caption-bottom text-sm">
                <thead className="[&_tr]:border-b">
                  <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                    {["Clan", "Invited on", "Actions"].map((h) => <th key={h} className={clsx(TH, "clamp-[text-sm-base-clamp]")}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {invites.map((i) => (
                    <tr key={i.id} className="border-b transition-colors hover:bg-muted/50 group">
                      <td className={clsx(TD, "clamp-[text-sm-base-clamp]")}><div className={CELL}><Link to="/profile/clan/$tag" params={{ tag: i.tag }} onClick={(e) => e.stopPropagation()}><p>{i.name}</p></Link></div></td>
                      <td className={clsx(TD, "clamp-[text-sm-base-clamp]")}><div className={CELL}><p>{i.at ? new Date(i.at).toLocaleString("en-US") : "-"}</p></div></td>
                      <td className={clsx(TD, "clamp-[text-sm-base-clamp]")}>
                        <div className={CELL}>
                          <div className="flex gap-2">
                            <Tip text="Accept invite" side="top"><button type="button" disabled={busy} className={clsx(BTN_PRIMARY, "bg-confirm hover:bg-confirm")} onClick={() => setAsk({ kind: "accept", inv: i })}><Check /></button></Tip>
                            <Tip text="Reject invite" side="top"><button type="button" disabled={busy} className={clsx(BTN_PRIMARY, "bg-destructive hover:bg-destructive")} onClick={() => setAsk({ kind: "reject", inv: i })}><X /></button></Tip>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!invites.length && <tr><td colSpan={3} className="h-24 text-center text-secondary-light">No results.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      {ask?.kind === "accept" && <Confirm title="Accept Invite" text={"Are you sure you want to accept the invite to join " + ask.inv.name + "? This will reject any other pending invites."} onClose={() => setAsk(null)} onConfirm={() => run({ op: "accept", id: ask.inv.id }, "You joined " + ask.inv.name + ".")} />}
      {ask?.kind === "reject" && <Confirm title="Reject Invite" text={"Are you sure you want to reject the invite to join " + ask.inv.name + "?"} onClose={() => setAsk(null)} onConfirm={() => run({ op: "decline", id: ask.inv.id }, "Invitation rejected.")} />}
    </>
  );
}
