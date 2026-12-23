import { useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { RefreshCcw, Upload } from "lucide-react";
import clsx from "clsx";
import { get, type BadgeSet, type Badge } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Switch } from "../components/games";
import { BadgeCard } from "../components/Avatar";
import { DiscordIcon } from "../components/icons";
import { AVATAR_DEFAULT } from "../lib/avatar";
import { LoginDialog } from "../components/LoginDialog";
import { applyTheme, readTheme, saveTheme, DEFAULT_HEX } from "../lib/theme";
import { COUNTRIES } from "../lib/countries";

// AREDL's Settings page: Profile, List Settings, Display Settings, Website Theme and Connected Accounts.
// Saves to the same places as the classic site: profiles/<name> in the database and the site's /api/social server.
export const Route = createFileRoute("/settings")({ head: () => ({ meta: [{ title: "Settings" }] }), component: Settings });

const SECTION = "w-full max-w-full flex flex-col gap-3 sm:gap-4 p-4 sm:p-6 box-border rounded-lg border border-border bg-background-light shadow-sm overflow-x-hidden break-words";
const FIELD = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semi-light transition-colors placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY = "cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2 disabled:opacity-50 disabled:pointer-events-none";
const OUTLINE = "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-all hover:scale-105 hover:shadow-lg border border-input bg-transparent hover:bg-accent hover:text-primary-foreground h-10 px-4 py-2";

function Section({ title, children, id, className }: { title: string; children: ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} className={clsx(SECTION, className)}>
      <h2 className="text-xl sm:text-2xl font-semibold text-secondary-foreground">{title}</h2>
      <div className="shrink-0 h-0.5 w-12 sm:w-16 bg-secondary-foreground" role="none" />
      {children}
    </section>
  );
}

function readImage(file: File, square: boolean): Promise<string> {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement("canvas"), x = c.getContext("2d")!;
        if (square) { const s = Math.min(im.width, im.height); c.width = c.height = 192; x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 192, 192); res(c.toDataURL("image/jpeg", 0.85)); }
        else { const w = Math.min(900, im.width), h = Math.round((im.height * w) / im.width); c.width = w; c.height = h; x.drawImage(im, 0, 0, w, h); res(c.toDataURL("image/jpeg", 0.6)); }
      };
      im.onerror = () => rej(new Error("image"));
      im.src = String(fr.result);
    };
    fr.onerror = () => rej(new Error("read"));
    fr.readAsDataURL(file);
  });
}

function Settings() {
  const A = useAuth();
  const [login, setLogin] = useState(false);
  if (!A.ready) return <div className="p-8 text-center text-secondary-light">Loading…</div>;
  if (!A.user || !A.profile) {
    return (
      <div className="w-full bg-background-dark rounded-xl p-8 text-center">
        <h1 className="text-secondary-foreground text-3xl lg:text-5xl font-bold mb-4">Settings</h1>
        <p className="text-secondary-light mb-6">Log in to change your profile and settings.</p>
        <button type="button" className={PRIMARY} onClick={() => setLogin(true)}>LOGIN</button>
        <DisplayAndTheme />
        {login && <LoginDialog onClose={() => setLogin(false)} />}
      </div>
    );
  }
  return <SignedIn />;
}

function SignedIn() {
  const A = useAuth();
  const name = A.profile!.username, lower = A.profile!.lower;
  const [bio, setBio] = useState(""); const [bio0, setBio0] = useState<string | null>(null);
  const [prof, setProf] = useState<{ avatar: string; banner: string; cc: string; st: string }>({ avatar: "", banner: "", cc: "us", st: "" });
  const [unranked, setUnranked] = useState(false); const [full, setFull] = useState(true);
  const [badges, setBadges] = useState<BadgeSet | null>(null); const [picked, setPicked] = useState("");
  const [msg, setMsg] = useState<{ t: string; ok?: boolean } | null>(null); const [busy, setBusy] = useState(false);
  const [dc, setDc] = useState<{ name?: string; at?: number } | null>(null);
  const avIn = useRef<HTMLInputElement>(null), bgIn = useRef<HTMLInputElement>(null);

  useEffect(() => {
    A.call<{ bio: string; badge: string }>("profGet", { u: name }).then((r) => { setBio(r.bio || ""); setBio0(r.bio || ""); setPicked(r.badge || ""); }, () => setBio0(""));
    get<BadgeSet>("/users/" + encodeURIComponent(name) + "/badges").then(setBadges, () => {});
    (async () => {
      const F = await import("firebase/firestore");
      const d = await F.getDoc(F.doc(A.db!, "profiles/" + lower)).catch(() => null);
      if (d?.exists()) { const o = d.data() as Record<string, string>; setProf({ avatar: o.avatar || "", banner: o.banner || "", cc: o.cc || "us", st: o.st || "" }); }
      const x = await F.getDoc(F.doc(A.db!, "discord/" + A.user!.uid)).catch(() => null);
      if (x?.exists()) { const o = x.data() as Record<string, unknown>; setDc({ name: String(o.name || o.username || o.n || ""), at: Number(o.at || o.ts || 0) }); }
    })();
  }, [name]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      if (bio0 !== null && bio !== bio0) { const r = await A.call("profSet", { bio }); if (!r.ok) throw new Error(r.message || "Couldn't save your description."); setBio0(bio); }
      const F = await import("firebase/firestore");
      await F.setDoc(F.doc(A.db!, "profiles/" + lower), { uid: A.user!.uid, avatar: prof.avatar, banner: prof.banner, cc: prof.cc, st: prof.cc === "us" ? prof.st : "", ts: Date.now() });
      setMsg({ t: "Profile saved.", ok: true });
    } catch (err) { setMsg({ t: (err as Error).message || "Couldn't save. Try again." }); }
    setBusy(false);
  };
  const pick = async (b: Badge) => {
    const code = b.code; setPicked(code);
    const r = await A.call("profSet", { badge: code }); setMsg(r.ok ? { t: "Featured badge set to " + b.title + ".", ok: true } : { t: r.message || "Couldn't set your badge." });
  };
  const unlocked: Badge[] = badges ? [...badges.single.filter((b) => b.unlocked), ...badges.global.flatMap((g) => g.tiers.filter((t) => t.unlocked)), ...badges.tags.flatMap((g) => g.tiers.filter((t) => t.unlocked))] : [];
  const linkDiscord = async () => {
    const t = await A.token();
    const j = await fetch("/api/discord-link?step=start", { method: "POST", headers: { Authorization: "Bearer " + t } }).then((r) => r.json()).catch(() => ({}));
    if (j?.url) location.href = j.url; else setMsg({ t: j?.message || "Couldn't start the Discord link." });
  };
  const unlinkDiscord = async () => {
    const t = await A.token();
    const j = await fetch("/api/discord-link?step=unlink", { method: "POST", headers: { Authorization: "Bearer " + t } }).then((r) => r.json()).catch(() => ({}));
    if (j?.ok) setDc(null); else setMsg({ t: j?.message || "Couldn't unlink." });
  };

  return (
    <div className="w-full max-w-screen h-[calc(100vh-150px)] bg-background-dark rounded-xl flex flex-col box-border p-2 sm:p-4 md:p-6 lg:p-8 overflow-x-hidden">
      <div className="scroll-area h-full px-3">
        <div className="py-6">
          <h1 className="text-secondary-foreground text-2xl sm:text-3xl lg:text-5xl font-bold mb-6 sm:mb-8 text-center">Settings</h1>
          <main className="flex flex-col gap-6 sm:gap-10 w-full max-w-6xl mx-auto px-2 sm:px-4">
            <Section title="Profile">
              <form className="w-full flex flex-col gap-4 items-center py-6" onSubmit={save}>
                <div className="flex flex-col lg:flex-row w-full gap-4">
                  <div className="lg:w-2/3 flex flex-col gap-3">
                    <div className="flex flex-col w-full"><label htmlFor="global_name">Username:</label><input id="global_name" className={clsx(FIELD, "max-w-none")} value={name} disabled /><p className="text-secondary-light text-sm mt-1">Usernames can&apos;t be changed. Ask a list admin if you need a different one.</p></div>
                    <div className="flex flex-col w-full"><label htmlFor="description">Description:</label><textarea id="description" maxLength={160} rows={3} value={bio} onChange={(e) => setBio(e.target.value)} disabled={bio0 === null} className="flex w-full min-h-10 max-h-30 rounded-md bg-background-light hover:bg-background-semi-light px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Type a short description of your profile" /></div>
                  </div>
                  <div className="flex lg:w-1/3 flex-col gap-3 items-center">
                    <div className="relative inline-block shrink-0 overflow-visible size-32"><img className="rounded-full w-full h-full object-cover" src={prof.avatar || AVATAR_DEFAULT} alt="Your profile picture" /></div>
                    <input ref={avIn} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { const v = await readImage(f, true); setProf((p) => ({ ...p, avatar: v })); } catch { setMsg({ t: "Couldn't read that image." }); } } e.target.value = ""; }} />
                    <div className="flex gap-2 flex-wrap justify-center">
                      <button type="button" className={PRIMARY} onClick={() => avIn.current?.click()}><Upload className="w-4 h-4" />Change Picture</button>
                      {prof.avatar && <button type="button" className={OUTLINE} onClick={() => setProf((p) => ({ ...p, avatar: "" }))}><RefreshCcw className="w-4 h-4 mr-1" />Remove</button>}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col w-full">
                  <label htmlFor="country">Country:</label>
                  <p className="text-secondary-light leading-snug">Your flag shows before your name everywhere on the list.</p>
                  <select id="country" className={clsx(FIELD, "w-fit mt-1")} value={prof.cc} onChange={(e) => setProf((p) => ({ ...p, cc: e.target.value }))}>
                    {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                  </select>
                </div>
                <div className="flex flex-col w-full gap-2">
                  <div className="flex flex-col">
                    <label>Leaderboard status:</label>
                    <p className="text-secondary-light leading-snug">You can choose here whether you want to be on the leaderboard or not.</p>
                    <Switch label="Unranked" checked={unranked} onChange={async (v) => { setUnranked(v); const r = await A.call("setUnranked", { on: v, full }); if (!r.ok) setMsg({ t: r.message || "Couldn't change that." }); }} />
                  </div>
                  {unranked && (
                    <div className="flex flex-col">
                      <label>Unranked status:</label>
                      <p className="text-secondary-light leading-snug">When unranked, whether your completions should still count for your country and clan.</p>
                      <Switch label="Fully unranked" checked={full} onChange={async (v) => { setFull(v); await A.call("setUnranked", { on: true, full: v }); }} />
                    </div>
                  )}
                </div>
                <div className="flex flex-col w-full">
                  <label>Profile background:</label>
                  <p className="text-secondary-light text-sm leading-snug">You can select here the background image that should be displayed on your profile. If you don&apos;t select any, your hardest beaten level will be used as the default one.</p>
                  <input ref={bgIn} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { const v = await readImage(f, false); setProf((p) => ({ ...p, banner: v })); } catch { setMsg({ t: "Couldn't read that image." }); } } e.target.value = ""; }} />
                  <div className="w-full flex justify-center gap-3 flex-wrap items-center">
                    <button type="button" onClick={() => bgIn.current?.click()} className="group max-w-xs w-full border border-border rounded-xl overflow-hidden transition-all duration-200 hover:scale-[1.015] hover:shadow-md hover:border-primary cursor-pointer">
                      <div className="relative">{prof.banner ? <img className="w-full object-cover aspect-video" src={prof.banner} alt="" /> : <div className="w-full aspect-video bg-background-darker" />}<div className="absolute bottom-0 w-full bg-black/50 text-white text-center text-sm py-1 px-2">{prof.banner ? "Custom" : "None"}</div></div>
                    </button>
                    {prof.banner && <button type="button" className={OUTLINE} onClick={() => setProf((p) => ({ ...p, banner: "" }))}>Remove background</button>}
                  </div>
                </div>
                {msg && <p className={clsx(msg.ok ? "text-confirm-light" : "text-destructive-light")} role="status">{msg.t}</p>}
                <button type="submit" disabled={busy} className={clsx(PRIMARY, "w-full")}><p>{busy ? "Saving..." : "Save Changes"}</p></button>
              </form>
            </Section>
            <Section title="Featured Badge">
              <p className="text-secondary-light">Pick the badge that sits on your profile picture. <Link to="/profile/user/$name" params={{ name }} className="text-primary hover:underline">See all your badges</Link>.</p>
              {badges ? (unlocked.length ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-1">{unlocked.map((b) => <BadgeCard key={b.code} badge={b} selected={picked === b.code} onClick={() => pick(b)} />)}</div> : <p className="text-secondary-light">You haven&apos;t unlocked any badges yet.</p>) : <p className="text-secondary-light">Loading…</p>}
            </Section>
            <DisplayAndTheme />
            <Section title="Connected Accounts" id="accounts">
              <div className="flex flex-col lg:flex-row gap-4">
                <div className="flex gap-4 items-center"><DiscordIcon size={56} className="text-[#5865F2]" /><div className="flex flex-col justify-center ml-4"><h3 className="text-lg font-semibold">Discord</h3><p>{dc?.name || "Not linked"}</p>{dc?.at ? <p className="text-secondary-light">Added on {new Date(dc.at).toLocaleDateString("en-US")}</p> : null}</div></div>
                <div className="flex-1 flex flex-col gap-3">
                  <p className="text-secondary-light text-justify">Link your Discord account so your Discord name shows on your player page with a check. If you ever want to change the linked account, unlink it here and link the new one.</p>
                  <div className="flex gap-2">{dc ? <button type="button" className={OUTLINE} onClick={unlinkDiscord}>Unlink Discord</button> : <button type="button" className={PRIMARY} onClick={linkDiscord}>Link Discord</button>}</div>
                </div>
              </div>
            </Section>
          </main>
        </div>
      </div>
    </div>
  );
}

// Display settings and the website theme colour are kept in this browser, like AREDL's.
function DisplayAndTheme() {
  const [thumbs, setThumbs] = useState(() => { try { return localStorage.getItem("tml-thumbs") !== "0"; } catch { return true; } });
  const [hex, setHex] = useState(readTheme());
  useEffect(() => { try { localStorage.setItem("tml-thumbs", thumbs ? "1" : "0"); } catch { /* ignore */ } document.documentElement.classList.toggle("no-thumbs", !thumbs); }, [thumbs]);
  const set = (v: string) => { setHex(v); if (/^#[0-9a-f]{6}$/i.test(v)) { applyTheme(v); saveTheme(v); } };
  return (
    <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 w-full items-stretch min-w-0 text-left mt-6 lg:mt-0">
      <section className={clsx(SECTION, "lg:w-[70%]")}>
        <h2 className="text-xl sm:text-2xl font-semibold text-secondary-foreground">Display Settings</h2>
        <div className="shrink-0 h-0.5 w-12 sm:w-16 bg-secondary-foreground" role="none" />
        <Switch label={"Level thumbnails are " + (thumbs ? "enabled" : "disabled")} checked={thumbs} onChange={setThumbs} />
        <p className="text-secondary-light mb-2 leading-relaxed">You can disable the level thumbnails shown on the profile pages if they are causing lag or if you prefer a cleaner look.</p>
      </section>
      <section className={clsx(SECTION, "lg:w-[30%]")}>
        <h2 className="text-xl sm:text-2xl font-semibold text-secondary-foreground">Website Theme</h2>
        <div className="shrink-0 h-0.5 w-12 sm:w-16 bg-secondary-foreground" role="none" />
        <div className="flex flex-col w-fit gap-3">
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : DEFAULT_HEX} onChange={(e) => set(e.target.value)} className="w-56 h-40 cursor-pointer rounded-md bg-transparent" aria-label="Theme colour" />
          <label className="flex items-center gap-2 text-sm">HEX<input value={hex} onChange={(e) => set(e.target.value)} className="rounded-md bg-background-light px-2 py-1 w-28 uppercase" maxLength={7} /></label>
          <button type="button" className={OUTLINE} onClick={() => set(DEFAULT_HEX)}>Reset to default</button>
        </div>
      </section>
    </div>
  );
}
