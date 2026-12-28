import { Load, PagePending } from "../components/Load";
import { ScrollArea } from "../components/ui/scroll";
import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Check, Ellipsis, ExternalLink, LogOut, Plus, Trash, X } from "lucide-react";
import { cn } from "../lib/cn";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { FieldLabel, SubscribeButton } from "../components/ui/form";
import { DataTable } from "../components/ui/table";
import { useAuth } from "../lib/auth";
import { useRequireAuth } from "../lib/authToast";
import { Avatar } from "../components/Avatar";
import { Dropdown, MenuItem, MenuLabel, MenuSep } from "../components/Menu";
import { Picker } from "../components/Picker";
import { BTN_DESTRUCTIVE, BTN_PRIMARY, Confirm, Tip } from "../components/SettingsDialog";
import { act, toast, type ToastMessages } from "../components/Toaster";
import { meta } from "../lib/meta";

// AREDL's /clan page ("Your clan"): run your clan, or create one and answer invitations. The clan data and every
// change go through the same clan code the classic site used (/api/social "clanLead").
export const Route = createFileRoute("/clan")({ head: () => ({ meta: [...meta({ title: "Clan Settings", description: "Join, create, and manage your Timmylist clan" }), { name: "robots", content: "noindex" }] }), component: ClanPage });

type Member = { name: string; role: number; joined: number };
type Mine = { clan: { id: string; tag: string; name: string; desc: string; role: number; members: Member[]; inv: { name: string; at: number }[] } | null; invites: { id: string; tag: string; name: string; at: number }[] };

const FIELD = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content";
const AREA = "flex w-full min-h-10 max-h-30 rounded-md bg-background-light hover:bg-background-semilight px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content";
const ROLE = ["Member", "Vice-Leader", "Leader"];
const PH_NAME = "Full displayed name of your clan", PH_TAG = "Short tag for your clan, that will be displayed next to the members's name", PH_DESC = "Type a short description of your clan here";

// AREDL's clan schema (clan-*.js), word for word
const blank = (v: string) => v.trim();
export const clanSchema = z.object({
  global_name: z.string().min(1, "The clan name must be at least 1 character.").max(100, "The clan name must be at most 100 characters.").transform(blank),
  description: z.string().max(300, "The clan description must be at most 300 characters.").nullable().transform((v) => (v == null ? v : blank(v))),
  tag: z.string().min(1, "The clan tag must be at least 1 character.").max(5, "The clan tag must be at most 5 characters.").transform(blank),
});

// the clan settings / create form: TanStack Form, checked with the schema on every change and on submit
function ClanForm({ id, init, layout, area, onSubmit, button, show = true }: {
  id: string; init: { name: string; tag: string; desc: string }; layout: string; area: string; button: string; show?: boolean;
  onSubmit: (v: { name: string; tag: string; desc: string }) => void;
}) {
  const form = useForm({
    defaultValues: { global_name: init.name, tag: init.tag, description: init.desc as string | null },
    validators: { onChange: clanSchema },
    onSubmit: ({ value }) => onSubmit({ name: value.global_name.trim(), tag: value.tag.trim(), desc: (value.description || "").trim() }),
  });
  const shown = (f: { state: { meta: { isTouched: boolean; isValid: boolean; errors: unknown[] } } }, tried: boolean) =>
    (tried || f.state.meta.isTouched) && !f.state.meta.isValid ? (f.state.meta.errors as { message?: string }[]) : null;
  return (
    <form id={id} className={cn("w-full flex flex-col gap-4 py-6 px-2", id === "submit-clan-settings" && "items-center")} onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }}>
      <form.Subscribe selector={(st) => st.submissionAttempts > 0}>
        {(tried) => (
          <>
            <div className={cn("flex flex-col w-full gap-2", layout)}>
              {(["global_name", "tag"] as const).map((k) => (
                <form.Field key={k} name={k}>
                  {(f) => (
                    <div className={cn("flex flex-col", id === "submit-clan-settings" && "w-full")}>
                      <FieldLabel htmlFor={k} label={k === "tag" ? "Clan tag:" : "Global Name:"} required errors={shown(f, tried)} />
                      <input id={k} name={k} type="text" required className={cn(FIELD, "max-w-lg")} placeholder={k === "tag" ? PH_TAG : PH_NAME}
                        value={f.state.value} onBlur={f.handleBlur} onChange={(e) => f.handleChange(e.target.value)} />
                    </div>
                  )}
                </form.Field>
              ))}
            </div>
            <form.Field name="description">
              {(f) => (
                <div className="flex flex-col w-full">
                  <FieldLabel htmlFor="description" label="Description:" errors={shown(f, tried)} />
                  <textarea id="description" name="description" className={cn(AREA, area)} placeholder={PH_DESC}
                    value={f.state.value || ""} onBlur={f.handleBlur} onChange={(e) => f.handleChange(e.target.value)} />
                </div>
              )}
            </form.Field>
          </>
        )}
      </form.Subscribe>
      {show && <SubscribeButton form={form} label={button} className="w-full" />}
    </form>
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
  // AREDL: /clan needs an account; without one you are sent home with "You must be logged in to access this page"
  const allowed = useRequireAuth();
  const load = () => A.call<Mine>("clanLead", { op: "mine" }).then((j) => {
    if (!j.ok) toast(j.message || "Couldn't load your clan.", true);
    setMine({ clan: j.clan ?? null, invites: j.invites || [] });
  });
  useEffect(() => { if (A.user && A.profile) load(); }, [A.user, A.profile?.username]);
  // run one clan change, show AREDL-style feedback, then reload
  // AREDL's clan actions: a loading pop-up that turns into its success message or "Failed to …: <reason>".
  const run = async (body: Record<string, unknown>, msg: ToastMessages<{ ok: boolean; message?: string }>) => {
    setBusy(true);
    const j = await act(msg, () => A.call("clanLead", body));
    if (j.ok) await load();
    setBusy(false);
  };
  if (!allowed) return <PagePending />;
  const clan = mine?.clan;
  return (
    <div className="w-full lg:h-[calc(100vh-150px)] bg-background-dark rounded-xl flex flex-col clamp-[p-4-8-clamp]">
      <ScrollArea>
          <h1 className="text-secondary-foreground clamp-[text-3xl-5xl-clamp] font-medium inline-flex">
            Your clan{" "}
            {clan && <Link to="/profile/clan/$tag" params={{ tag: clan.tag }} className="flex items-center"><ExternalLink height={40} width={40} className="ml-1 cursor-pointer hover:text-primary transition-colors" /></Link>}
          </h1>
          <main>
            {!mine ? <div className="flex items-center justify-center min-h-[50vh] w-full"><Load /></div> : clan ? <InClan key={clan.id} clan={clan} me={A.profile!.username} busy={busy} run={run} /> : <NoClan invites={mine.invites} busy={busy} run={run} />}
          </main>
        </ScrollArea>
    </div>
  );
}

function InClan({ clan, me, busy, run }: { clan: NonNullable<Mine["clan"]>; me: string; busy: boolean; run: (b: Record<string, unknown>, msg: ToastMessages<{ ok: boolean; message?: string }>) => Promise<void> }) {
  const A = useAuth();
  const [ask, setAsk] = useState<null | { kind: "leave" | "delete" | "transfer" | "kick"; who?: string }>(null);
  const [invite, setInvite] = useState(false);
  const [players, setPlayers] = useState<string[]>([]);
  useEffect(() => { if (invite && !players.length) A.call<{ names: string[] }>("userPick", { kind: "verified" }).then((r) => setPlayers(r.names || []), () => {}); }, [invite]);
  const leader = clan.role === 2, alone = clan.members.length <= 1;
  const members = useMemo(() => clan.members, [clan]);
  return (
    <div className="mr-4">
      <div className="flex flex-col items-center lg:flex-row lg:justify-between">
        <div className="w-full lg:w-[50%]">
          <fieldset className="contents" disabled={!leader || busy}>
            <ClanForm id="submit-clan-settings" init={{ name: clan.name, tag: clan.tag, desc: clan.desc }} layout="lg:flex-row" area="max-w-none" button="Save changes" show={leader}
              onSubmit={(v) => { if (!busy) run({ op: "save", ...v }, { loading: "Updating clan...", error: "Failed to update clan: ", success: "Clan updated successfully" }); }} />
          </fieldset>
        </div>
        <div className="flex mb-4 lg:flex-col lg:mr-4 gap-2 ">
          <button type="button" disabled={busy} onClick={() => setInvite(true)} className={cn(BTN_PRIMARY, clan.role === 0 && "hidden")}><Plus className="w-4 h-4 mr-2" /><p>Invite Member</p></button>
          {!leader && <button type="button" disabled={busy} onClick={() => setAsk({ kind: "leave" })} className={BTN_DESTRUCTIVE}><LogOut className="w-4 h-4 mr-2" /><p>Leave Clan</p></button>}
          {leader && (
            <Tip text="You cannot delete a clan unless you are the only member left in it." side="left">
              <button type="button" disabled={busy} onClick={() => { if (alone) setAsk({ kind: "delete" }); }} className={cn(BTN_DESTRUCTIVE, !alone && "cursor-not-allowed hover:scale-100 bg-destructive-transparent opacity-70")}><Trash className="w-4 h-4 mr-2" /><p>Delete Clan</p></button>
            </Tip>
          )}
        </div>
      </div>
      <DataTable styledHeader rows={members} id={(m) => m.name} className={{ head: "clamp-[text-xs-base-clamp]", cell: "relative p-1 clamp-[p-2-4-clamp] clamp-[text-xs-base-clamp]" }}
        columns={[
          { head: "User", cell: (m) => <UserCell name={m.name} /> },
          { head: "Role", cell: (m) => ROLE[m.role] },
          { head: "Joined on", className: "hidden lg:table-cell", cell: (m) => (m.joined ? new Date(m.joined).toDateString() : "-") },
          { head: "Actions", cell: (m) => clan.role > m.role && m.name.toLowerCase() !== me.toLowerCase() && (
            <Dropdown align="end" trigger={() => (
              <button type="button" disabled={busy} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg hover:bg-accent hover:text-primary-foreground focus:ring-primary h-8 w-8 p-0">
                <span className="sr-only">Open menu</span><Ellipsis className="h-4 w-4" />
              </button>
            )}>
              <MenuLabel>Actions</MenuLabel>
              {leader && (
                <>
                  <MenuItem className="text-sm" onSelect={() => run({ op: "role", user: m.name, role: m.role === 0 ? 1 : 0 }, { loading: "Changing member role...", error: "Failed to change member role: ", success: "Changed role for " + m.name })}>{m.role === 0 ? "Promote to Vice-Leader" : "Demote to Member"}</MenuItem>
                  <MenuItem className="text-sm" onSelect={() => setAsk({ kind: "transfer", who: m.name })}>Transfer leadership</MenuItem>
                </>
              )}
              <MenuSep className="h-1" />
              <MenuItem className="text-sm" onSelect={() => setAsk({ kind: "kick", who: m.name })}>Kick from clan</MenuItem>
            </Dropdown>
          ) },
        ]} />
      {invite && <Picker kind="user" value="" items={players.filter((p) => !members.some((m) => m.name.toLowerCase() === p.toLowerCase())).map((p) => ({ key: p, label: p }))} onClose={() => setInvite(false)} onSave={(v) => { if (v) run({ op: "invite", user: v }, { loading: "Inviting member...", error: "Failed to invite member: ", success: "Invited " + v }); }} />}
      {ask?.kind === "leave" && <Confirm title="Leave clan" text="Are you sure you want to leave the clan? This action cannot be undone." onClose={() => setAsk(null)} onConfirm={() => run({ op: "leave" }, { loading: "Leaving clan...", error: "Failed to leave clan: ", success: "Left clan" })} />}
      {ask?.kind === "delete" && <Confirm title="Delete clan" text="Are you sure you want to delete the clan? This action cannot be undone." onClose={() => setAsk(null)} onConfirm={() => run({ op: "delete" }, { loading: "Deleting clan...", error: "Failed to delete clan: ", success: "Clan deleted" })} />}
      {ask?.kind === "transfer" && <Confirm title="Transfer leadership" text={"Are you sure you want to transfer leadership to " + ask.who + "? This action cannot be undone."} onClose={() => setAsk(null)} onConfirm={() => run({ op: "transfer", user: ask.who }, { loading: "Transferring leadership...", error: "Failed to transfer leadership: ", success: "Transferred leadership to " + ask.who })} />}
      {ask?.kind === "kick" && <Confirm title="Kick member" text={"Are you sure you want to kick " + ask.who + " from the clan? This action cannot be undone."} onClose={() => setAsk(null)} onConfirm={() => run({ op: "kick", user: ask.who }, { loading: "Kicking member...", error: "Failed to kick member: ", success: "Kicked " + ask.who })} />}
    </div>
  );
}

function NoClan({ invites, busy, run }: { invites: Mine["invites"]; busy: boolean; run: (b: Record<string, unknown>, msg: ToastMessages<{ ok: boolean; message?: string }>) => Promise<void> }) {
  const [ask, setAsk] = useState<null | { kind: "accept" | "reject"; inv: Mine["invites"][number] }>(null);
  return (
    <>
      <p className="text-xl mb-2 font-medium inline-flex text-stone-500">You are not currently in any clan. You can either create one or accept an invite.</p>
      <div className="flex flex-col lg:flex-row gap-8 w-full h-full">
        <div className="flex flex-col w-full lg:w-[50%]">
          <h2 className="clamp-[text-2xl-3xl-clamp]">CREATE A NEW CLAN</h2>
          <fieldset className="contents" disabled={busy}>
            <ClanForm id="submit-clan-create" init={{ name: "", tag: "", desc: "" }} layout="2xl:flex-row" area="max-w-2xl" button="Create Clan"
              onSubmit={(v) => { if (!busy) run({ op: "create", ...v }, { loading: "Creating clan...", error: "Failed to create clan: ", success: "Clan created successfully" }); }} />
          </fieldset>
        </div>
        <div className="flex flex-col w-full lg:w-[50%]">
          <h2 className="clamp-[text-2xl-3xl-clamp] mb-2">MY INVITES</h2>
          <DataTable styledHeader rows={invites} id={(i) => i.id} className="clamp-[text-sm-base-clamp]"
            columns={[
              { head: "Clan", cell: (i) => <Link to="/profile/clan/$tag" params={{ tag: i.tag }}><p>{i.name}</p></Link> },
              { head: "Invited on", cell: (i) => <p>{i.at ? new Date(i.at).toLocaleString() : "-"}</p> },
              { head: "Actions", cell: (i) => (
                <div className="flex gap-2">
                  <Tip text="Accept invite" side="top"><button type="button" disabled={busy} className={cn(BTN_PRIMARY, "bg-confirm hover:bg-confirm")} onClick={() => setAsk({ kind: "accept", inv: i })}><Check /></button></Tip>
                  <Tip text="Reject invite" side="top"><button type="button" disabled={busy} className={cn(BTN_PRIMARY, "bg-destructive hover:bg-destructive")} onClick={() => setAsk({ kind: "reject", inv: i })}><X /></button></Tip>
                </div>
              ) },
            ]} />
        </div>
      </div>
      {ask?.kind === "accept" && <Confirm title="Accept Invite" text={"Are you sure you want to accept the invite to join " + ask.inv.name + "? This will reject any other pending invites."} onClose={() => setAsk(null)} onConfirm={() => run({ op: "accept", id: ask.inv.id }, { loading: "Accepting invite...", error: "Failed to accept invite: ", success: "Invite accepted successfully to join " + ask.inv.name })} />}
      {ask?.kind === "reject" && <Confirm title="Reject Invite" text={"Are you sure you want to reject the invite to join " + ask.inv.name + "?"} onClose={() => setAsk(null)} onConfirm={() => run({ op: "decline", id: ask.inv.id }, { loading: "Rejecting invite...", error: "Failed to reject invite: ", success: "Rejected invite to join " + ask.inv.name })} />}
    </>
  );
}
