import { Separator } from "../components/ui/separator";
import { PagePending } from "../components/Load";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { ScrollArea } from "../components/ui/scroll";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { KeyRound, Pencil, Plus, RefreshCcw } from "lucide-react";
import { cn } from "../lib/cn";
import { z } from "zod";
import { FieldsDisabledProvider, submits, useAppForm } from "../components/useAppForm";
import { clearReads } from "../lib/query";
import { get, type Level, type Profile } from "../lib/api";
import { useAuth, madeUpMail, type AuthState } from "../lib/auth";
import { useRequireAuth } from "../lib/authToast";
import { AVATAR_DEFAULT } from "../lib/avatar";
import { Picker } from "../components/Picker";
import { FORM_WINDOW, FormWindow, emailRule, passwordRule } from "../components/Login";
import { DiscordIcon, GoogleIcon } from "../components/icons";
import { Confirm, Dialog, Toggle } from "../components/SettingsDialog";
import { act, toast } from "../components/Toaster";
import { Avatar } from "../components/Avatar";
import { useQueryClient } from "@tanstack/react-query";
import { applyTheme, readTheme, saveTheme, DEFAULT_HEX } from "../lib/theme";
import { COUNTRIES } from "../lib/countries";
import { saveSetting, useSettings } from "../lib/settings";
import { meta } from "../lib/meta";

// AREDL's Settings page, section for section: Profile, List Settings, Merge Request, Display Settings, Website Theme,
// Connected Accounts, Developer Settings and Account Deletion. Saves to the same places as the classic site
// (profiles/<name> in the database and the site's /api/social server).
export const Route = createFileRoute("/settings")({ head: () => ({ meta: [...meta({ title: "Settings", description: "Manage your Timmylist account and website settings" }), { name: "robots", content: "noindex" }] }), component: Settings });

const SECTION = "w-full max-w-full flex flex-col gap-3 sm:gap-4 p-4 sm:p-6 box-border rounded-lg border bg-background shadow-sm overflow-x-hidden";
const TEXT = "text-secondary-light mb-2 wrap-break-word leading-relaxed";
const A_LINK = "text-primary font-semibold hover:underline";

function Section({ title, children, className, danger }: { title: string; children: ReactNode; className?: string; danger?: boolean }) {
  return (
    <section className={cn(SECTION, danger ? "border-destructive" : "border-border", className ?? "wrap-break-word")}>
      <h2 className={cn("text-xl sm:text-2xl font-semibold", danger ? "text-destructive" : "text-secondary-foreground")}>{title}</h2>
      <Separator className={cn("w-12 sm:w-16", danger ? "bg-destructive" : "bg-secondary-foreground")} />
      {children}
    </section>
  );
}
// one of AREDL's Connected Accounts: its icon, who you are there (or a Connect button), a pencil to change it, and what it is for
function ConnectedAccount({ icon, name, who, onConnect, onEdit, children }: { icon: ReactNode; name: string; who?: ReactNode; onConnect: () => void; onEdit?: () => void; children: ReactNode }) {
  return (
    <div className="flex gap-4 flex-col lg:flex-row">
      <div className="flex gap-4">
        {icon}
        <div className="flex gap-2 ml-4 w-2xs items-center">
          <div className="flex flex-col justify-center">
            <h3 className="text-lg font-semibold">{name}</h3>
            {who || <Button type="button" className="w-fit" onClick={onConnect}><Plus />Connect</Button>}
          </div>
          {who && onEdit && <button type="button" aria-label={"Change " + name} className="ml-2 size-8 cursor-pointer hover:text-secondary-light" onClick={onEdit}><Pencil /></button>}
        </div>
      </div>
      <p className="text-secondary-light block flex-1">{children}</p>
    </div>
  );
}
function Settings() {
  // AREDL: /settings needs an account; without one you are sent home with "You must be logged in to access this page"
  const allowed = useRequireAuth(), [me, change] = useMyAccount(allowed);
  if (!allowed || !me) return <PagePending />;
  return (
    <div className="w-full max-w-screen h-[calc(100vh-150px)] bg-background-dark rounded-xl flex flex-col box-border wrap-break-word p-2 sm:p-4 md:p-6 lg:p-8 overflow-x-hidden">
      <ScrollArea className="w-full h-[calc(100vh-150px)] overflow-x-hidden"><div className="pt-2 pb-2">
        <div className="py-6">
          <h1 className="text-secondary-foreground text-2xl sm:text-3xl lg:text-5xl font-bold mb-6 sm:mb-8 text-center wrap-break-word">Settings</h1>
          <div className="w-full overflow-x-auto px-0.5 sm:px-0">
            <main className="flex flex-col gap-6 sm:gap-10 w-full max-w-full sm:max-w-6xl mx-auto px-2 sm:px-4 overflow-x-hidden box-border">
              <Section title="Profile"><ProfileSettings me={me} change={change} /></Section>
              {me.bans.length > 0 && <Section title="Ban History"><BanHistory bans={me.bans} /></Section>}
              <Section title="List Settings"><ListSettings me={me} /></Section>
              <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 w-full items-stretch min-w-0 max-w-full box-border">
                <div className="w-full lg:w-[70%] flex flex-col min-w-0 justify-center max-w-full box-border">
                  <div className="flex flex-col gap-4 sm:gap-6">
                    <Section title="Merge Request" className=""><MergeRequest /></Section>
                    <Section title="Display Settings" className=""><DisplaySettings /></Section>
                  </div>
                </div>
                <ThemeSection />
              </div>
              <Section title="Connected Accounts" className=""><ConnectedAccounts me={me} /></Section>
              <Section title="Developer Settings" className=""><DeveloperSettings /></Section>
              <Section title="Account Deletion" danger className=""><AccountDeletion me={me} change={change} /></Section>
            </main>
          </div>
        </div>
      </div></ScrollArea>
    </div>
  );
}

/** a ban as /api/social gives it: when, why, until when (0 = permanent) and when it ended (0 = still going) */
type Ban = { t: number; why: string; until: number; end: number };
type Me = {
  bio: string; bglv: string; /** clan notifications: "0", "1" or "2" */ cn: string; /** when you asked for your account to be deleted */ delAt: number;
  banned: boolean; bans: Ban[]; unranked: boolean; full: boolean;
  /** your saved profile; null when it couldn't be read, so saving can't wipe what it couldn't see */
  profile: { avatar: string; banner: string; cc: string; st: string } | null;
  /** your country: the one you chose, or the one the staff gave you */ country: string;
  discord: { name: string; at: number } | null;
  /** the levels you have beaten, the hardest first */
  beaten: Level[]; badge: Profile["featured_badge"];
};
const lower = (names?: string[]) => (names || []).map((n) => String(n).toLowerCase());
async function loadMe(A: AuthState): Promise<Me> {
  // like AREDL, the page waits for everything it shows; something that can't be loaded is left out after a while
  const soon = <T,>(p: Promise<T>, or: T) => Promise.race([p.catch(() => or), new Promise<T>((done) => setTimeout(done, 8000, or))]);
  const name = A.profile!.username, me = A.profile!.lower;
  const doc = async (path: string) => { const F = await import("firebase/firestore"), d = await F.getDoc(F.doc(A.db!, path)); return d.exists() ? (d.data() as Record<string, unknown>) : {}; };
  const [prof, mine, off, levels, user, saved, dc] = await Promise.all([
    soon(A.call<{ bio?: string; bglv?: string }>("profGet", { u: name }), {}),
    soon(A.call<{ cn?: number; delReq?: number; banned?: boolean; bans?: Ban[] }>("mySet"), {}),
    soon(A.call<{ names?: string[]; part?: string[] }>("unranked"), {}),
    soon(get<Level[]>("/levels"), []),
    soon<Profile | null>(get<Profile>("/users/" + encodeURIComponent(name) + "?list=all"), null),
    soon<Record<string, unknown> | null>(doc("profiles/" + me), null),
    soon<Record<string, unknown>>(doc("discord/" + A.user!.uid), {}),
  ]);
  const text = (v: unknown) => String(v || ""), order = (l: Level) => l.position ?? (l.legacy ? 1e6 : 2e6), done = new Set(user?.records.map((r) => String(r.level?.id)));
  return {
    bio: prof.bio || "", bglv: prof.bglv || "", cn: String(Number(mine.cn) || 0), delAt: Number(mine.delReq) || 0, banned: !!mine.banned, bans: mine.bans || [],
    unranked: lower(off.names).includes(me), full: !lower(off.part).includes(me),
    profile: saved && { avatar: text(saved.avatar), banner: text(saved.banner), cc: text(saved.cc), st: text(saved.st) },
    // everybody who never got a country is counted for the US, so that one doesn't mean it was set
    country: text(saved?.cc) || (user && user.country !== "us" ? user.country : ""),
    discord: Object.keys(dc).length ? { name: text(dc.name || dc.username || dc.n), at: Number(dc.at || dc.ts) || 0 } : null,
    beaten: levels.filter((l) => done.has(String(l.id))).sort((a, b) => order(a) - order(b)), badge: user?.featured_badge ?? null,
  };
}
type Change = (patch: Partial<Me>) => void;
function useMyAccount(allowed: boolean): [Me | null, Change] {
  const A = useAuth(), [me, setMe] = useState<Me | null>(null), name = allowed ? A.profile?.username : undefined;
  useEffect(() => {
    let on = true;
    setMe(null);
    if (name) loadMe(A).then((m) => { if (on) setMe(m); });
    return () => { on = false; };
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  return [me, (patch) => setMe((m) => m && { ...m, ...patch })];
}
const profileOf = (me: Me) => { if (!me.profile) throw new Error("Your profile couldn't be loaded. Reload the page and try again."); return me.profile; };

// AREDL's settings schemas (route-*.js for /settings), with its own messages. The username can't be changed on Timmylist, so its field stays greyed out.
const profileSchema = z.object({
  global_name: z.string(),
  description: z.string().max(300, "Your description must be at most 300 characters.").nullable(),
  country: z.string().refine((v) => COUNTRIES.some(([c]) => c === v), "Invalid country code.").nullable(),
  background_level: z.union([z.string(), z.number()], { error: "Invalid background level." }).nullable(),
  unranked: z.boolean(),
  full_unranked: z.boolean(),
});
function ProfileSettings({ me, change }: { me: Me; change: Change }) {
  const A = useAuth(), qc = useQueryClient(), name = A.profile!.username, { lower: id } = A.profile!, [busy, setBusy] = useState(false);
  const store = async (p: NonNullable<Me["profile"]>, merge: boolean) => { const F = await import("firebase/firestore"); await F.setDoc(F.doc(A.db!, "profiles/" + id), { uid: A.user!.uid, ...p, ts: Date.now() }, { merge }); change({ profile: p, country: p.cc || me.country }); clearReads(); };
  const form = useAppForm({
    defaultValues: { global_name: name, description: me.bio || null, country: me.country || null, background_level: me.bglv || null, unranked: me.unranked, full_unranked: me.full } as z.input<typeof profileSchema>,
    validators: { onChange: profileSchema },
    // AREDL's profile save (PATCH /users/@me): "Updating user..." then its result
    onSubmit: async ({ value: v }) => {
      setBusy(true);
      await act({ loading: "Updating user...", error: "Failed to update user: ", success: "User updated (Changes may take a few minutes to reflect)" }, async () => {
        const p = profileOf(me), bio = v.description ?? "", bglv = String(v.background_level ?? ""), cc = v.country ?? "", { unranked, full_unranked: full } = v;
        const text = { ...(bio !== me.bio ? { bio } : {}), ...(bglv !== me.bglv ? { bglv } : {}) }, status = unranked !== me.unranked || (unranked && full !== me.full);
        if (!Object.keys(text).length && !status && cc === me.country) throw new Error("No changes have been made.");
        if (status) { const r = await A.call("setUnranked", { on: unranked, full }); if (!r.ok) return r; change({ unranked, full }); }
        if (Object.keys(text).length) { const r = await A.call("profSet", text); if (!r.ok) return r; change(text); }
        await store(cc === me.country ? p : { ...p, cc, st: cc === "us" ? p.st : "" }, false);
        return { ok: true };
      });
      setBusy(false);
    },
  });
  // AREDL's Refresh Avatar: pulls your picture (and decoration) from Discord again, or from Google for an account without Discord
  const refreshAvatar = async () => {
    setBusy(true);
    await act({ loading: "Refreshing avatar...", error: "Failed to refresh avatar: ", success: "Avatar refreshed successfully, changes might take a few minutes to appear" }, async () => {
      const p = profileOf(me);
      if (!me.discord) {
        const avatar = A.user!.providerData.find((d) => d.providerId === "google.com")?.photoURL;
        if (!avatar || !/^https:\/\//.test(avatar)) return { ok: false, message: "Connect your Discord account first." };
        await store({ ...p, avatar }, true);
        return { ok: true };
      }
      const t = await A.token();
      await fetch("/api/discord-link?step=refresh", { method: "POST", headers: { Authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify({ uid: A.user!.uid, force: true }) }).catch(() => null);
      const F = await import("firebase/firestore"), x = await F.getDoc(F.doc(A.db!, "discord/" + A.user!.uid)), avatar = x.exists() ? String((x.data() as Record<string, unknown>).avatar || "") : "";
      if (!avatar) return { ok: false, message: "No Discord avatar found." };
      await store({ ...p, avatar }, true); qc.invalidateQueries({ queryKey: ["decorations"] });
      return { ok: true };
    });
    setBusy(false);
  };
  return (
    <FieldsDisabledProvider value={busy}>
      <form id="submit-profile-settings" className="w-full flex flex-col gap-4 items-center py-6" onSubmit={submits(form)}>
        <div className="flex flex-col lg:flex-row w-full gap-2">
          <div className="w-2/3">
            <FieldsDisabledProvider value={true}><form.AppField name="global_name">{(field) => <field.TextField label="Global name:" placeholder="Enter your global name" classname="max-w-none " wrapperClassname="w-full" />}</form.AppField></FieldsDisabledProvider>
            <form.AppField name="description">{(field) => <field.TextAreaField label="Description:" placeholder="Type a short description of your profile here" classname="max-w-none " wrapperClassname="w-full" />}</form.AppField>
          </div>
          <div className="flex w-1/3 flex-col gap-4 items-center">
            <Avatar name={name} src={me.profile?.avatar || AVATAR_DEFAULT} badge={me.badge} smallBadge className="size-32" />
            <Button disabled={busy} type="button" onClick={refreshAvatar}><RefreshCcw /> Refresh Avatar</Button>
          </div>
        </div>
        <form.AppField name="country">{(field) => (
          <field.CountryField label="Country:" forceDisabled={!!me.country} placeholder="Unknown" classname="max-w-none " wrapperClassname="w-full"
            labelNotes={me.country ? "Note: You have already set your country. Please contact a staff member to be able to change it." : "Note: You can only set your country once. After it has been set, you will have to contact a staff member to change it again."} />
        )}</form.AppField>
        <div className="flex flex-col w-full gap-2">
          {me.banned ? <>Leaderboard status:<p className="text-secondary-light">You have been banned from the list.</p></> : (
            <>
              <form.AppField name="unranked">{(field) => <field.SwitchField label="Leaderboard status:" labelNotes="You can choose here whether you want to be on the leaderboard or not. If unranked, you will still be able to submit records and see your profile, but you will not get any points for your completions nor will you appear on the leaderboard." switchONLabel="Unranked" switchOFFLabel="Normal" />}</form.AppField>
              <form.Subscribe selector={(s) => s.values.unranked}>{(unranked) => (unranked ? (
                <form.AppField name="full_unranked">{(field) => <field.SwitchField label="Unranked status:" labelNotes="When unranked, whether your completions should still contribute points to your country and clan's profiles or not. (Regardless of this setting, your own profile will stay unranked)" switchONLabel="Fully unranked" switchOFFLabel="User profile only" />}</form.AppField>
              ) : null)}</form.Subscribe>
            </>
          )}
        </div>
        {/* AREDL: with none picked, it is the hardest classic level you have beaten */}
        <form.AppField name="background_level">{(field) => <field.LevelThumbnailField label="Profile background:" availableLevelsToPick={me.beaten} defaultLevelID={me.beaten.find((l) => !l.platformer)?.id ?? null} />}</form.AppField>
        <form.AppForm><form.SubscribeButton label="Save Changes" classname=" w-full" /></form.AppForm>
      </form>
    </FieldsDisabledProvider>
  );
}

const day = (t: number) => new Date(t).toLocaleDateString();
const BanHistory = ({ bans }: { bans: Ban[] }) => (
  <div className="flex flex-col gap-4"><div className="flex gap-4 flex-col lg:flex-row">
    {bans.map((b) => (
      <div key={b.t} className="p-4 border rounded-lg text-destructive">
        <p className="text-secondary-light">{day(b.t)} - {b.end ? day(b.end) + " (Ended)" : b.until ? day(b.until) : "Permanent"}</p>
        <p className="text-destructive font-semibold uppercase">Banned</p>
        <p className="text-secondary-foreground">Reason: {b.why || "No reason provided"}</p>
      </div>
    ))}
  </div></div>
);

function ListSettings({ me }: { me: Me }) {
  const A = useAuth(), [busy, setBusy] = useState(false);
  const form = useAppForm({
    defaultValues: { clan_notifications: me.cn as string | null },
    // AREDL's PATCH /users/@me/settings
    onSubmit: async ({ value }) => { setBusy(true); await act({ loading: "Updating settings...", error: "Failed to update settings: ", success: "Settings updated (Changes may take a few minutes to reflect)" }, () => A.call("profSet", { cn: Number(value.clan_notifications) })); setBusy(false); },
  });
  return (
    <FieldsDisabledProvider value={busy}>
      <form id="submit-list-settings" className="w-full flex flex-col gap-4 items-center py-2" onSubmit={submits(form)}>
        <form.AppField name="clan_notifications">{(field) => (
          <field.DropdownField label="Clan notifications" labelNotes="You can choose here if you want to receive notifications when submissions from other members of your clan get accepted (either only if no other member has completed the same level yet, or all completions"
            options={["0", "1", "2"]} optionsDisplay={["None", "Only first clan completions", "All"]} placeholder="Select an option" classname="w-fit" />
        )}</form.AppField>
        <form.AppForm><form.SubscribeButton label="Save Changes" classname=" w-full" /></form.AppForm>
      </form>
    </FieldsDisabledProvider>
  );
}

function MergeRequest() {
  const A = useAuth(), [target, setTarget] = useState(""), [pick, setPick] = useState(false), [players, setPlayers] = useState<string[]>([]);
  useEffect(() => { if (pick && !players.length) A.call<{ names: string[] }>("userPick", { kind: "placeholder" }).then((r) => setPlayers(r.names || []), () => {}); }, [pick]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex flex-col w-full gap-2">
      <p className="text-secondary-light wrap-break-word leading-relaxed">You can request here for your account to be merged with a placeholder account (one that was created automatically after the data migration from the previous website, or because you created/verified/published a level on the list).</p>
      <div className="flex flex-col lg:flex-row w-full max-w-full gap-2">
        <Button type="button" variant="outline" className="w-fit gap-1 text-secondary-foreground" onClick={() => setPick(true)}>Selected User:<span className="text-secondary-light">{target || "None"}</span></Button>
        <Button type="button" className="w-full" onClick={() => { if (target) act({ loading: "Submitting merge request...", error: "Failed to submit merge request: ", success: () => "Submitted merge request for " + target }, () => A.call("mergeReq", { target })); }}>Submit merge request</Button>
      </div>
      {pick && <Picker kind="user" sub="Merge requests can only be used for accounts that haven't previously been linked to another discord account. If you cannot find your account here, ask the list staff." value={target} items={players.filter((p) => p.toLowerCase() !== A.profile!.lower).map((p) => ({ key: p, label: p }))} onClose={() => setPick(false)} onSave={setTarget} />}
    </div>
  );
}

function ConnectedAccounts({ me }: { me: Me }) {
  const A = useAuth(), name = A.profile!.username, dc = me.discord, [pw, setPw] = useState(false);
  const own = A.user!.uid.startsWith("discord_"); // the account was made with Discord
  const google = A.user!.providerData.find((p) => p.providerId === "google.com"), hasPw = A.user!.providerData.some((p) => p.providerId === "password"), mail = madeUpMail(A.user!.email) ? "" : A.user!.email || "";
  const linkDiscord = async () => {
    const t = await A.token();
    const j = await fetch("/api/discord-link?step=start", { method: "POST", headers: { Authorization: "Bearer " + t } }).then((r) => r.json()).catch(() => ({}));
    if (j?.url) location.href = j.url; else toast("Failed to connect account: " + (j?.message || "Unknown error"), true);
  };
  const linkGoogle = () => act({ loading: "Connecting account...", error: "Failed to connect account: ", success: "Google account connected" }, async () => { const e = await A.linkGoogle(); return { ok: !e, message: e }; });
  return (
    <div className="flex flex-col gap-4">
      {own ? (
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex gap-4">
            <DiscordIcon size={64} color="#7289da" />
            <div className="flex flex-col justify-center ml-4 w-2xs">
              <h3 className="text-lg font-semibold">Discord</h3>
              <p>{dc?.name || name}</p>
              {!!dc?.at && <p className="text-secondary-light">Added on {day(dc.at)}</p>}
            </div>
          </div>
          <p className="text-secondary-light block flex-1 text-justify">This is the main account you use to log in. If you ever want to move your Timmylist account to another discord account, please contact a staff member.</p>
        </div>
      ) : (
        <ConnectedAccount icon={<DiscordIcon size={64} color="#7289da" />} name="Discord" onConnect={linkDiscord} onEdit={linkDiscord} who={dc && <><p>{dc.name}</p>{!!dc.at && <p className="text-secondary-light">Added on {day(dc.at)}</p>}</>}>
          You can link your Discord account to your Timmylist account here. This is used to log in with it as well, and to show its avatar and decoration.
        </ConnectedAccount>
      )}
      <ConnectedAccount icon={<GoogleIcon size={64} />} name="Google" onConnect={linkGoogle} who={google && <p className="truncate">{google.email || google.displayName}</p>}>
        You can link your Google account to your Timmylist account here. This is used to log in with it as well, for example if you ever lose access to your Discord account.
      </ConnectedAccount>
      <ConnectedAccount icon={<KeyRound size={64} className="shrink-0 text-secondary-light" />} name="Password" onConnect={() => setPw(true)} onEdit={() => setPw(true)} who={hasPw && <><p>{name}</p><p className="text-secondary-light truncate">{mail || "No email added"}</p></>}>
        You can set a password here to log in with your username or email as well. Your email is only used to log in and to reset your password.
      </ConnectedAccount>
      {pw && <PasswordDialog has={hasPw} mail={mail} onClose={() => setPw(false)} />}
    </div>
  );
}

function DeveloperSettings() {
  const A = useAuth(), [life, setLife] = useState("");
  const create = async () => {
    // AREDL: without a lifetime nothing happens; else "Creating API key..." then "API key created and copied to clipboard. Expiration date: ..."
    if (!Number(life)) return;
    let exp = 0;
    await act({ loading: "Creating API key...", error: "Failed to create API key: ", success: () => "API key created and copied to clipboard. Expiration date: " + new Date(exp).toLocaleString() }, async () => {
      const k = await A.call<{ key: string; exp: number }>("apiKey", { min: Number(life) });
      if (!k.ok) return k;
      exp = k.exp; await navigator.clipboard.writeText(k.key);
      return { ok: true };
    });
  };
  const revoke = async () => { const r = await act({ loading: "Logging out all sessions...", error: "Failed to logout all sessions: ", success: "Logged out all sessions successfully" }, () => A.call("revokeAll")); if (r.ok) A.signOut(); };
  return (
    <div>
      <p className={TEXT}>The{" "}<a className={A_LINK} href="/api/v2" target="_blank" rel="noopener">Timmylist REST API</a>{" "}is publicly available, and you can refer to the{" "}<a className={A_LINK} href="/api/v2/docs" target="_blank" rel="noopener">API documentation</a>. To use authenticated endpoints, you must provide your API Key in the header, as a bearer token authorization header (See the documentation for more information). You can create a new API key below:</p>
      <label htmlFor="api-key-lifetime">API Key lifetime (in minutes):</label>
      <Input id="api-key-lifetime" type="text" className="w-full h-fit whitespace-normal" placeholder="API Key lifetime (in minutes) (up to 1 year)" value={life} onChange={(e) => { const v = e.target.value; if (/^\d*$/.test(v)) setLife(v && Number(v) > 525600 ? "525600" : v); }} />
      <div className="flex flex-wrap flex-row gap-3 my-2">
        <Button type="button" className="w-fit h-fit whitespace-normal" onClick={create}>Create and copy API Key to clipboard</Button>
        <Button type="button" variant="destructive" className="w-fit h-fit whitespace-normal" onClick={revoke}>Log out all sessions and revoke all API Keys</Button>
      </div>
    </div>
  );
}

function AccountDeletion({ me, change }: { me: Me; change: Change }) {
  const A = useAuth(), [ask, setAsk] = useState(false);
  const send = async () => { const r = await A.call<{ t: number }>("delReq"); if (r.ok) { change({ delAt: r.t || Date.now() }); toast("Your request was sent. The staff will delete your account soon."); } else toast("Failed to delete user: " + (r.message || "Unknown error"), true); };
  return (
    <div>
      <p className={TEXT}>You can choose to delete your account here. The list staff will remove your account and your profile, and clear your Discord data. Some logs may still be retained for abuse prevention. Do note that your records and any levels you verified stay on the Timmylist, and your name will be converted back to a placeholder player instead.{me.delAt ? " You asked for your account to be deleted on " + day(me.delAt) + "." : ""}</p>
      <Button type="button" variant="destructive" className="w-fit h-fit whitespace-normal self-end" onClick={() => setAsk(true)}>Delete Account</Button>
      {ask && <Confirm title="Confirm Account Deletion" button="Delete" text="Are you sure you want to delete your account? This action cannot be undone." destructive onClose={() => setAsk(false)} onConfirm={send} />}
    </div>
  );
}

// the window behind "Password": a new password, and an email for an account that has none yet
function PasswordDialog({ has, mail, onClose }: { has: boolean; mail: string; onClose: () => void }) {
  const A = useAuth(), [first] = useState({ has, mail }); // what the account had when the window opened
  // changing it takes the current password; an account without an email can add one here, with or without a new password
  const extra = first.has && !first.mail;
  const rules = z.object({
    current: first.has ? z.string({ error: "No password provided." }) : z.string().nullable(),
    password: extra ? passwordRule.nullable() : passwordRule,
    email: first.has ? emailRule.nullable() : emailRule,
  }).refine((v) => v.password || v.email, { path: ["password"], message: "No changes have been made." });
  const form = useAppForm({
    defaultValues: { current: null, password: null, email: first.has ? null : first.mail || null } as { current: string | null; password: string | null; email: string | null },
    validators: { onChange: rules },
    onSubmit: async ({ value }) => {
      const v = rules.parse(value), current = v.current ?? "", run = async (m: Parameters<typeof act>[0], f: () => Promise<string>) => (await act(m, async () => { const e = await f(); return { ok: !e, message: e }; })).ok;
      if (first.has && v.email && !(await run({ loading: "Sending email...", error: "Failed to add email: ", success: "Open the link we sent to " + v.email + " to finish" }, () => A.setEmail(current, v.email!)))) return;
      if (v.password && !(await run({ loading: "Updating password...", error: "Failed to update password: ", success: "Password updated" }, () => A.setPassword(current, v.password!, v.email ?? "")))) return;
      onClose();
    },
  });
  const wide = { classname: "max-w-none", wrapperClassname: "w-full" };
  return (
    <Dialog className={FORM_WINDOW} title={first.has ? "Edit password" : "Set password"} sub={extra ? "Change your password, or add an email to be able to reset it if you ever forget it." : first.has ? "Choose a new password for your account." : "Set a password to log in with your username or email as well."} onClose={onClose}>
      <FormWindow id="edit-password" form={form} label={first.has ? "Save Changes" : "Set password"}>
        {first.has && <form.AppField name="current">{(field) => <field.PasswordField label="Current password:" required placeholder="Your current password" autoComplete="current-password" {...wide} />}</form.AppField>}
        <form.AppField name="password">{(field) => <field.PasswordField label="New password:" required={!extra} placeholder="At least 8 characters" autoComplete="new-password" {...wide} />}</form.AppField>
        {(!first.has || !first.mail) && <form.AppField name="email">{(field) => <field.EmailField label="Email:" required={!first.has} placeholder="Your email address" {...wide} />}</form.AppField>}
      </FormWindow>
    </Dialog>
  );
}

// Display settings, kept in this browser like AREDL's
function DisplaySettings() {
  const on = useSettings();
  const row = (k: keyof typeof on, id: string, label: string, text: string) => (
    <>
      <div className="flex items-center gap-2">
        <Toggle id={id} checked={on[k]} onChange={(v) => saveSetting(k, v)} />
        <label htmlFor={id}>{label} {on[k] ? "enabled" : "disabled"}</label>
      </div>
      <p className={TEXT}>{text}</p>
    </>
  );
  return (
    <>
      {row("thumbnails_enabled", "thumbnailsEnabled", "Level thumbnails are", "You can disable the level thumbnails shown on the profile pages if they are causing lag or performance issues on your device.")}
      {row("record_details_enabled", "recordDetailsEnabled", "Record details are", "Displays additional records information on profile pages. This includes, for each record, the awarded points and either the date the record was achieved for classic mode or the completion time for platformer mode.")}
      {row("points_compact_enabled", "pointsCompactEnabled", "Compact points display is", "Uses a more compact display for points on profile pages. Used to properly display points on smaller screens for high-ranked profiles.")}
    </>
  );
}

// AREDL's Website Theme picker (react-color-palette: saturation square, hue bar, HEX field)
function hexToHsv(hex: string) {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m;
  let h = 0; if (d) { h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return { h, s: M ? d / M : 0, v: M };
}
function hsvToHex(h: number, s: number, v: number) {
  const f = (k: number) => { const x = (k + h / 60) % 6; return v - v * s * Math.max(0, Math.min(x, 4 - x, 1)); };
  return "#" + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}
function ThemeSection() {
  const [hex, setHex] = useState(readTheme().toUpperCase());
  const [text, setText] = useState(hex);
  const [hsv, setHsv] = useState(() => hexToHsv(/^#[0-9a-f]{6}$/i.test(hex) ? hex : DEFAULT_HEX));
  const sat = useRef<HTMLDivElement>(null), hue = useRef<HTMLDivElement>(null);
  const commit = (h: { h: number; s: number; v: number }) => { setHsv(h); const x = hsvToHex(h.h, h.s, h.v); setHex(x); setText(x); applyTheme(x); saveTheme(x); };
  const drag = (el: HTMLDivElement | null, move: (x: number, y: number) => void) => (e: React.PointerEvent) => {
    if (!el) return;
    const go = (ev: PointerEvent | React.PointerEvent) => { const r = el.getBoundingClientRect(); move(Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))); };
    go(e);
    const mv = (ev: PointerEvent) => go(ev), up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  return (
    <section className={cn(SECTION, "border-border lg:w-[30%] min-w-0 self-stretch")}>
      <h2 className="text-xl sm:text-2xl font-semibold text-secondary-foreground">Website Theme</h2>
      <Separator className="w-12 sm:w-16 bg-secondary-foreground" />
      <div className="flex flex-col w-fit gap-2">
        <div className="rcp-root rcp">
          <div className="rcp-interactive" onPointerDown={drag(sat.current, (x, y) => commit({ ...hsv, s: x, v: 1 - y }))}>
            <div ref={sat} className="rcp-saturation" style={{ height: 200, backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }}>
              <div className="rcp-saturation-cursor" style={{ left: hsv.s * 100 + "%", top: (1 - hsv.v) * 100 + "%", backgroundColor: hex }} />
            </div>
          </div>
          <div className="rcp-body">
            <section className="rcp-section">
              <div className="rcp-interactive" onPointerDown={drag(hue.current, (x) => commit({ ...hsv, h: x * 360 }))}>
                <div ref={hue} className="rcp-hue">
                  <div className="rcp-hue-cursor" style={{ left: (hsv.h / 360) * 100 + "%", backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }} />
                </div>
              </div>
            </section>
            <section className="rcp-section">
              <div className="rcp-fields">
                <div className="rcp-fields-floor">
                  <div className="rcp-field">
                    <input id="hex" className="rcp-field-input" value={text} onChange={(e) => { setText(e.target.value); if (/^#[0-9a-f]{6}$/i.test(e.target.value)) commit(hexToHsv(e.target.value)); }} />
                    <label htmlFor="hex" className="rcp-field-label">HEX</label>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={() => commit(hexToHsv(DEFAULT_HEX))}>Reset to default</Button>
      </div>
    </section>
  );
}

