// Signing in, the same accounts as the classic site: Firebase (Discord, Google, or username + password),
// a users/{uid} document with the username, and admins/{uid} for the list staff.
import { clearReads } from "./query";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { FirebaseApp } from "firebase/app";
import type { Auth, User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";

type Prof = { username: string; lower: string };
export type AuthState = {
  ready: boolean;
  user: User | null;
  profile: Prof | null;
  isAdmin: boolean;
  needsName: boolean;
  error: string;
  db: Firestore | null;
  google: () => Promise<void>;
  discord: () => void;
  password: (name: string, pass: string, create?: { confirm: string }) => Promise<void>;
  claim: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
  token: () => Promise<string>;
  call: <T = Record<string, unknown>>(a: string, body?: Record<string, unknown>) => Promise<T & { ok?: boolean; message?: string }>;
};

const Ctx = createContext<AuthState | null>(null);
export const useAuth = () => useContext(Ctx)!;
export const validName = (u: string) => /^[A-Za-z0-9_-]{3,20}$/.test(u);
const mail = (n: string) => n.toLowerCase() + "@users.timmylist.app";
const errText = (e: unknown) => {
  const c = String((e as { code?: string })?.code || "");
  if (/wrong-password|invalid-credential|user-not-found|invalid-login/.test(c)) return "Wrong username or password.";
  if (/email-already-in-use/.test(c)) return "That username is taken.";
  if (/popup-closed|cancelled-popup/.test(c)) return "Sign-in was cancelled.";
  if (/too-many-requests/.test(c)) return "Too many tries. Wait a minute and try again.";
  if (/unauthorized-domain/.test(c)) return "Sign-in isn't set up for this address yet.";
  return "Couldn't sign in. Try again.";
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
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let off = () => {};
    (async () => {
      const cfg = await loadConfig();
      if (!cfg?.apiKey) { setReady(true); return; }
      const [{ initializeApp }, A, F] = await Promise.all([import("firebase/app"), import("firebase/auth"), import("firebase/firestore")]);
      const app = initializeApp(cfg);
      const auth = A.getAuth(app), db = F.getFirestore(app);
      await A.setPersistence(auth, A.browserLocalPersistence).catch(() => {});
      setFb({ app, auth, db });
      // back from Discord: #dt=<token>&dn=<name>  (or #dc_err=<message>)
      const hm = /^#dt=([^&]+)&dn=([^&]*)/.exec(location.hash), em = /^#dc_err=(.*)$/.exec(location.hash);
      if (hm || em) history.replaceState(null, "", location.pathname + location.search);
      if (em) setError(decodeURIComponent(em[1]));
      if (hm) {
        try { sessionStorage.setItem("tml_dn", decodeURIComponent(hm[2])); } catch { /* ignore */ }
        await A.signInWithCustomToken(auth, hm[1]).catch(() => setError("Discord sign-in failed. Please try again."));
      }
      let first = true, had = false;
      off = A.onAuthStateChanged(auth, async (u) => {
        setUser(u);
        // AREDL: "Logged in successfully" after a login (not when the page just remembers you)
        if (u && !had && (!first || hm)) { const { toast } = await import("../components/Toaster"); toast("Logged in successfully"); }
        had = !!u; first = false;
        if (!u) { setProfile(null); setAdmin(false); setReady(true); return; }
        try {
          const d = await F.getDoc(F.doc(db, "users/" + u.uid));
          setProfile(d.exists() ? (d.data() as Prof) : null);
          const a = await F.getDoc(F.doc(db, "admins/" + u.uid)).catch(() => null);
          let adm = !!a?.exists();
          if (!adm && d.exists()) {
            const t = await u.getIdToken();
            const j = await fetch("/api/social", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + t }, body: JSON.stringify({ a: "adminCheck" }) }).then((r) => r.json()).catch(() => ({}));
            adm = !!j?.admin;
          }
          setAdmin(adm);
          // a first Discord sign-in takes the Discord name straight away, like AREDL
          if (!d.exists() && hm) await autoName(u.uid, db, F).then((p) => p && setProfile(p)).catch(() => {});
        } catch { /* offline: stay signed in without the profile */ }
        setReady(true);
      });
    })();
    return () => off();
  }, []);

  const value = useMemo<AuthState>(() => {
    const claimName = async (uid: string, name: string) => {
      const F = await import("firebase/firestore");
      const lower = name.toLowerCase();
      const taken = await F.getDoc(F.doc(fb!.db, "usernames/" + lower));
      if (taken.exists()) throw { code: "auth/email-already-in-use" };
      const b = F.writeBatch(fb!.db);
      b.set(F.doc(fb!.db, "usernames/" + lower), { uid, lower });
      b.set(F.doc(fb!.db, "users/" + uid), { username: name, lower, ts: Date.now() });
      await b.commit();
      setProfile({ username: name, lower });
    };
    const token = async () => (user ? user.getIdToken() : "");
    return {
      ready, user, profile, isAdmin, error, db: fb?.db ?? null,
      needsName: !!user && ready && !profile,
      google: async () => {
        if (!fb) return; setError("");
        const A = await import("firebase/auth");
        await A.signInWithPopup(fb.auth, new A.GoogleAuthProvider()).catch((e) => { setError(errText(e)); throw e; });
      },
      discord: () => { location.href = "/api/discord-auth"; },
      password: async (name, pass, create) => {
        if (!fb) return; setError("");
        if (!validName(name)) { setError("Usernames are 3-20 characters: letters, numbers, _ or -"); throw new Error("name"); }
        const A = await import("firebase/auth");
        if (create) {
          if (pass.length < 8) { setError("Pick a longer password (at least 8 characters)."); throw new Error("pass"); }
          if (pass !== create.confirm) { setError("The two passwords don't match."); throw new Error("pass"); }
          const F = await import("firebase/firestore");
          if ((await F.getDoc(F.doc(fb.db, "usernames/" + name.toLowerCase()))).exists()) { setError("That username is taken."); throw new Error("taken"); }
          const cr = await A.createUserWithEmailAndPassword(fb.auth, mail(name), pass).catch((e) => { setError(errText(e)); throw e; });
          await claimName(cr.user.uid, name).catch(async (e) => { await cr.user.delete().catch(() => {}); setError(errText(e)); throw e; });
        } else {
          await A.signInWithEmailAndPassword(fb.auth, mail(name), pass).catch((e) => { setError(errText(e)); throw e; });
        }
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
        // only something that was saved makes the cached pages out of date; plain reads must not touch them
        const o = body as Record<string, unknown>;
        const reads = /^(profGet|myRecords|mine|unranked|mergeMine|mySet|lvlInfo|notifs?|queueCount|subOpen)$/.test(a) || (a === "bell" && !o.clear) || (a === "clanLead" && o.op === "mine");
        if (j && j.ok && !reads) clearReads();
        return j;
      },
    };
  }, [ready, user, profile, isAdmin, error, fb]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

async function autoName(uid: string, db: Firestore, F: typeof import("firebase/firestore")): Promise<Prof | null> {
  let dn = ""; try { dn = sessionStorage.getItem("tml_dn") || ""; } catch { /* ignore */ }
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
