// The login screens: one window with the Timmylist logo on top for every step (login, sign up, reset, first username).
// It is put together the way AREDL builds its own windows and forms: its dialog, the form spacing of "Create a new clan",
// its field labels and notes, switch and checkbox fields, its submit button (usable until the form is wrong) and its
// loading pop-ups that turn into the result. /login shows the same window as a page.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Eye, EyeOff, KeyRound, LoaderCircleIcon, X } from "lucide-react";
import clsx from "clsx";
import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import { z } from "zod";
import { useAuth, forgetLast, readLast, setStay, staysIn, type LastLogin } from "../lib/auth";
import { DiscordIcon, GoogleIcon } from "./icons";
import { Logo } from "./Logo";
import { Avatar } from "./Avatar";
import { FieldLabel } from "./ui/form";
import { BTN_PRIMARY, Box, Dialog, Tip, Toggle } from "./SettingsDialog";
import { act, toast } from "./Toaster";

const FIELD = "rounded-md border border-border bg-background-dark px-4 py-3 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 w-full login-box";
const FORM = "w-full flex flex-col gap-4 tight:gap-3!";
const ROW = "flex flex-col sm:flex-row w-full gap-2";
// the big buttons: Discord in the theme colour, Google in Google's own white. They stand on top of each other, and next to
// each other when the browser window is too low for that ("tight" in styles.css), so nobody has to scroll to login
const BIG = "w-full h-12! text-base! gap-3";
const BTN_WHITE = BTN_PRIMARY.replace("bg-primary text-primary-foreground hover:bg-accent", "bg-white text-black hover:bg-neutral-200");
const LINK = "text-primary font-semibold hover:underline cursor-pointer";
const Line = () => <div role="none" className="shrink-0 bg-border h-0.5 flex-1" />;
const Or = ({ children }: { children: string }) => <div className="flex w-full items-center gap-3 text-sm uppercase text-secondary-light"><Line />{children}<Line /></div>;

export const usernameRule = z.string().trim().regex(/^[A-Za-z0-9_-]{3,20}$/, "Your username must be 3-20 characters: letters, numbers, _ or -");
export const emailRule = z.string().trim().email("This isn't a valid email.");
export const passwordRule = z.string().min(8, "The password must be at least 8 characters.");
const loginSchema = z.object({ name: z.string().trim().min(1, "Enter your username or email."), pass: z.string().min(1, "Enter your password.") });
const done = (e: string) => ({ ok: !e, message: e });
const signUpSchema = z.object({ name: usernameRule, email: emailRule, pass: passwordRule, pass2: z.string(), agree: z.boolean() })
  .refine((v) => v.pass === v.pass2, { path: ["pass2"], message: "The passwords do not match." })
  .refine((v) => v.agree, { path: ["agree"], message: "You have to agree to continue." });
const resetSchema = z.object({ email: emailRule });
const nameSchema = z.object({ name: usernameRule });

type Meta = { isTouched: boolean; isValid: boolean; errors: unknown[] };
const errs = (m: Meta) => (m.isTouched && !m.isValid ? (m.errors as { message?: string }[]) : null);

/** a text box with AREDL's label; passwords get an eye button that shows them */
export function TextBox({ id, label, value, onChange, onBlur, errors, placeholder, type = "text", side, help, auto, max, focus, optional }: { id: string; label: string; value: string; onChange: (v: string) => void; onBlur?: () => void; errors?: { message?: string }[] | null; placeholder?: string; type?: "text" | "email" | "password"; side?: ReactNode; help?: string; auto?: string; max?: number; focus?: boolean; optional?: boolean }) {
  const [show, setShow] = useState(false), pw = type === "password";
  return (
    <div className="flex flex-col w-full min-w-0">
      <div className="flex justify-between gap-2"><div><FieldLabel htmlFor={id} label={label} required={!optional} errors={errors} /></div>{side}</div>
      {help && <p className="text-secondary-light p-0 m-0 wrap-break-word leading-snug">{help}</p>}
      <div className="relative w-full">
        <input id={id} name={id} required={!optional} type={pw && show ? "text" : type} className={clsx(FIELD, pw && "pr-14")} value={value} placeholder={placeholder} autoComplete={auto} maxLength={max} autoFocus={focus} onBlur={onBlur} onChange={(e) => onChange(e.target.value)} />
        {pw && <button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary-light hover:text-secondary-foreground cursor-pointer" onClick={() => setShow(!show)}>{show ? <EyeOff className="size-6" /> : <Eye className="size-6" />}</button>}
      </div>
    </div>
  );
}
/** AREDL's submit button: greyed out until the form is right, with a spinner while it works */
export function SubmitButton({ label, busy, disabled, className }: { label: string; busy: boolean; disabled?: boolean; className?: string }) {
  return <button type="submit" disabled={busy || disabled} className={clsx(BTN_PRIMARY, "flex justify-center disabled:cursor-not-allowed", className ?? "w-full")}>{busy && <LoaderCircleIcon className="animate-spin" />}<p>{label}</p></button>;
}
function Social({ busy, run }: { busy: boolean; run: (f: () => Promise<void>) => void }) {
  const A = useAuth();
  const With = <b className="font-medium tight:sr-only">Continue with </b>;
  return (
    <div className="flex w-full flex-col gap-3 tight:flex-row! tight:gap-2!">
      <button type="button" disabled={busy} className={clsx(BTN_PRIMARY, BIG)} onClick={A.login}><DiscordIcon size={24} /><p>{With}Discord</p></button>
      <button type="button" disabled={busy} className={clsx(BTN_WHITE, BIG)} onClick={() => run(A.google)}><GoogleIcon size={22} /><p>{With}Google</p></button>
    </div>
  );
}
// "No account yet? Create one" and the other lines at the bottom that lead to another step
const Foot = ({ text, link, onClick }: { text?: string; link: string; onClick: () => void }) => <p className="text-center text-secondary-light">{text} <button type="button" className={LINK} onClick={onClick}>{link}</button></p>;

// "Sign back in with": the account last used in this browser. Discord and Google log it in with one click; an account with
// a password gets its username filled in.
const WAYS = { discord: "Discord", google: "Google", password: "Username and password" };
function SignBackIn({ last, busy, onClick, onForget }: { last: LastLogin; busy: boolean; onClick: () => void; onForget: () => void }) {
  return (
    <div data-tall data-card className="flex flex-col w-full">
      <p>Sign back in with:</p>
      <div className="relative w-full">
        <button type="button" disabled={busy} onClick={onClick} aria-label={"Sign back in as " + last.name + " with " + WAYS[last.how]} className="flex w-full cursor-pointer items-center gap-3 rounded-md border border-border bg-background-dark px-4 py-2.5 pr-14 text-left ring-offset-background transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
          <Avatar name={last.name} className="size-10" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold leading-tight">{last.name}</p>
            <p className="flex items-center gap-1.5 text-sm text-secondary-light">{last.how === "discord" ? <span className="text-[#7289da]"><DiscordIcon size={18} /></span> : last.how === "google" ? <GoogleIcon size={16} /> : <KeyRound className="size-4" />}{WAYS[last.how]}</p>
          </div>
        </button>
        <Tip text="Forget this account" side="top"><button type="button" disabled={busy} aria-label="Forget this account" onClick={onForget} className="absolute right-4 top-1/2 -translate-y-1/2 cursor-pointer text-secondary-light hover:text-secondary-foreground"><X className="size-6" /></button></Tip>
      </div>
    </div>
  );
}

type View = "in" | "up" | "reset";
const HEAD: { [v in View | "name"]: { title: string; sub: string; width: string } } = {
  in: { title: "Login", sub: "Login to submit records, join a clan and edit your profile.", width: "w-xl" },
  up: { title: "Create an account", sub: "Already on the list? Submit a merge request from your settings after creating your account.", width: "w-xl" },
  reset: { title: "Reset password", sub: "Enter the email of your account and we will send you a link to choose a new password.", width: "w-lg" },
  name: { title: "Choose your username", sub: "Pick the name that will be displayed on the list.", width: "w-lg" },
};
const WINDOW = "rounded-lg border border-border", HEAD_CLASS = "flex flex-col items-center text-center", TITLE = "mb-2 text-secondary-foreground text-2xl font-semibold leading-none tracking-tight", SUB = "text-sm text-muted-foreground tighter:sr-only";
const TOP = <Logo className="h-16 w-auto mb-5 tight:h-12! tight:mb-3!" />;
/** `page`: the same window standing on a page of its own (/login) instead of over the one you were on */
export function LoginDialog({ onClose, page }: { onClose: () => void; page?: boolean }) {
  const A = useAuth();
  const [view, setView] = useState<View>("in");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (A.user && A.profile) onClose(); }, [A.user, A.profile, onClose]);
  const v = A.needsName ? "name" : view, h = HEAD[v];
  const body = v === "name" ? <NamePicker /> : v === "reset" ? <Reset back={() => setView("in")} /> : v === "up" ? <SignUp busy={busy} setBusy={setBusy} go={setView} /> : <SignIn busy={busy} setBusy={setBusy} go={setView} />;
  if (page) return (
    <div className="flex flex-col min-h-[80vh] w-full items-center justify-center gap-4 py-4">
      <section aria-labelledby="login-title" className={clsx("flex min-h-0 flex-col max-w-[90vw] gap-4 bg-background-semilight py-6 px-2-6-clamp shadow-lg", WINDOW, h.width)}>
        <div className="mx-4 px-2">
          <div className={HEAD_CLASS}>{TOP}<h1 id="login-title" className={TITLE}>{h.title}</h1><p className={SUB}>{h.sub}</p></div>
          {body}
        </div>
      </section>
    </div>
  );
  return <Dialog title={h.title} sub={h.sub} subClass={SUB} titleClass={TITLE} width={WINDOW + " " + h.width} headClass={HEAD_CLASS} inner="mx-4 px-2" top={TOP} focusSelf onClose={onClose}>{body}</Dialog>;
}

type FormProps = { busy: boolean; setBusy: (b: boolean) => void; go: (v: View) => void };
const BODY = "flex flex-col gap-4 mt-6 p-1 tight:gap-3! tight:mt-3!";
function useGoogle(setBusy: (b: boolean) => void) {
  return async (f: () => Promise<void>) => {
    setBusy(true);
    try { await f(); } catch (e) { const c = String((e as { code?: string })?.code || ""); if (!/popup-closed|cancelled-popup/.test(c)) toast("Failed to login: " + (/popup-blocked/.test(c) ? "Your browser blocked the Google window" : "Something went wrong. Try again"), true); }
    setBusy(false);
  };
}
function SignIn({ busy, setBusy, go }: FormProps) {
  const A = useAuth();
  const google = useGoogle(setBusy);
  const [last, setLast] = useState(readLast), [fill, setFill] = useState({ n: 0, name: "" });
  const [stay, setStayS] = useState(staysIn);
  const form = useForm({
    defaultValues: { name: "", pass: "" }, validators: { onChange: loginSchema },
    onSubmit: async ({ value }) => { setBusy(true); await act({ loading: "Logging in...", error: "Failed to login: ", success: "Logged in successfully" }, async () => done(await A.password(value.name.trim(), value.pass))); setBusy(false); },
  });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (!fill.n) return; form.setFieldValue("name", fill.name); ref.current?.querySelector<HTMLInputElement>("#login-pass")?.focus(); }, [fill]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={BODY}>
      {last && <SignBackIn last={last} busy={busy} onForget={() => { forgetLast(); setLast(null); }} onClick={() => { if (last.how === "password") setFill((f) => ({ n: f.n + 1, name: last.name })); else google(() => A.signBackIn(last)); }} />}
      <Social busy={busy} run={google} />
      <Or>or with a username</Or>
      <form id="login" ref={ref} className={FORM} onSubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
        <form.Field name="name">{(f) => <TextBox id="login-name" label="Username:" placeholder="Your username or email" auto="username" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
        <form.Field name="pass">{(f) => <TextBox id="login-pass" label="Password:" type="password" placeholder="Your password" auto="current-password" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} side={<button type="button" className={LINK} onClick={() => go("reset")}>Forgot password?</button>} />}</form.Field>
        <div className="flex items-center gap-2 py-1 tighter:py-0!"><Toggle id="login-stay" checked={stay} disabled={busy} onChange={(v) => { setStayS(v); setStay(v); }} /><label htmlFor="login-stay">{stay ? "Stay logged in" : "Log out when this tab is closed"}</label></div>
        <form.Subscribe selector={(s) => s.canSubmit}>{(can) => <SubmitButton label="Login" busy={busy} disabled={!can} className={BIG} />}</form.Subscribe>
      </form>
      <Foot text="No account yet?" link="Create one" onClick={() => go("up")} />
    </div>
  );
}

function SignUp({ busy, setBusy, go }: FormProps) {
  const A = useAuth();
  const google = useGoogle(setBusy);
  const form = useForm({
    defaultValues: { name: "", email: "", pass: "", pass2: "", agree: false }, validators: { onChange: signUpSchema },
    onSubmit: async ({ value }) => { setBusy(true); await act({ loading: "Creating account...", error: "Failed to create account: ", success: "Account created successfully" }, async () => done(await A.signUp(value.name.trim(), value.email.trim(), value.pass))); setBusy(false); },
  });
  return (
    <div className={BODY}>
      <Social busy={busy} run={google} />
      <Or>or with an email</Or>
      <form id="sign-up" data-tall className={FORM} onSubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
        <div className={ROW}>
          <form.Field name="name">{(f) => <TextBox id="up-name" label="Username:" placeholder="Your name on the list" auto="username" max={20} value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
          <form.Field name="email">{(f) => <TextBox id="up-email" label="Email:" type="email" placeholder="Your email address" auto="email" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
        </div>
        <div className={ROW}>
          <form.Field name="pass">{(f) => <TextBox id="up-pass" label="Password:" type="password" placeholder="At least 8 characters" auto="new-password" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
          <form.Field name="pass2">{(f) => <TextBox id="up-pass2" label="Confirm password:" type="password" placeholder="Repeat the password" auto="new-password" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
        </div>
        <form.Field name="agree">{(f) => <div className="flex gap-2 py-2 items-center"><Box id="up-agree" on={f.state.value} onClick={() => f.handleChange(!f.state.value)} /><label htmlFor="up-agree">I agree to the <Link to="/terms" target="_blank" className={LINK}>Terms of Service</Link> and the <Link to="/privacy" target="_blank" className={LINK}>Privacy Policy</Link></label></div>}</form.Field>
        <form.Subscribe selector={(s) => s.canSubmit}>{(can) => <SubmitButton label="Create account" busy={busy} disabled={!can} className={BIG} />}</form.Subscribe>
      </form>
      <Foot text="Already have an account?" link="Login" onClick={() => go("in")} />
    </div>
  );
}

function Reset({ back }: { back: () => void }) {
  const A = useAuth();
  const [busy, setBusy] = useState(false);
  const form = useForm({
    defaultValues: { email: "" }, validators: { onChange: resetSchema },
    onSubmit: async ({ value }) => { setBusy(true); const r = await act({ loading: "Sending reset link...", error: "Failed to send reset link: ", success: "If an account uses this email, a reset link has been sent to it" }, async () => done(await A.resetPassword(value.email.trim()))); setBusy(false); if (r.ok) back(); },
  });
  return (
    <form id="reset" className={clsx(FORM, "mt-5 p-1")} onSubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
      <form.Field name="email">{(f) => <TextBox id="reset-email" label="Email:" type="email" placeholder="Your email address" help="If you signed up with Discord or Google, you do not have a password and need to login with that account instead. If you never added an email to your account, please contact the list staff." auto="email" focus value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
      <form.Subscribe selector={(s) => s.canSubmit}>{(can) => <SubmitButton label="Send reset link" busy={busy} disabled={!can} className={BIG} />}</form.Subscribe>
      <Foot text="Remember your password?" link="Login" onClick={back} />
    </form>
  );
}

function NamePicker() {
  const A = useAuth();
  const [busy, setBusy] = useState(false);
  const g = A.user?.providerData.find((p) => p.providerId === "google.com");
  const form = useForm({
    defaultValues: { name: (g?.displayName || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20) }, validators: { onChange: nameSchema },
    onSubmit: async ({ value }) => { setBusy(true); await act({ loading: "Creating account...", error: "Failed to create account: ", success: "Account created successfully" }, () => A.claim(value.name.trim()).then(() => done(""), (e) => done(/taken/.test(String(e?.code)) ? "That username is taken" : "Something went wrong. Try again"))); setBusy(false); },
  });
  return (
    <form id="username" className={clsx(FORM, "mt-5 p-1")} onSubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
      {g && <div className="flex items-center gap-4 rounded-md border border-border bg-background-dark px-4 py-3"><GoogleIcon size={36} /><div className="min-w-0"><p className="text-lg font-semibold leading-tight">Google</p><p className="truncate text-secondary-light">{g.email || g.displayName}</p></div></div>}
      <form.Field name="name">{(f) => <TextBox id="pick-name" label="Username:" placeholder="Your name on the list" help="Note: You can only choose your username once. After it has been set, you will have to contact a staff member to change it again." max={20} focus value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
      <form.Subscribe selector={(s) => s.canSubmit}>{(can) => <SubmitButton label="Create account" busy={busy} disabled={!can} className={BIG} />}</form.Subscribe>
      <Foot text="Already have a Timmylist account?" link="Login with Discord" onClick={async () => { await A.signOut(); A.login(); }} />
    </form>
  );
}
