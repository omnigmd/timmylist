import { PagePending } from "../components/Load";
import { ScrollArea } from "../components/ui/scroll";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, KeyRound, Pencil, Plus, RefreshCcw } from "lucide-react";
import { cn } from "../lib/cn";
import { useForm, useStore } from "@tanstack/react-form";
import { z } from "zod";
import { FieldLabel, SubscribeButton, TextField } from "../components/ui/form";
import { clearReads } from "../lib/query";
import { get, levelPrefix, type Level, type Profile } from "../lib/api";
import { useAuth, madeUpMail } from "../lib/auth";
import { useRequireAuth } from "../lib/authToast";
import { AVATAR_DEFAULT } from "../lib/avatar";
import { Dropdown, MenuRadios } from "../components/Menu";
import { Picker } from "../components/Picker";
import { FORM_WINDOW, FormWindow, emailRule, passwordRule } from "../components/Login";
import { DiscordIcon, GoogleIcon } from "../components/icons";
import { BTN_DESTRUCTIVE, BTN_OUTLINE, BTN_PRIMARY, Confirm, Dialog, Toggle } from "../components/SettingsDialog";
import { act, toast } from "../components/Toaster";
import { Avatar } from "../components/Avatar";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { applyTheme, readTheme, saveTheme, DEFAULT_HEX } from "../lib/theme";
import { COUNTRIES } from "../lib/countries";
import { meta } from "../lib/meta";

// AREDL's Settings page, section for section: Profile, List Settings, Merge Request, Display Settings, Website Theme,
// Connected Accounts, Developer Settings and Account Deletion. Saves to the same places as the classic site
// (profiles/<name> in the database and the site's /api/social server).
export const Route = createFileRoute("/settings")({ head: () => ({ meta: [...meta({ title: "Settings", description: "Manage your Timmylist account and website settings" }), { name: "robots", content: "noindex" }] }), component: Settings });

const SECTION = "w-full max-w-full flex flex-col gap-3 sm:gap-4 p-4 sm:p-6 box-border rounded-lg border bg-background shadow-sm overflow-x-hidden";
const FIELD = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const AREA = "flex w-full min-h-10 max-h-30 rounded-md bg-background-light hover:bg-background-semilight px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content max-w-none";
const NOTE = "text-secondary-light p-0 m-0 wrap-break-word leading-snug";
const TEXT = "text-secondary-light mb-2 wrap-break-word leading-relaxed";
const WRAP_BTN = "inline-flex cursor-pointer items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg px-4 py-2 w-fit h-fit whitespace-normal";
const A_LINK = "text-primary font-semibold hover:underline";

function Section({ title, children, className, danger }: { title: string; children: ReactNode; className?: string; danger?: boolean }) {
  return (
    <section className={cn(SECTION, danger ? "border-destructive" : "border-border", className ?? "wrap-break-word")}>
      <h2 className={cn("text-xl sm:text-2xl font-semibold", danger ? "text-destructive" : "text-secondary-foreground")}>{title}</h2>
      <div role="none" className={cn("shrink-0 h-0.5 w-12 sm:w-16", danger ? "bg-destructive" : "bg-secondary-foreground")} />
      {children}
    </section>
  );
}
// one of AREDL's Connected Accounts: its icon, who you are there (or a Connect button), a pencil to change it, and what it is for
function Account({ icon, name, who, onConnect, onEdit, children }: { icon: ReactNode; name: string; who?: ReactNode; onConnect: () => void; onEdit?: () => void; children: ReactNode }) {
  return (
    <div className="flex gap-4 flex-col lg:flex-row">
      <div className="flex gap-4">
        {icon}
        <div className="flex gap-2 ml-4 w-2xs items-center">
          <div className="flex flex-col justify-center min-w-0">
            <h3 className="text-lg font-semibold">{name}</h3>
            {who || <button type="button" className={cn(BTN_PRIMARY, "w-fit")} onClick={onConnect}><Plus />Connect</button>}
          </div>
          {who && onEdit && <button type="button" aria-label={"Change " + name} className="ml-2 size-8 cursor-pointer hover:text-secondary-light" onClick={onEdit}><Pencil /></button>}
        </div>
      </div>
      <p className="text-secondary-light block flex-1">{children}</p>
    </div>
  );
}
// AREDL's switch with its label (and the hidden checkbox Radix puts next to it)
function Sw({ id, checked, onChange, label, wrap = "flex gap-2 py-2" }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; wrap?: string }) {
  return (
    <div className={wrap}>
      <Toggle id={id} checked={checked} onChange={onChange} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

function Settings() {
  // AREDL: /settings needs an account; without one you are sent home with "You must be logged in to access this page"
  const allowed = useRequireAuth();
  if (!allowed) return <PagePending />;
  return (
    <div className="w-full max-w-screen h-[calc(100vh-150px)] bg-background-dark rounded-xl flex flex-col box-border wrap-break-word p-2 sm:p-4 md:p-6 lg:p-8 overflow-x-hidden">
      <ScrollArea className="w-full h-[calc(100vh-150px)] overflow-x-hidden"><div className="pt-2 pb-2">
        <div className="py-6">
          <h1 className="text-secondary-foreground text-2xl sm:text-3xl lg:text-5xl font-bold mb-6 sm:mb-8 text-center wrap-break-word">Settings</h1>
          <div className="w-full overflow-x-auto px-0.5 sm:px-0">
            <main className="flex flex-col gap-6 sm:gap-10 w-full max-w-full sm:max-w-6xl mx-auto px-2 sm:px-4 overflow-x-hidden box-border">
              <SignedIn />
            </main>
          </div>
        </div>
      </div></ScrollArea>
    </div>
  );
}

// AREDL's settings schemas (route-*.js for /settings), with its own messages. The username can't be changed
// on Timmylist, so its field stays read-only and isn't part of the form.
const profileSchema = z.object({
  description: z.string().max(300, "Your description must be at most 300 characters."),
  country: z.string().refine((v) => v === "" || COUNTRIES.some(([c]) => c === v), "Invalid country code."),
  background_level: z.string().refine((v) => v === "" || /^\d+$/.test(v), "Invalid background level."),
});
const listSchema = z.object({ clan_notifications: z.enum(["0", "1", "2"]) });

/** a ban as /api/social gives it: when, why, until when (0 = permanent) and when it ended (0 = still going) */
type Ban = { t: number; why: string; until: number; end: number };
const day = (t: number) => new Date(t).toLocaleDateString();

function SignedIn() {
  const A = useAuth();
  const name = A.profile!.username, lower = A.profile!.lower;
  const [bio0, setBio0] = useState<string | null>(null);
  const [prof, setProf] = useState<{ avatar: string; banner: string; cc: string; st: string }>({ avatar: "", banner: "", cc: "", st: "" });
  const saved = useRef<{ avatar: string; cc: string }>({ avatar: "", cc: "" }); // cc "": no country picked yet
  const savedU = useRef<{ on: boolean; full: boolean } | null>(null);
  const profRead = useRef(false); // the saved profile was read, so saving can't wipe what it couldn't see
  const needProfile = () => { if (!profRead.current) throw new Error("Your profile couldn't be loaded. Reload the page and try again."); };
  const [bglv0, setBglv0] = useState("");
  const [unranked, setUnranked] = useState(false); const [full, setFull] = useState(true);
  const [busy, setBusy] = useState(false);
  const [ccLocked, setCcLocked] = useState(false); // AREDL: once a country is set, only staff can change it
  const [dc, setDc] = useState<{ name?: string; at?: number } | null>(null);
  const [pick, setPick] = useState<"" | "country" | "background" | "merge">("");
  const [levels, setLevels] = useState<Level[]>([]), [beaten, setBeaten] = useState<string[]>([]);
  const [players, setPlayers] = useState<string[]>([]);
  const [merge, setMerge] = useState("");
  const [banned, setBanned] = useState(false), [bans, setBans] = useState<Ban[]>([]);
  const [delAt, setDelAt] = useState(0), [ask, setAsk] = useState(false), [pw, setPw] = useState(false);
  const [life, setLife] = useState("");

  useEffect(() => {
    A.call<{ bio: string; bglv?: string }>("profGet", { u: name }).then((r) => { setBio0(r.bio || ""); setBglv0(r.bglv || ""); form.setFieldValue("description", r.bio || "", { dontUpdateMeta: true }); form.setFieldValue("background_level", r.bglv || "", { dontUpdateMeta: true }); });
    A.call<{ cn: number; delReq: number; banned?: boolean; bans?: Ban[] }>("mySet").then((r) => { listForm.setFieldValue("clan_notifications", String(Number(r.cn) || 0), { dontUpdateMeta: true }); setDelAt(Number(r.delReq) || 0); setBanned(!!r.banned); setBans(r.bans || []); });
    A.call<{ names?: string[]; part?: string[] }>("unranked").then((r) => { const me = name.toLowerCase(), low = (a?: string[]) => (a || []).map((x) => String(x).toLowerCase()); setUnranked(low(r.names).includes(me)); setFull(!low(r.part).includes(me)); savedU.current = { on: low(r.names).includes(me), full: !low(r.part).includes(me) }; });
    get<Level[]>("/levels").then(setLevels, () => {});
    get<{ records: { level: { id: number | string } | null }[] }>("/users/" + encodeURIComponent(name) + "?list=all").then((u) => setBeaten(u.records.map((r) => String(r.level?.id))), () => {});
    (async () => {
      const F = await import("firebase/firestore");
      const d = await F.getDoc(F.doc(A.db!, "profiles/" + lower)).catch(() => null);
      profRead.current = !!d;
      if (d?.exists()) { const o = d.data() as Record<string, string>; setProf({ avatar: o.avatar || "", banner: o.banner || "", cc: o.cc || "", st: o.st || "" }); saved.current = { avatar: o.avatar || "", cc: o.cc || "" }; setCcLocked(!!o.cc); form.setFieldValue("country", o.cc || "", { dontUpdateMeta: true }); }
      const x = await F.getDoc(F.doc(A.db!, "discord/" + A.user!.uid)).catch(() => null);
      if (x?.exists()) { const o = x.data() as Record<string, unknown>; setDc({ name: String(o.name || o.username || o.n || ""), at: Number(o.at || o.ts || 0) }); }
    })();
  }, [name]);
  useEffect(() => { if (pick === "merge" && !players.length) A.call<{ names: string[] }>("userPick", { kind: "placeholder" }).then((r) => setPlayers(r.names || []), () => {}); }, [pick]);

  // AREDL's profile settings form: TanStack Form, checked with its schema on every change
  const form = useForm({
    defaultValues: { description: "", country: "", background_level: "" },
    validators: { onChange: profileSchema },
    onSubmit: async ({ value }) => {
      setBusy(true);
      // AREDL's profile save (PATCH /users/@me): "Updating user..." then its result
      await act({ loading: "Updating user...", error: "Failed to update user: ", success: "User updated (Changes may take a few minutes to reflect)" }, async () => {
        needProfile();
        const bio = value.description, bglv = value.background_level, cc = value.country;
        const bioCh = bio0 !== null && bio !== bio0, bgCh = bglv !== bglv0;
        const uCh = !!savedU.current && (unranked !== savedU.current.on || (unranked && full !== savedU.current.full));
        if (!bioCh && !bgCh && !uCh && cc === saved.current.cc && prof.avatar === saved.current.avatar) throw new Error("No changes have been made.");
        if (uCh) { const r = await A.call("setUnranked", { on: unranked, full }); if (!r.ok) return r; savedU.current = { on: unranked, full }; }
        if (bioCh || bgCh) {
          const r = await A.call("profSet", { ...(bioCh ? { bio } : {}), ...(bgCh ? { bglv } : {}) });
          if (!r.ok) return r;
          setBio0(bio); setBglv0(bglv);
        }
        const F = await import("firebase/firestore");
        await F.setDoc(F.doc(A.db!, "profiles/" + lower), { uid: A.user!.uid, avatar: prof.avatar, banner: prof.banner, cc, st: cc === "us" ? prof.st : "", ts: Date.now() });
        saved.current = { avatar: prof.avatar, cc };
        setProf((p) => ({ ...p, cc })); setCcLocked(!!cc);
        clearReads();
        return { ok: true };
      });
      setBusy(false);
    },
  });
  // AREDL's list settings form (clan notifications)
  const listForm = useForm({
    defaultValues: { clan_notifications: "0" },
    validators: { onChange: listSchema },
    // AREDL's PATCH /users/@me/settings
    onSubmit: async ({ value }) => { await act({ loading: "Updating settings...", error: "Failed to update settings: ", success: "Settings updated (Changes may take a few minutes to reflect)" }, () => A.call("profSet", { cn: Number(value.clan_notifications) })); },
  });
  const submitWith = (f: { handleSubmit: () => unknown }) => (e: React.FormEvent) => { e.preventDefault(); e.stopPropagation(); f.handleSubmit(); };
  const errs = (m: { isTouched: boolean; isValid: boolean; errors: unknown[] }, tried: boolean) => ((tried || m.isTouched) && !m.isValid ? (m.errors as { message?: string }[]) : null);
  // your featured badge sits on the picture here too
  const badge = useQuery({ queryKey: ["featured", name], enabled: !!name, queryFn: () => get<Profile>("/users/" + encodeURIComponent(name)).then((p) => p.featured_badge ?? null, () => null) }).data;
  // AREDL's Refresh Avatar: pulls your picture (and decoration) from Discord again, or from Google for an account without Discord.
  const qc = useQueryClient();
  const whole = (avatar: string) => ({ uid: A.user!.uid, avatar, banner: prof.banner, cc: saved.current.cc, st: prof.st, ts: Date.now() });
  const refreshAvatar = async () => {
    await act({ loading: "Refreshing avatar...", error: "Failed to refresh avatar: ", success: "Avatar refreshed successfully, changes might take a few minutes to appear" }, async () => {
      needProfile();
      if (!dc) {
        const g = A.user!.providerData.find((p) => p.providerId === "google.com")?.photoURL;
        if (!g || !/^https:\/\//.test(g)) return { ok: false, message: "Connect your Discord account first." };
        const F = await import("firebase/firestore");
        await F.setDoc(F.doc(A.db!, "profiles/" + lower), whole(g), { merge: true });
        saved.current = { ...saved.current, avatar: g }; setProf((p) => ({ ...p, avatar: g })); clearReads();
        return { ok: true };
      }
      const t = await A.token();
      await fetch("/api/discord-link?step=refresh", { method: "POST", headers: { Authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify({ uid: A.user!.uid, force: true }) }).catch(() => null);
      const F = await import("firebase/firestore");
      const x = await F.getDoc(F.doc(A.db!, "discord/" + A.user!.uid));
      const av = x.exists() ? String((x.data() as Record<string, unknown>).avatar || "") : "";
      if (!av) return { ok: false, message: "No Discord avatar found." };
      await F.setDoc(F.doc(A.db!, "profiles/" + lower), whole(av), { merge: true });
      saved.current = { ...saved.current, avatar: av };
      setProf((p) => ({ ...p, avatar: av }));
      clearReads(); qc.invalidateQueries({ queryKey: ["decorations"] });
      return { ok: true };
    });
  };
  const linkDiscord = async () => {
    const t = await A.token();
    const j = await fetch("/api/discord-link?step=start", { method: "POST", headers: { Authorization: "Bearer " + t } }).then((r) => r.json()).catch(() => ({}));
    if (j?.url) location.href = j.url; else toast("Failed to connect account: " + (j?.message || "Unknown error"), true);
  };
  const cc = useStore(form.store, (st) => st.values.country), bglv = useStore(form.store, (st) => st.values.background_level);
  const country = COUNTRIES.find(([c]) => c === cc);
  // AREDL's field: with none picked it shows the hardest beaten classic level, named "<level> (Default)"
  const order = (l: Level) => l.position ?? (l.legacy ? 1e6 : 2e6);
  const bgDefault = levels.filter((l) => !l.platformer && beaten.includes(String(l.id))).sort((x, y) => order(x) - order(y))[0];
  const bgShown = levels.find((l) => String(l.id) === bglv) || bgDefault;
  const cnv = useStore(listForm.store, (st) => st.values.clan_notifications);
  const own = A.user!.uid.startsWith("discord_"); // the account was made with Discord
  const google = A.user!.providerData.find((p) => p.providerId === "google.com"), hasPw = A.user!.providerData.some((p) => p.providerId === "password"), mail = madeUpMail(A.user!.email) ? "" : A.user!.email || "";
  const linkGoogle = () => act({ loading: "Connecting account...", error: "Failed to connect account: ", success: "Google account connected" }, async () => { const e = await A.linkGoogle(); return { ok: !e, message: e }; });
  const revoke = async () => { const r = await act({ loading: "Logging out all sessions...", error: "Failed to logout all sessions: ", success: "Logged out all sessions successfully" }, () => A.call("revokeAll")); if (r.ok) A.signOut(); };

  return (
    <>
      <Section title="Profile">
        <form id="submit-profile-settings" className="w-full flex flex-col gap-4 items-center py-6" onSubmit={submitWith(form)}>
         <form.Subscribe selector={(st) => st.submissionAttempts > 0}>{(tried) => (<>
          <div className="flex flex-col lg:flex-row w-full gap-2">
            <div className="w-2/3">
              <div className="flex flex-col w-full">
                <label htmlFor="global_name">Global name:</label>
                <input id="global_name" type="text" className={cn(FIELD, "field-sizing-content max-w-none")} placeholder="Enter your global name" value={name} disabled title="Usernames can't be changed. Ask a list admin if you need a different one." />
              </div>
              <form.Field name="description">{(f) => (
                <div className="flex flex-col w-full">
                  <FieldLabel htmlFor="description" label="Description:" errors={errs(f.state.meta, tried)} />
                  <textarea id="description" name="description" className={AREA} placeholder="Type a short description of your profile here" value={f.state.value} disabled={bio0 === null} onBlur={f.handleBlur} onChange={(e) => f.handleChange(e.target.value)} />
                </div>
              )}</form.Field>
            </div>
            <div className="flex w-1/3 flex-col gap-4 items-center">
              <Avatar name={name} src={prof.avatar || AVATAR_DEFAULT} badge={badge} smallBadge className="size-32" />
              <button type="button" className={BTN_PRIMARY} onClick={refreshAvatar}><RefreshCcw />Refresh Avatar</button>
            </div>
          </div>
          <div className="flex flex-col w-full">
            <form.Field name="country">{(f) => <FieldLabel htmlFor="country" label="Country:" errors={errs(f.state.meta, tried)} />}</form.Field>
            <p className={NOTE}>{ccLocked ? "Note: You have already set your country. Please contact a staff member to be able to change it." : "Note: You can only set your country once. After it has been set, you will have to contact a staff member to change it again."}</p>
            <button type="button" id="country" disabled={ccLocked} className={cn(ccLocked ? BTN_OUTLINE.replace("cursor-pointer ", "") : BTN_OUTLINE, "w-fit max-w-none", ccLocked && "opacity-50 cursor-not-allowed")} onClick={() => setPick("country")}>
              <span className="text-secondary-foreground flex gap-2 items-center">{!cc ? "None" : <><img className="min-w-8 min-h-8 max-w-8 max-h-8 object-contain" src={"/assets/flags/" + cc + ".svg"} alt="" />{country ? country[1] : "Unknown"}</>}</span>
            </button>
          </div>
          <div className="flex flex-col w-full gap-2">
            {banned ? <>Leaderboard status: <p className="text-secondary-light">You have been banned from the list.</p></> : (<>
            <div className="flex flex-col">
              <label htmlFor="unranked">Leaderboard status:</label>
              <p className={NOTE}>You can choose here whether you want to be on the leaderboard or not. If unranked, you will still be able to submit records and see your profile, but you will not get any points for your completions nor will you appear on the leaderboard.</p>
              <Sw id="unranked" checked={unranked} label={unranked ? "Unranked" : "Normal"} onChange={(v) => setUnranked(v)} />
            </div>
            {unranked && <div className="flex flex-col">
              <label htmlFor="full_unranked">Unranked status:</label>
              <p className={NOTE}>When unranked, whether your completions should still contribute points to your country and clan&apos;s profiles or not. (Regardless of this setting, your own profile will stay unranked)</p>
              <Sw id="full_unranked" checked={full} label={full ? "Fully unranked" : "User profile only"} onChange={(v) => setFull(v)} />
            </div>}
            </>)}
          </div>
          <div className="flex flex-col">
            <form.Field name="background_level">{(f) => <FieldLabel htmlFor="background_level" label="Profile background:" errors={errs(f.state.meta, tried)} />}</form.Field>
            <p className="text-secondary-light text-sm leading-snug">You can select here the background image that should be displayed on your profile, among the levels you&apos;ve beaten. If you don&apos;t select any, your hardest beaten level will be used as the default one.</p>
            <div className="w-full flex justify-center">
              <button type="button" id="background_level" onClick={() => setPick("background")} className="group max-w-xs w-full border border-border rounded-xl overflow-hidden transition-all duration-200 transform hover:scale-[1.015] hover:shadow-md hover:border-primary cursor-pointer">
                <div className="relative">
                  {/* AREDL: with nothing picked it points at its level-0 thumbnail, which doesn't exist, so the browser shows a broken picture */}
                  <img src={bgShown?.thumbnail || "https://raw.githubusercontent.com/All-Rated-Extreme-Demon-List/Thumbnails/main/levels/full/0.webp"} alt="Profile background" className="w-full object-cover aspect-video" />
                  <div className="absolute bottom-0 w-full bg-black/50 text-white text-center text-sm py-1 px-2">{bgShown ? bgShown.name + (bgShown === bgDefault ? " (Default)" : "") : "None"}</div>
                </div>
              </button>
            </div>
          </div>
         </>)}</form.Subscribe>
          <SubscribeButton form={form} label="Save Changes" className="w-full" disabled={busy} />
        </form>
      </Section>

      {bans.length > 0 && (
        <Section title="Ban History">
          <div className="flex flex-col gap-4"><div className="flex gap-4 flex-col lg:flex-row">
            {bans.map((b) => (
              <div key={b.t} className="p-4 border rounded-lg text-destructive">
                <p className="text-secondary-light">{day(b.t)} - {b.end ? day(b.end) + " (Ended)" : b.until ? day(b.until) : "Permanent"}</p>
                <p className="text-destructive font-semibold uppercase">Banned</p>
                <p className="text-secondary-foreground">Reason: {b.why || "No reason provided"}</p>
              </div>
            ))}
          </div></div>
        </Section>
      )}

      <Section title="List Settings">
        <form id="submit-list-settings" className="w-full flex flex-col gap-4 items-center py-2" onSubmit={submitWith(listForm)}>
          <div className="flex flex-col">
            <label htmlFor="clan_notifications">Clan notifications</label>
            <p className={NOTE}>You can choose here if you want to receive notifications when submissions from other members of your clan get accepted (either only if no other member has completed the same level yet, or all completions</p>
            <Dropdown align="start" trigger={(open) => (
              <button type="button" className="focus:outline-none">
                <div id="clan_notifications" className="flex items-center max-w-full rounded-md bg-background-light p-4 text-lg ring-offset-background cursor-pointer hover:bg-background-semilight transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 text-secondary-foreground w-fit">
                  {["None", "Only first clan completions", "All"][Number(cnv)] ?? "None"}<ChevronDown className={cn("min-h-5 min-w-5 max-h-5 max-w-5 transition-all text-primary", open && "transform rotate-180")} />
                </div>
              </button>
            )}>
              <MenuRadios value={cnv} onChange={(v) => listForm.setFieldValue("clan_notifications", v)} options={["None", "Only first clan completions", "All"].map((l, i) => ({ value: String(i), label: l }))} />
            </Dropdown>
          </div>
          <SubscribeButton form={listForm} label="Save Changes" className="w-full" />
        </form>
      </Section>

      <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 w-full items-stretch min-w-0 max-w-full box-border">
        <div className="w-full lg:w-[70%] flex flex-col min-w-0 justify-center max-w-full box-border">
          <div className="flex flex-col gap-4 sm:gap-6">
            <Section title="Merge Request" className="">
              <div className="flex flex-col w-full gap-2">
                <p className="text-secondary-light wrap-break-word leading-relaxed">You can request here for your account to be merged with a placeholder account (one that was created automatically after the data migration from the previous website, or because you created/verified/published a level on the list).</p>
                <div className="flex flex-col lg:flex-row w-full max-w-full gap-2">
                  <button type="button" className={cn(BTN_OUTLINE, "w-fit gap-1 text-secondary-foreground")} onClick={() => setPick("merge")}>Selected User:<span className="text-secondary-light">{merge || "None"}</span></button>
                  <button type="button" className={cn(BTN_PRIMARY, "w-full")} onClick={() => { if (merge) act({ loading: "Submitting merge request...", error: "Failed to submit merge request: ", success: () => "Submitted merge request for " + merge }, () => A.call<{ target: string }>("mergeReq", { target: merge })); }}>Submit merge request</button>
                </div>
              </div>
            </Section>
            <DisplaySection />
          </div>
        </div>
        <ThemeSection />
      </div>

      <Section title="Connected Accounts" className="">
        <div className="flex flex-col gap-4">
          {own ? (
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="flex gap-4">
                <DiscordIcon size={64} className="text-[#7289da]" />
                <div className="flex flex-col justify-center ml-4 w-2xs">
                  <h3 className="text-lg font-semibold">Discord</h3>
                  <p>{dc?.name || name}</p>
                  {!!dc?.at && <p className="text-secondary-light">Added on {day(dc.at)}</p>}
                </div>
              </div>
              <p className="text-secondary-light block flex-1 text-justify">This is the main account you use to log in. If you ever want to move your Timmylist account to another discord account, please contact a staff member.</p>
            </div>
          ) : (
            <Account icon={<DiscordIcon size={64} className="text-[#7289da]" />} name="Discord" onConnect={linkDiscord} onEdit={linkDiscord} who={dc && <><p>{dc.name}</p>{!!dc.at && <p className="text-secondary-light">Added on {day(dc.at)}</p>}</>}>
              You can link your Discord account to your Timmylist account here. This is used to log in with it as well, and to show its avatar and decoration.
            </Account>
          )}
          <Account icon={<GoogleIcon size={64} />} name="Google" onConnect={linkGoogle} who={google && <p className="truncate">{google.email || google.displayName}</p>}>
            You can link your Google account to your Timmylist account here. This is used to log in with it as well, for example if you ever lose access to your Discord account.
          </Account>
          <Account icon={<KeyRound size={64} className="shrink-0 text-secondary-light" />} name="Password" onConnect={() => setPw(true)} onEdit={() => setPw(true)} who={hasPw && <><p>{name}</p><p className="text-secondary-light truncate">{mail || "No email added"}</p></>}>
            You can set a password here to log in with your username or email as well. Your email is only used to log in and to reset your password.
          </Account>
        </div>
      </Section>

      <Section title="Developer Settings" className="">
        <div>
          <p className={TEXT}>The <a className={A_LINK} href="/api/v2" target="_blank" rel="noopener">Timmylist REST API</a> is publicly available, and you can refer to the <a className={A_LINK} href="/api/v2/docs" target="_blank" rel="noopener">API documentation</a>. To use authenticated endpoints, you must provide your API Key in the header, as a bearer token authorization header (See the documentation for more information). You can create a new API key below:</p>
          <label htmlFor="api-key-lifetime">API Key lifetime (in minutes):</label>
          <input id="api-key-lifetime" type="text" className={cn(FIELD, "w-full h-fit whitespace-normal")} placeholder="API Key lifetime (in minutes) (up to 1 year)" value={life} onChange={(e) => { const v = e.target.value; if (/^\d*$/.test(v)) setLife(v && Number(v) > 525600 ? "525600" : v); }} />
          <div className="flex flex-wrap flex-row gap-3 my-2">
            <button type="button" className={cn(WRAP_BTN, "bg-primary text-primary-foreground hover:bg-accent")} onClick={async () => {
              // AREDL: without a lifetime nothing happens; else "Creating API key..." then "API key created and copied to clipboard. Expiration date: …"
              if (!Number(life)) return;
              let exp = 0;
              await act({ loading: "Creating API key...", error: "Failed to create API key: ", success: () => "API key created and copied to clipboard. Expiration date: " + new Date(exp).toLocaleString() }, async () => {
                const k = await A.call<{ key: string; exp: number }>("apiKey", { min: Number(life) });
                if (!k.ok) return k;
                exp = k.exp; await navigator.clipboard.writeText(k.key);
                return { ok: true };
              });
            }}>Create and copy API Key to clipboard</button>
            <button type="button" className={cn(WRAP_BTN, "bg-destructive text-destructive-foreground")} onClick={revoke}>Log out all sessions and revoke all API Keys</button>
          </div>
        </div>
      </Section>

      <Section title="Account Deletion" danger className="">
        <div>
          <p className={TEXT}>You can choose to delete your account here. The list staff will remove your account and your profile, and clear your Discord data. Some logs may still be retained for abuse prevention. Do note that your records and any levels you verified stay on the Timmylist, and your name will be converted back to a placeholder player instead.{delAt ? " You asked for your account to be deleted on " + new Date(delAt).toLocaleDateString() + "." : ""}</p>
          <button type="button" className={cn(WRAP_BTN, "bg-destructive text-destructive-foreground self-end")} onClick={() => setAsk(true)}>Delete Account</button>
        </div>
      </Section>

      {pick === "country" && <Picker kind="country" value={cc} items={COUNTRIES.map(([c, n]) => ({ key: c, label: n, img: "/assets/flags/" + c + ".svg" }))} onClose={() => setPick("")} onSave={(v) => { if (v) { form.setFieldValue("country", v); form.setFieldMeta("country", (m) => ({ ...m, isTouched: true })); } }} />}
      {pick === "background" && <Picker kind="level" value={bglv} items={levels.filter((l) => beaten.includes(String(l.id))).map((l) => ({ key: String(l.id), label: l.name, prefix: levelPrefix(l) }))} onClose={() => setPick("")} onSave={(v) => { form.setFieldValue("background_level", v); form.setFieldMeta("background_level", (m) => ({ ...m, isTouched: true })); }} />}
      {pick === "merge" && <Picker kind="user" sub="Merge requests can only be used for accounts that haven't previously been linked to another discord account. If you cannot find your account here, ask the list staff." value={merge} items={players.filter((p) => p.toLowerCase() !== name.toLowerCase()).map((p) => ({ key: p, label: p }))} onClose={() => setPick("")} onSave={setMerge} />}
      {ask && <Confirm title="Confirm Account Deletion" button="Delete" text="Are you sure you want to delete your account? This action cannot be undone." destructive onClose={() => setAsk(false)} onConfirm={async () => { const r = await A.call<{ t: number }>("delReq"); if (r.ok) { setDelAt(r.t || Date.now()); toast("Your request was sent. The staff will delete your account soon."); } else toast("Failed to delete user: " + (r.message || "Unknown error"), true); }} />}
      {pw && <PasswordDialog has={hasPw} mail={mail} onClose={() => setPw(false)} />}
    </>
  );
}

// the window behind "Password": a new password, and an email for an account that has none yet
function PasswordDialog({ has, mail, onClose }: { has: boolean; mail: string; onClose: () => void }) {
  const A = useAuth(), empty = z.literal("");
  const [first] = useState({ has, mail }); // what the account had when the window opened
  // changing it takes the current password; an account without an email can add one here, with or without a new password
  const rules = z.object({
    current: first.has ? z.string().min(1, "No password provided.") : z.string(),
    next: first.has && !first.mail ? z.union([empty, passwordRule]) : passwordRule,
    email: first.has ? z.union([empty, emailRule]) : emailRule,
  }).refine((v) => v.next || v.email, { path: ["next"], message: "No changes have been made." });
  const form = useForm({
    defaultValues: { current: "", next: "", email: first.has ? "" : first.mail },
    validators: { onChange: rules },
    onSubmit: async ({ value: v }) => {
      const email = v.email.trim(), run = async (m: Parameters<typeof act>[0], f: () => Promise<string>) => (await act(m, async () => { const e = await f(); return { ok: !e, message: e }; })).ok;
      if (first.has && email && !(await run({ loading: "Sending email...", error: "Failed to add email: ", success: "Open the link we sent to " + email + " to finish" }, () => A.setEmail(v.current, email)))) return;
      if (v.next && !(await run({ loading: "Updating password...", error: "Failed to update password: ", success: "Password updated" }, () => A.setPassword(v.current, v.next, email)))) return;
      onClose();
    },
  });
  const wide = { className: "max-w-none", wrapper: "w-full" };
  return (
    <Dialog className={FORM_WINDOW} title={first.has ? "Edit password" : "Set password"} sub={first.has && !first.mail ? "Change your password, or add an email to be able to reset it if you ever forget it." : first.has ? "Choose a new password for your account." : "Set a password to log in with your username or email as well."} onClose={onClose}>
      <FormWindow id="edit-password" form={form} label={first.has ? "Save Changes" : "Set password"}>
        {first.has && <form.Field name="current">{(f) => <TextField f={f} type="password" label="Current password:" required placeholder="Your current password" autoComplete="current-password" {...wide} />}</form.Field>}
        <form.Field name="next">{(f) => <TextField f={f} type="password" label="New password:" required={!first.has || !!first.mail} placeholder="At least 8 characters" autoComplete="new-password" {...wide} />}</form.Field>
        {(!first.has || !first.mail) && <form.Field name="email">{(f) => <TextField f={f} type="email" label="Email:" required={!first.has} placeholder="Your email address" autoComplete="email" {...wide} />}</form.Field>}
      </FormWindow>
    </Dialog>
  );
}

// Display settings, kept in this browser like AREDL's
function DisplaySection() {
  const flag = (k: string) => { try { return localStorage.getItem(k) !== "0"; } catch { return true; } };
  const [thumbs, setThumbs] = useState(() => flag("tml-thumbs"));
  const [details, setDetails] = useState(() => flag("tml-recdetails"));
  const [compact, setCompact] = useState(() => flag("tml-compact"));
  const put = (k: string, v: boolean, cls?: string) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch { /* not saved */ } if (cls) document.documentElement.classList.toggle(cls, !v); };
  const row = (id: string, on: boolean, set: (v: boolean) => void, label: string, text: string) => (
    <>
      <Sw id={id} checked={on} onChange={set} wrap="flex items-center gap-2" label={label + " are " + (on ? "enabled" : "disabled")} />
      <p className={TEXT}>{text}</p>
    </>
  );
  return (
    <Section title="Display Settings" className="">
      {row("thumbnailsEnabled", thumbs, (v) => { setThumbs(v); put("tml-thumbs", v, "no-thumbs"); }, "Level thumbnails", "You can disable the level thumbnails shown on the profile pages if they are causing lag or performance issues on your device.")}
      {row("recordDetailsEnabled", details, (v) => { setDetails(v); put("tml-recdetails", v, "no-recdetails"); }, "Record details", "Displays additional records information on profile pages. This includes, for each record, the awarded points and either the date the record was achieved for classic mode or the completion time for platformer mode.")}
      <Sw id="pointsCompactEnabled" checked={compact} onChange={(v) => { setCompact(v); put("tml-compact", v); }} wrap="flex items-center gap-2" label={"Compact points display is " + (compact ? "enabled" : "disabled")} />
      <p className={TEXT}>Uses a more compact display for points on profile pages. Used to properly display points on smaller screens for high-ranked profiles.</p>
    </Section>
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
      <div role="none" className="shrink-0 h-0.5 w-12 sm:w-16 bg-secondary-foreground" />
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
        <button type="button" className={BTN_OUTLINE} onClick={() => commit(hexToHsv(DEFAULT_HEX))}>Reset to default</button>
      </div>
    </section>
  );
}

