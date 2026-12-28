// The login screen, put together like AREDL puts its own screens with two ways to go on (AREDLE's Daily and Practice): the logo,
// a LOGIN / SIGN UP switch and two cards, with AREDL's labels, boxes, switch and buttons, and its loading pop-ups that turn into the
// result. The header's LOGIN button opens it as a window over the page you are on, /login shows the same screen as a page.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff, KeyRound, LoaderCircleIcon, RotateCcw, X } from "lucide-react";
import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import { z } from "zod";
import { cn } from "../lib/cn";
import { AVATAR_DEFAULT } from "../lib/avatar";
import { useAuth, forgetLast, readLast, setStay, staysIn, type LastLogin } from "../lib/auth";
import { Tabs } from "./aredl";
import { Avatar } from "./Avatar";
import { DiscordIcon, GoogleIcon } from "./icons";
import { Logo } from "./Logo";
import { BTN_GHOST, BTN_PRIMARY, BTN_SECONDARY, Box, Dialog, Tip, Toggle } from "./SettingsDialog";
import { act, toast } from "./Toaster";
import { FieldLabel, INPUT } from "./ui/form";

// AREDLE's buttons: the big ones on the cards, and the quiet one under them ("Replay today's level")
const CTA = "flex items-center justify-center gap-3 py-4 text-base font-semibold rounded-xl w-full";
const QUIET = "flex items-center justify-center gap-2 text-secondary-light hover:text-secondary-foreground px-4 py-1";
const LINK = "text-primary font-semibold hover:underline cursor-pointer";

export const usernameRule = z.string().trim().regex(/^[A-Za-z0-9_-]{3,20}$/, "Your username must be 3-20 characters: letters, numbers, _ or -");
export const emailRule = z.string().trim().email("This isn't a valid email.");
export const passwordRule = z.string().min(8, "The password must be at least 8 characters.");
const loginSchema = z.object({ name: z.string().trim().min(1, "Enter your username or email."), pass: z.string().min(1, "Enter your password.") });
const signUpSchema = z.object({ name: usernameRule, email: emailRule, pass: passwordRule, pass2: z.string(), agree: z.boolean() })
  .refine((v) => v.pass === v.pass2, { path: ["pass2"], message: "The passwords do not match." })
  .refine((v) => v.agree, { path: ["agree"], message: "You have to agree to continue." });
const resetSchema = z.object({ email: emailRule });
const nameSchema = z.object({ name: usernameRule });

const done = (e: string) => ({ ok: !e, message: e });
type Meta = { isTouched: boolean; isValid: boolean; errors: unknown[] };
const errs = (m: Meta) => (m.isTouched && !m.isValid ? (m.errors as { message?: string }[]) : null);

/** AREDL's text field; passwords get an eye button that shows them */
export function TextBox({ id, label, value, onChange, onBlur, errors, placeholder, type = "text", side, help, auto, max, focus, optional }: { id: string; label: string; value: string; onChange: (v: string) => void; onBlur?: () => void; errors?: { message?: string }[] | null; placeholder?: string; type?: "text" | "email" | "password"; side?: ReactNode; help?: string; auto?: string; max?: number; focus?: boolean; optional?: boolean }) {
  const [show, setShow] = useState(false), pw = type === "password";
  return (
    <div className="flex flex-col w-full min-w-0">
      <div className="flex justify-between gap-2"><div><FieldLabel htmlFor={id} label={label} required={!optional} errors={errors} /></div>{side}</div>
      {help && <p className="text-secondary-light p-0 m-0 wrap-break-word leading-snug">{help}</p>}
      <div className="relative w-full">
        <input id={id} name={id} required={!optional} type={pw && show ? "text" : type} className={cn(INPUT, "login-box w-full", pw && "pr-14")} value={value} placeholder={placeholder} autoComplete={auto} maxLength={max} autoFocus={focus} onBlur={onBlur} onChange={(e) => onChange(e.target.value)} />
        {pw && <button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary-light hover:text-secondary-foreground transition-colors cursor-pointer" onClick={() => setShow(!show)}>{show ? <EyeOff className="size-6" /> : <Eye className="size-6" />}</button>}
      </div>
    </div>
  );
}
/** AREDL's submit button: greyed out until the form is right, with a spinner while it works */
export function SubmitButton({ label, busy, disabled, className }: { label: string; busy: boolean; disabled?: boolean; className?: string }) {
  return <button type="submit" disabled={busy || disabled} className={cn(BTN_PRIMARY, "flex justify-center disabled:cursor-not-allowed", className ?? "w-full")}>{busy && <LoaderCircleIcon className="animate-spin" />}<p>{label}</p></button>;
}

// one of the two cards: a title, a line about it, what's in the middle and the buttons at the bottom
function Card({ id, title, text, foot, onSubmit, className, children }: { id?: string; title: string; text: string; foot: ReactNode; onSubmit?: () => void; className?: string; children: ReactNode }) {
  const Tag = onSubmit ? "form" : "div";
  return (
    <Tag id={id} className={cn("flex flex-col bg-background-darker rounded-xl p-4 lg:min-h-[24rem]", className)} {...(onSubmit && { onSubmit: (e: FormEvent) => { e.preventDefault(); e.stopPropagation(); onSubmit(); } })}>
      <h2 className="text-center text-secondary-foreground text-xl font-bold">{title}</h2>
      <p className="mt-3 text-center text-sm text-secondary-light">{text}</p>
      <div className="flex-1 flex flex-col justify-evenly gap-3 py-4">{children}</div>
      <div className="flex flex-col gap-2">{foot}</div>
    </Tag>
  );
}

// "Sign back in with": the account last used in this browser. Discord and Google log it in with one click; an account with
// a password gets its username filled in.
const WAYS = { discord: "Discord", google: "Google", password: "Username and password" };
function SignBackIn({ last, busy, onClick, onForget }: { last: LastLogin; busy: boolean; onClick: () => void; onForget: () => void }) {
  return (
    <div className="flex flex-col">
      <p>Sign back in with:</p>
      <div className="relative">
        <button type="button" disabled={busy} onClick={onClick} aria-label={"Sign back in as " + last.name + " with " + WAYS[last.how]} className="flex w-full items-center gap-4 rounded-xl bg-background-light p-3 pr-14 text-left cursor-pointer hover:bg-background-semilight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50">
          <Avatar name={last.name} className="size-14" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{last.name}</p>
            <p className="flex items-center gap-2 text-secondary-light">{last.how === "discord" ? <DiscordIcon size={20} className="text-[#7289da]" /> : last.how === "google" ? <GoogleIcon size={18} /> : <KeyRound className="size-4.5" />}{WAYS[last.how]}</p>
          </div>
        </button>
        <Tip text="Forget this account" side="top"><button type="button" disabled={busy} aria-label="Forget this account" onClick={onForget} className="absolute right-4 top-1/2 -translate-y-1/2 cursor-pointer text-secondary-light hover:text-secondary-foreground transition-colors"><X className="size-6" /></button></Tip>
      </div>
    </div>
  );
}

type View = "in" | "up" | "reset";
type Step = { busy: boolean; setBusy: (b: boolean) => void };
// the left card: Discord and Google, and the account you used last time
function Accounts({ busy, setBusy, signUp, onFill }: Step & { signUp: boolean; onFill: (name: string) => void }) {
  const A = useAuth();
  const [last, setLast] = useState(readLast);
  const google = async (f: () => Promise<void>) => {
    setBusy(true);
    try { await f(); } catch (e) { const c = String((e as { code?: string })?.code || ""); if (!/popup-closed|cancelled-popup/.test(c)) toast("Failed to login: " + (/popup-blocked/.test(c) ? "Your browser blocked the Google window" : "Something went wrong. Try again"), true); }
    setBusy(false);
  };
  return (
    <Card title="Discord or Google" text={signUp ? "The quickest way to get an account. You only have to choose your username." : "The quickest way to login. You do not need a password."}
      foot={<>
        <button type="button" disabled={busy} className={cn(BTN_PRIMARY, CTA)} onClick={A.login}><DiscordIcon size={22} />CONTINUE WITH DISCORD</button>
        <button type="button" disabled={busy} className={cn(BTN_SECONDARY, CTA)} onClick={() => google(A.google)}><GoogleIcon size={20} />CONTINUE WITH GOOGLE</button>
      </>}>
      {last && !signUp ? (
        <SignBackIn last={last} busy={busy} onForget={() => { forgetLast(); setLast(null); }} onClick={() => { if (last.how === "password") onFill(last.name); else google(() => A.signBackIn(last)); }} />
      ) : (
        <div className="hidden lg:flex flex-col items-center gap-2 text-center">
          <img src={AVATAR_DEFAULT} alt="" className="size-20 rounded-full" />
          <p className="text-secondary-foreground text-lg font-semibold">Welcome to the Timmylist</p>
          <p className="text-secondary-light text-base">{signUp ? "You do not have an account yet" : "You are not logged in yet"}</p>
        </div>
      )}
    </Card>
  );
}

// the right card: username and password, a new account, or a forgotten password
function SignIn({ busy, setBusy, fill, reset }: Step & { fill: { n: number; name: string }; reset: () => void }) {
  const A = useAuth();
  const [stay, setStayS] = useState(staysIn);
  const form = useForm({
    defaultValues: { name: "", pass: "" }, validators: { onChange: loginSchema },
    onSubmit: async ({ value }) => { setBusy(true); await act({ loading: "Logging in...", error: "Failed to login: ", success: "Logged in successfully" }, async () => done(await A.password(value.name.trim(), value.pass))); setBusy(false); },
  });
  useEffect(() => { if (!fill.n) return; form.setFieldValue("name", fill.name); document.getElementById("login-pass")?.focus(); }, [fill]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card id="login" title="Timmylist Account" text="Login with your username or your email, and your password." onSubmit={form.handleSubmit}
      foot={<form.Subscribe selector={(s) => s.canSubmit}>{(can) => <SubmitButton label="LOGIN" busy={busy} disabled={!can} className={CTA} />}</form.Subscribe>}>
      <form.Field name="name">{(f) => <TextBox id="login-name" label="Username:" placeholder="Your username or email" auto="username" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
      <form.Field name="pass">{(f) => <TextBox id="login-pass" label="Password:" type="password" placeholder="Your password" auto="current-password" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} side={<button type="button" className={LINK} onClick={reset}>Forgot password?</button>} />}</form.Field>
      <div className="flex gap-2"><Toggle id="login-stay" checked={stay} disabled={busy} onChange={(v) => { setStayS(v); setStay(v); }} /><label htmlFor="login-stay">{stay ? "Stay logged in" : "Log out when this tab is closed"}</label></div>
    </Card>
  );
}
function SignUp({ busy, setBusy }: Step) {
  const A = useAuth();
  const form = useForm({
    defaultValues: { name: "", email: "", pass: "", pass2: "", agree: false }, validators: { onChange: signUpSchema },
    onSubmit: async ({ value }) => { setBusy(true); await act({ loading: "Creating account...", error: "Failed to create account: ", success: "Account created successfully" }, async () => done(await A.signUp(value.name.trim(), value.email.trim(), value.pass))); setBusy(false); },
  });
  const ROW = "flex flex-col sm:flex-row gap-3";
  return (
    <Card id="sign-up" title="Timmylist Account" text="Your email is only used to login and to reset your password." onSubmit={form.handleSubmit}
      foot={<form.Subscribe selector={(s) => s.canSubmit}>{(can) => <SubmitButton label="CREATE ACCOUNT" busy={busy} disabled={!can} className={CTA} />}</form.Subscribe>}>
      <div className={ROW}>
        <form.Field name="name">{(f) => <TextBox id="up-name" label="Username:" placeholder="Your name on the list" auto="username" max={20} value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
        <form.Field name="email">{(f) => <TextBox id="up-email" label="Email:" type="email" placeholder="Your email address" auto="email" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
      </div>
      <div className={ROW}>
        <form.Field name="pass">{(f) => <TextBox id="up-pass" label="Password:" type="password" placeholder="At least 8 characters" auto="new-password" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
        <form.Field name="pass2">{(f) => <TextBox id="up-pass2" label="Confirm password:" type="password" placeholder="Repeat the password" auto="new-password" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
      </div>
      <form.Field name="agree">{(f) => <div className="flex items-center gap-2"><Box id="up-agree" on={f.state.value} onClick={() => f.handleChange(!f.state.value)} /><label htmlFor="up-agree">I agree to the <Link to="/terms" target="_blank" className={LINK}>Terms of Service</Link> and the <Link to="/privacy" target="_blank" className={LINK}>Privacy Policy</Link></label></div>}</form.Field>
    </Card>
  );
}
function Reset({ busy, setBusy, back }: Step & { back: () => void }) {
  const A = useAuth();
  const form = useForm({
    defaultValues: { email: "" }, validators: { onChange: resetSchema },
    onSubmit: async ({ value }) => { setBusy(true); const r = await act({ loading: "Sending reset link...", error: "Failed to send reset link: ", success: "If an account uses this email, a reset link has been sent to it" }, async () => done(await A.resetPassword(value.email.trim()))); setBusy(false); if (r.ok) back(); },
  });
  return (
    <Card id="reset" title="Reset password" text="Enter the email of your account and we will send you a link to choose a new password." onSubmit={form.handleSubmit}
      foot={<>
        <form.Subscribe selector={(s) => s.canSubmit}>{(can) => <SubmitButton label="SEND RESET LINK" busy={busy} disabled={!can} className={CTA} />}</form.Subscribe>
        <button type="button" className={cn(BTN_GHOST, QUIET)} onClick={back}><RotateCcw className="w-4 h-4" />Back to login</button>
      </>}>
      <form.Field name="email">{(f) => <TextBox id="reset-email" label="Email:" type="email" placeholder="Your email address" help="If you signed up with Discord or Google, you do not have a password and need to login with that account instead. If you never added an email to your account, please contact the list staff." auto="email" focus value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
    </Card>
  );
}

// the first login with Google: the account still needs its username
function NamePicker() {
  const A = useAuth();
  const [busy, setBusy] = useState(false);
  const g = A.user?.providerData.find((p) => p.providerId === "google.com");
  const form = useForm({
    defaultValues: { name: (g?.displayName || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20) }, validators: { onChange: nameSchema },
    onSubmit: async ({ value }) => { setBusy(true); await act({ loading: "Creating account...", error: "Failed to create account: ", success: "Account created successfully" }, () => A.claim(value.name.trim()).then(() => done(""), (e) => done(/taken/.test(String(e?.code)) ? "That username is taken" : "Something went wrong. Try again"))); setBusy(false); },
  });
  return (
    <Card id="username" className="w-full max-w-2xl mx-auto" title="Choose your username" text="Pick the name that will be displayed on the list." onSubmit={form.handleSubmit}
      foot={<>
        <form.Subscribe selector={(s) => s.canSubmit}>{(can) => <SubmitButton label="CREATE ACCOUNT" busy={busy} disabled={!can} className={CTA} />}</form.Subscribe>
        <button type="button" className={cn(BTN_GHOST, QUIET)} onClick={async () => { await A.signOut(); A.login(); }}>Already have a Timmylist account? Login with Discord</button>
      </>}>
      {g && <div className="flex items-center gap-4"><GoogleIcon size={48} /><div className="min-w-0"><h3 className="text-lg font-semibold">Google</h3><p className="truncate text-secondary-light">{g.email || g.displayName}</p></div></div>}
      <form.Field name="name">{(f) => <TextBox id="pick-name" label="Username:" placeholder="Your name on the list" help="Note: You can only choose your username once. After it has been set, you will have to contact a staff member to change it again." max={20} focus value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
    </Card>
  );
}

const TEXT = {
  in: "Login to submit records, join a clan and edit your profile.",
  up: "Create an account to submit records, join a clan and get your own profile. Already on the list? Submit a merge request from your settings afterwards.",
  name: "Your account is almost ready.",
};
function Screen({ onDone }: { onDone: () => void }) {
  const A = useAuth();
  const [view, setView] = useState<View>("in"), [busy, setBusy] = useState(false), [fill, setFill] = useState({ n: 0, name: "" });
  useEffect(() => { if (A.user && A.profile) onDone(); }, [A.user, A.profile, onDone]);
  const tab = view === "up" ? "up" : "in";
  return (
    <>
      {/* a browser window that isn't tall leaves out the text and makes the logo smaller, so nobody has to scroll to the buttons */}
      <Logo className="mx-auto h-20 w-auto [@media(max-height:719px)]:h-12" />
      {!A.needsName && <Tabs className="mt-4 w-full max-w-xl mx-auto" size="md" tabs={[{ value: "in", label: "Login" }, { value: "up", label: "Sign up" }]} value={tab} onChange={setView} />}
      <p className="text-center my-4 text-secondary-light text-base max-w-2xl mx-auto lg:[@media(max-height:719px)]:invisible lg:[@media(max-height:719px)]:h-0">{TEXT[A.needsName ? "name" : tab]}</p>
      {A.needsName ? <NamePicker /> : (
        <div className="grid lg:grid-cols-2 gap-5 items-stretch flex-1">
          <Accounts key={tab} busy={busy} setBusy={setBusy} signUp={view === "up"} onFill={(name) => { setView("in"); setFill((f) => ({ n: f.n + 1, name })); }} />
          {view === "up" ? <SignUp busy={busy} setBusy={setBusy} /> : view === "reset" ? <Reset busy={busy} setBusy={setBusy} back={() => setView("in")} /> : <SignIn busy={busy} setBusy={setBusy} fill={fill} reset={() => setView("reset")} />}
        </div>
      )}
    </>
  );
}

export const LoginDialog = ({ onClose }: { onClose: () => void }) => (
  <Dialog bare title="Login" titleClass="sr-only" className={cn("outline-none", useAuth().needsName ? "w-3xl" : "w-6xl")} focusSelf onClose={onClose}><Screen onDone={onClose} /></Dialog>
);
export const LoginPage = ({ onDone }: { onDone: () => void }) => (
  <div className="flex justify-center min-h-[calc(100dvh-16rem)] py-6">
    <div className="bg-background-dark clamp-[py-5-8-clamp] clamp-[px-6-20-clamp] rounded-xl shadow-lg w-full max-w-7xl backdrop-blur-md flex flex-col"><h1 className="sr-only">Login</h1><Screen onDone={onDone} /></div>
  </div>
);
