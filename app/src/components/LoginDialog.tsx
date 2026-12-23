// Sign in: Discord first (like AREDL), then Google, then a Timmylist username and password.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import clsx from "clsx";
import { Dialog as RDialog } from "radix-ui";
import { useAuth } from "../lib/auth";
import { DiscordIcon } from "./icons";
import { btn } from "../lib/ui";

const INPUT = "rounded-md border border-input bg-background-darker p-3 text-base ring-offset-background hover:bg-background-semi-light transition-colors placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring w-full";

export function LoginDialog({ onClose, initial = "in" }: { onClose: () => void; initial?: "in" | "up" }) {
  const A = useAuth();
  const [mode, setMode] = useState<"in" | "up">(initial);
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [p2, setP2] = useState("");
  const [busy, setBusy] = useState(false);
  // Radix Dialog: focus trap, Escape / outside click, and AREDL's open and close animation
  const [open, setOpen] = useState(true);
  const close = () => { setOpen(false); setTimeout(onClose, 190); };
  useEffect(() => { if (A.user && A.profile) onClose(); }, [A.user, A.profile, onClose]);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch { /* error shown */ } setBusy(false); };
  return (
    <RDialog.Root open={open} onOpenChange={(v) => { if (!v) close(); }}>
    <RDialog.Portal>
      <RDialog.Overlay className="fixed inset-0 z-50 bg-black/80  data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <RDialog.Content aria-describedby={undefined} className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-[calc(100%-2rem)] max-w-md rounded-xl border bg-modal-background p-6 shadow-xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95">
        <RDialog.Title className="sr-only">{A.needsName ? "Choose a username" : "Log in"}</RDialog.Title>
        <RDialog.Close aria-label="Close" className="absolute right-4 top-4 opacity-70 hover:opacity-100 cursor-pointer"><X className="h-5 w-5" /></RDialog.Close>
        {A.needsName ? (
          <NamePicker />
        ) : (
          <>
            <h2 className="text-2xl font-semibold mb-1">{mode === "in" ? "Log in" : "Create an account"}</h2>
            <p className="text-secondary-light text-sm mb-5">Log in to submit records, pick your badge and change your profile.</p>
            <button type="button" disabled={busy} onClick={A.discord} className="w-full inline-flex items-center justify-center gap-3 h-12 rounded-md bg-[#5865F2] hover:brightness-110 text-white font-semibold transition-all hover:scale-[1.02] disabled:opacity-50"><DiscordIcon size={22} />Continue with Discord</button>
            <button type="button" disabled={busy} onClick={() => run(A.google)} className="mt-3 w-full inline-flex items-center justify-center gap-3 h-12 rounded-md bg-white text-black font-semibold transition-all hover:scale-[1.02] disabled:opacity-50">
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              Continue with Google
            </button>
            <div className="flex items-center gap-3 my-5 text-secondary-light text-xs uppercase tracking-wider"><span className="h-px flex-1 bg-border" />or with a username<span className="h-px flex-1 bg-border" /></div>
            <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(() => A.password(u.trim(), p, mode === "up" ? { confirm: p2 } : undefined)); }}>
              <label className="flex flex-col gap-1 text-sm">Username<input className={INPUT} value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" maxLength={20} required /></label>
              <label className="flex flex-col gap-1 text-sm">Password<input className={INPUT} type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete={mode === "up" ? "new-password" : "current-password"} required /></label>
              {mode === "up" && <label className="flex flex-col gap-1 text-sm">Repeat password<input className={INPUT} type="password" value={p2} onChange={(e) => setP2(e.target.value)} autoComplete="new-password" required /></label>}
              {A.error && <p className="text-destructive-light text-sm" role="alert">{A.error}</p>}
              <button type="submit" disabled={busy} className={clsx(btn, "w-full h-11 text-base")}>{busy ? "Please wait..." : mode === "in" ? "Log in" : "Create account"}</button>
            </form>
            <p className="text-center text-sm text-secondary-light mt-4">
              {mode === "in" ? "No account yet? " : "Already have an account? "}
              <button type="button" className="text-primary font-semibold hover:underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "Create one" : "Log in"}</button>
            </p>
          </>
        )}
      </RDialog.Content>
    </RDialog.Portal>
    </RDialog.Root>
  );
}

function NamePicker() {
  const A = useAuth();
  const [n, setN] = useState(() => { try { return (A.user?.displayName || sessionStorage.getItem("tml_dn") || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20); } catch { return ""; } });
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { await A.claim(n.trim()); } catch { /* shown */ } setBusy(false); }}>
      <h2 className="text-2xl font-semibold mb-1">Choose a username</h2>
      <p className="text-secondary-light text-sm mb-5">This is the name shown on the list and on records you submit. You can&apos;t change it later.</p>
      <input className={INPUT} value={n} onChange={(e) => setN(e.target.value)} maxLength={20} placeholder="3-20 letters, numbers, _ or -" autoFocus required />
      {A.error && <p className="text-destructive-light text-sm mt-2" role="alert">{A.error}</p>}
      <button type="submit" disabled={busy} className={clsx(btn, "w-full h-11 text-base mt-4")}>Finish</button>
      <button type="button" onClick={A.signOut} className="w-full text-sm text-secondary-light mt-3 hover:text-primary">Sign out</button>
    </form>
  );
}
