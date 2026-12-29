// Signing in, the same accounts as the classic site: Firebase (Discord, Google, or username + password),
// a users/{uid} document with the username, and admins/{uid} for the list staff.
import { clearReads } from "./query";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { FirebaseApp } from "firebase/app";
import type { Auth, User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";

type Prof = { username: string; lower: string };
export type AuthState = {
  /** who was logged in last time, for the header while the login is still being checked */
  remembered: Prof | null;
  ready: boolean;
  user: User | null;
  profile: Prof | null;
  isAdmin: boolean;
  /** what your staff roles let you do; admins can do everything */
  perms: string[];
  /** opens the admin panel: an admin, or someone with a staff role */
  isStaff: boolean;
  needsName: boolean;
  error: string;
  db: Firestore | null;
  google: () => Promise<void>;
  /** AREDL's login(): straight to Discord, which comes back to /login */
  login: () => void;
  /** AREDL's completeLogin: finishes the sign-in on /login and says which pop-up to show */
  completeLogin: (token: string, name: string) => Promise<{ ok: boolean; showToast: string }>;
  /** each of these answers "" when it worked, or what went wrong */
  signBackIn: (l: LastLogin) => Promise<void>;
  password: (name: string, pass: string) => Promise<string>;
  signUp: (name: string, email: string, pass: string) => Promise<string>;
  resetPassword: (email: string) => Promise<string>;
  linkGoogle: () => Promise<string>;
  setPassword: (current: string, next: string, email: string) => Promise<string>;
  setEmail: (current: string, email: string) => Promise<string>;
  claim: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
  token: () => Promise<string>;
  call: <T = Record<string, unknown>>(a: string, body?: Record<string, unknown>) => Promise<T & { ok?: boolean; message?: string }>;
};

const BUFFER_BEFORE_REFRESH = 20_000;
const Ctx = createContext<AuthState | null>(null);
// The account you were last logged in with. The login itself is kept by Firebase; this only means the header can show you
// straight away, and a profile that fails to load never makes you look logged out.
type Me = { uid: string; prof: Prof; admin: boolean; perms?: string[] };
const ME = "tml-me";
const readMe = (): Me | null => { try { const m = JSON.parse(localStorage.getItem(ME) || "null"); return m && m.uid && m.prof?.username ? m : null; } catch { return null; } };
const keepMe = (m: Me | null) => { try { if (m) localStorage.setItem(ME, JSON.stringify(m)); else localStorage.removeItem(ME); } catch { /* ignore */ } };
const toast2 = (t: string) => { import("../components/Toaster").then(({ toast }) => toast(t)); };
const hello = () => toast2("Logged in successfully");
// The account this browser last logged in with, for "Sign back in with" on the login screen. Only what is needed to show it
// and to ask Discord/Google for the same account: never a password or a token.
export type LastLogin = { uid: string; name: string; how: "discord" | "google" | "password"; email?: string };
const LAST = "tml-last", EXPECT = "tml-expect";
export const readLast = (): LastLogin | null => { try { const l = JSON.parse(localStorage.getItem(LAST) || "null"); return l && l.uid && l.name && /^(discord|google|password)$/.test(l.how) ? l : null; } catch { return null; } };
const keepLast = (l: LastLogin) => { try { localStorage.setItem(LAST, JSON.stringify(l)); } catch { /* ignore */ } };
const expect = (uid: string) => { try { if (uid) sessionStorage.setItem(EXPECT, uid); else sessionStorage.removeItem(EXPECT); } catch { /* ignore */ } };
const expected = () => { try { return sessionStorage.getItem(EXPECT) || ""; } catch { return ""; } };
export const useAuth = () => useContext(Ctx)!;
export const validName = (u: string) => /^[A-Za-z0-9_-]{3,20}$/.test(u);
const WRONG = "Wrong username or password";
/** emails the old site made up for accounts without one */
export const madeUpMail = (e?: string | null) => !!e && /@users\.timmylist\.app$/.test(e);
// Like on AREDL you stay logged in until you log out. Only called when logging in. The place must be the one Firebase itself picks
// (and the staff panel uses): with any other, every page load moves the saved login, and a page opened meanwhile looks logged out.
const keepFor = (A: typeof import("firebase/auth"), auth: Auth) => A.setPersistence(auth, A.indexedDBLocalPersistence).catch(() => {});
const mail = (n: string) => n.toLowerCase() + "@users.timmylist.app";
const errText = (e: unknown) => {
  const c = String((e as { code?: string })?.code || "");
  if (/wrong-password|invalid-credential|user-not-found|invalid-login/.test(c)) return WRONG;
  if (/tml.taken/.test(c)) return "That username is taken";
  if (/email-already-in-use/.test(c)) return "This email already has an account";
  if (/popup-closed|cancelled-popup/.test(c)) return "The login was cancelled";
  if (/too-many-requests/.test(c)) return "Too many tries. Wait a few minutes and try again";
  if (/unauthorized-domain/.test(c)) return "Logging in isn't set up for this address yet";
  if (/weak-password/.test(c)) return "The password is too weak";
  if (/invalid-email/.test(c)) return "This isn't a valid email";
  if (/requires-recent-login/.test(c)) return "Log out and back in first, then try again";
  if (/popup-blocked/.test(c)) return "Your browser blocked the Google window";
  return "Something went wrong. Try again";
};

function loadConfig(): Promise<Record<string, string> | null> {
  const w = window as unknown as { TML_FIREBASE?: Record<string, string> };
  if (w.TML_FIREBASE) return Promise.resolve(w.TML_FIREBASE);
  return new Promise((res) => {
    const s = document.createElement("script");
    s.src = "/firebase-config.js";
    s.onload = () => res(w.TML_FIREBASE || null);
    s.onerror = () => res(null);
    document.head.appendChild(s);
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [fb, setFb] = useState<{ app: FirebaseApp; auth: Auth; db: Firestore } | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Prof | null>(null);
  const [isAdmin, setAdmin] = useState(false);
  const [perms, setPerms] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const [remembered, setRemembered] = useState<Prof | null>(null);
  const [noName, setNoName] = useState(false); // the profile was read and there is none yet
  const [expires, setExpires] = useState(0);
  const nav = useNavigate();
  const inflight = useRef<{ uid: string; p: Promise<void> } | null>(null);
  const newName = useRef<string | null>(null);
  const how = useRef<LastLogin["how"] | null>(null); // the way of the login going on now
  const creating = useRef(false); // a sign up is still saving its username
  const claimed = useRef<{ uid: string; prof: Prof } | null>(null);
  const [version, bump] = useState(0); // goes up when a login method was added

  // your profile and staff rights; one read at a time, shared by whoever asks (AREDL's `inflight`)
  const loadUser = (u: User, db: Firestore): Promise<void> => {
    if (inflight.current?.uid === u.uid) return inflight.current.p;
    const p = (async () => {
      let prof: Prof | null = null, adm = false, may: string[] = [], read = false;
      try {
        const F = await import("firebase/firestore");
        const d = await F.getDoc(F.doc(db, "users/" + u.uid));
        prof = d.exists() ? (d.data() as Prof) : null;
        // a first Discord sign-in takes the Discord name straight away, like AREDL
        if (!prof && newName.current != null) prof = await autoName(u.uid, db, F, newName.current).catch(() => null);
        read = true;
        const a = await F.getDoc(F.doc(db, "admins/" + u.uid)).catch(() => null);
        adm = !!a?.exists();
        if (!adm && prof) {
          const t = await u.getIdToken();
          const j = await fetch("/api/social", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + t }, body: JSON.stringify({ a: "adminCheck" }) }).then((r) => r.json()).catch(() => ({}));
          adm = !!j?.admin; may = Array.isArray(j?.perms) ? j.perms : [];
        }
      } finally {
        inflight.current = null;
        const exp = await u.getIdTokenResult().then((r) => new Date(r.expirationTime).getTime()).catch(() => 0);
        const old = readMe();
        if (!read && old?.uid === u.uid) { prof = old.prof; adm = old.admin; may = old.perms || []; }
        if (!prof && claimed.current?.uid === u.uid) prof = claimed.current.prof;
        if (read && prof) {
          const g = u.providerData.find((x) => x.providerId === "google.com"), last = readLast();
          const way = how.current || (last?.uid === u.uid ? last.how : u.uid.startsWith("discord_") ? "discord" : g ? "google" : "password");
          keepLast({ uid: u.uid, name: prof.username, how: way, ...(way === "google" && g?.email ? { email: g.email } : {}) });
          // Discord and Google decide which account comes back, so say it when it's another one
          const want = expected(), site = way === "google" ? "Google" : "Discord";
          if (want && want !== u.uid) { const n = prof.username; import("../components/Toaster").then(({ toast }) => toast("You are logged in as " + n + ", as that is the account you used on " + site + ". Switch accounts on " + site + " to login with another one.", "info")); }
          expect(""); how.current = null;
        }
        if (read) keepMe(prof ? { uid: u.uid, prof, admin: adm, perms: may } : null);
        setUser(u); setProfile(prof); setNoName(read && !prof && !creating.current); setAdmin(adm); setPerms(may); setExpires(exp);
      }
    })();
    inflight.current = { uid: u.uid, p };
    return p;
  };

  // AREDL renews the login 20 seconds before it runs out; if it can't be renewed you are logged out with
  // "Your session has expired, please log in again". Being offline is not a reason to log anyone out.
  useEffect(() => {
    if (!expires || !user) return;
    const id = window.setTimeout(async () => {
      try { setExpires(new Date((await user.getIdTokenResult(true)).expirationTime).getTime()); }
      catch (e) {
        if (!/user-token-expired|user-disabled|user-not-found|invalid-user-token|invalid-refresh-token/.test(String((e as { code?: string })?.code))) { setExpires(Date.now() + BUFFER_BEFORE_REFRESH + 60_000); return; }
        if (fb) { const A = await import("firebase/auth"); await A.signOut(fb.auth).catch(() => {}); }
        nav({ to: "/", search: { showToast: "logoutSessionExpired" } } as never);
      }
    }, Math.max(0, expires - Date.now() - BUFFER_BEFORE_REFRESH));
    return () => clearTimeout(id);
  }, [expires, user, fb]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let off = () => {}, gone = false, again = 0;
    setRemembered(readMe()?.prof || null);
    (async () => {
      const cfg = await loadConfig();
      if (!cfg?.apiKey) { setReady(true); return; }
      const [{ initializeApp }, A, F] = await Promise.all([import("firebase/app"), import("firebase/auth"), import("firebase/firestore")]);
      const app = initializeApp(cfg);
      const auth = A.getAuth(app), db = F.getFirestore(app);
      setFb({ app, auth, db });
      off = A.onAuthStateChanged(auth, async (u) => {
        clearTimeout(again);
        if (!u) { keepMe(null); setRemembered(null); setNoName(false); setUser(null); setProfile(null); setAdmin(false); setPerms([]); setExpires(0); setReady(true); return; }
        // couldn't read the profile (offline, or the site is just updating): stay logged in and try again
        const load = () => loadUser(u, db).catch(() => { if (!gone && auth.currentUser?.uid === u.uid) again = window.setTimeout(load, 10_000); });
        await load();
        setReady(true);
      });
    })().catch(() => setReady(true));
    return () => { gone = true; clearTimeout(again); off(); };
  }, []);

  const value = useMemo<AuthState>(() => {
    const claimName = async (uid: string, name: string) => {
      const F = await import("firebase/firestore");
      const lower = name.toLowerCase();
      const taken = await F.getDoc(F.doc(fb!.db, "usernames/" + lower));
      if (taken.exists()) throw { code: "tml/taken" };
      const b = F.writeBatch(fb!.db);
      b.set(F.doc(fb!.db, "usernames/" + lower), { uid, lower });
      b.set(F.doc(fb!.db, "users/" + uid), { username: name, lower, ts: Date.now() });
      await b.commit();
      claimed.current = { uid, prof: { username: name, lower } };
      keepLast({ uid, name, how: how.current || (uid.startsWith("discord_") ? "discord" : "google"), ...(how.current !== "password" && user?.uid === uid && user.email ? { email: user.email } : {}) });
      expect(""); how.current = null;
      keepMe({ uid, prof: { username: name, lower }, admin: false });
      setProfile({ username: name, lower }); setNoName(false);
    };
    const google = async (hint?: string) => {
      if (!fb) return; setError("");
      const A = await import("firebase/auth");
      await keepFor(A, fb.auth);
      const pr = new A.GoogleAuthProvider(); if (hint) pr.setCustomParameters({ login_hint: hint });
      how.current = "google";
      const c = await A.signInWithPopup(fb.auth, pr).catch((e) => { how.current = null; setError(errText(e)); throw e; });
      // a first login still has to pick a username; that window says when the account is made
      const F = await import("firebase/firestore");
      if (await F.getDoc(F.doc(fb.db, "users/" + c.user.uid)).then((d) => d.exists(), () => true)) hello();
    };
    const token = async () => (user ? user.getIdToken() : "");
    return {
      ready, user, profile, isAdmin, perms, isStaff: isAdmin || perms.length > 0, error, db: fb?.db ?? null,
      remembered,
      needsName: !!user && ready && noName && !profile,
      google: () => { expect(""); return google(); },
      signBackIn: async (l) => {
        expect(l.uid);
        if (l.how === "google") await google(l.email).catch((e) => { expect(""); throw e; });
        else location.href = "/api/discord-auth";
      },
      login: () => { expect(""); location.href = "/api/discord-auth"; },
      completeLogin: async (tok, name) => {
        if (!fb) return { ok: false, showToast: "loginFailedUnknown" };
        const A = await import("firebase/auth");
        newName.current = name; how.current = "discord";
        try {
          await keepFor(A, fb.auth);
          const c = await A.signInWithCustomToken(fb.auth, tok).catch((e) => { console.error("Failed to complete login:", e?.code); return null; });
          if (!c) return { ok: false, showToast: "loginFailedToken" };
          try { await loadUser(c.user, fb.db); }
          catch { await A.signOut(fb.auth).catch(() => {}); return { ok: false, showToast: "loginFailedUser" }; }
          return { ok: true, showToast: "loginSuccess" };
        } finally { newName.current = null; }
      },
      password: async (name, pass) => {
        if (!fb) return "Something went wrong. Try again";
        const A = await import("firebase/auth");
        await keepFor(A, fb.auth);
        expect(""); how.current = "password";
        const mailLogin = (m: string) => A.signInWithEmailAndPassword(fb.auth, m, pass).then(() => "", (e) => errText(e));
        if (name.includes("@")) return mailLogin(name);
        if (!validName(name)) return WRONG;
        // accounts from the old site have a made-up email from the name they were created with; the others are looked up by the server
        const F = await import("firebase/firestore");
        const un = await F.getDoc(F.doc(fb.db, "usernames/" + name.toLowerCase())).catch(() => null);
        const first = await mailLogin(mail(un?.exists() ? String((un.data() as { login?: string }).login || name) : name));
        if (!first) return "";
        if (first !== WRONG) return first;
        const r = await fetch("/api/social", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ a: "pwLogin", name, pass }) }).then((x) => x.json()).catch(() => ({ message: "Couldn't reach the site. Try again" }));
        if (!r.ok) return r.message || WRONG;
        return A.signInWithCustomToken(fb.auth, r.token).then(() => "", errText);
      },
      signUp: async (name, email, pass) => {
        if (!fb) return "Something went wrong. Try again";
        const A = await import("firebase/auth"), F = await import("firebase/firestore");
        await keepFor(A, fb.auth);
        if ((await F.getDoc(F.doc(fb.db, "usernames/" + name.toLowerCase())).catch(() => null))?.exists() !== false) return "That username is taken";
        creating.current = true; how.current = "password";
        try {
          const cr = await A.createUserWithEmailAndPassword(fb.auth, email, pass);
          try { await claimName(cr.user.uid, name); } catch (e) { await cr.user.delete().catch(() => {}); throw e; }
          return "";
        } catch (e) { return errText(e); } finally { creating.current = false; }
      },
      resetPassword: async (email) => {
        if (!fb) return "Something went wrong. Try again";
        const A = await import("firebase/auth");
        return A.sendPasswordResetEmail(fb.auth, email).then(() => "", (e) => (/user-not-found/.test(String(e?.code)) ? "" : errText(e)));
      },
      linkGoogle: async () => {
        if (!user) return "You must be logged in";
        const A = await import("firebase/auth");
        return A.linkWithPopup(user, new A.GoogleAuthProvider()).then(() => { bump((n) => n + 1); return ""; }, (e) => (/credential-already-in-use|email-already-in-use/.test(String(e?.code)) ? "This Google account already belongs to another player" : errText(e)));
      },
      setPassword: async (cur, next, email) => {
        if (!user) return "You must be logged in";
        const A = await import("firebase/auth"), has = user.providerData.some((p) => p.providerId === "password");
        try {
          if (has) { await A.reauthenticateWithCredential(user, A.EmailAuthProvider.credential(user.email!, cur)); await A.updatePassword(user, next); }
          else await A.linkWithCredential(user, A.EmailAuthProvider.credential(email, next));
          bump((n) => n + 1); return "";
        } catch (e) { return /wrong-password|invalid-credential/.test(String((e as { code?: string })?.code)) ? "The current password is wrong" : errText(e); }
      },
      setEmail: async (cur, email) => {
        if (!user?.email) return "You must be logged in";
        const A = await import("firebase/auth");
        try { await A.reauthenticateWithCredential(user, A.EmailAuthProvider.credential(user.email, cur)); await A.verifyBeforeUpdateEmail(user, email); return ""; }
        catch (e) { return /wrong-password|invalid-credential/.test(String((e as { code?: string })?.code)) ? "The current password is wrong" : errText(e); }
      },
      claim: async (name) => {
        setError("");
        if (!validName(name)) { setError("Usernames are 3-20 characters: letters, numbers, _ or -"); throw new Error("name"); }
        await claimName(user!.uid, name).catch((e) => { setError(errText(e)); throw e; });
      },
      signOut: async () => { if (fb) { const A = await import("firebase/auth"); await A.signOut(fb.auth); } },
      token,
      call: async (a, body = {}) => {
        const t = await token();
        const h: Record<string, string> = { "content-type": "application/json" };
        if (t) h.Authorization = "Bearer " + t;
        const r = await fetch("/api/social", { method: "POST", headers: h, body: JSON.stringify(Object.assign({ a }, body)) });
        const j = await r.json().catch(() => ({ ok: false, message: "Something went wrong." }));
        if (!r.ok && j) { j.ok = false; j.status = r.status; } // refusals come as { error, message }: never mistake one for a success
        // only something that was saved makes the cached pages out of date; plain reads must not touch them
        const o = body as Record<string, unknown>;
        const reads = /^(profGet|myRecords|mine|unranked|mergeMine|mySet|lvlInfo|notifs?|queueCount|subOpen|adGet[A-Z]\w*)$/.test(a) || (a === "bell" && !o.clear) || (a === "clanLead" && o.op === "mine");
        if (j && j.ok && !reads) clearReads(Date.parse(r.headers.get("date") || "") || undefined);
        return j;
      },
    };
  }, [ready, user, profile, isAdmin, perms, error, fb, remembered, noName, version]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

async function autoName(uid: string, db: Firestore, F: typeof import("firebase/firestore"), dn: string): Promise<Prof | null> {
  let base = dn.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 18); if (base.length < 3) base = (base + "player").slice(0, 18);
  const tries = [base]; for (let i = 1; i < 10; i++) tries.push(base.slice(0, 20 - String(i).length) + i);
  for (const u of tries) {
    if (!validName(u)) continue;
    const lower = u.toLowerCase();
    if ((await F.getDoc(F.doc(db, "usernames/" + lower))).exists()) continue;
    const b = F.writeBatch(db);
    b.set(F.doc(db, "usernames/" + lower), { uid, lower });
    b.set(F.doc(db, "users/" + uid), { username: u, lower, ts: Date.now() });
    await b.commit();
    return { username: u, lower };
  }
  return null;
}
