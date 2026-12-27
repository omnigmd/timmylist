// The login screens, in AREDL's style: LOGIN / SIGN UP, a password reset, and picking a username after a first Google login.
import { useEffect, useState, type ReactNode } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import clsx from "clsx";
import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import { z } from "zod";
import { useAuth, setStay, staysIn } from "../lib/auth";
import { DiscordIcon, GoogleIcon } from "./icons";
import { Tabs } from "./aredl";
import { FieldLabel } from "./ui/form";
import { BTN_OUTLINE, BTN_PRIMARY, BTN_SECONDARY, CheckBox, CloseButton, Dialog, Toggle } from "./SettingsDialog";
import { toast } from "./Toaster";

const FIELD = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 w-full";
const LINK = "text-primary font-semibold hover:underline cursor-pointer";
const NOTE = "text-sm text-muted-foreground";
const W = "w-[90vw] max-w-[90vw] ";

export const usernameRule = z.string().trim().regex(/^[A-Za-z0-9_-]{3,20}$/, "Your username must be 3-20 characters: letters, numbers, _ or -");
export const emailRule = z.string().trim().email("This isn't a valid email.");
export const passwordRule = z.string().min(8, "The password must be at least 8 characters.");
const loginSchema = z.object({ name: z.string().trim().min(1, "Enter your username or email."), pass: z.string().min(1, "Enter your password.") });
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
        <input id={id} name={id} type={pw && show ? "text" : type} className={clsx(FIELD, pw && "pr-14")} value={value} placeholder={placeholder} autoComplete={auto} maxLength={max} autoFocus={focus} onBlur={onBlur} onChange={(e) => onChange(e.target.value)} />
        {pw && <button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary-light hover:text-secondary-foreground cursor-pointer" onClick={() => setShow(!show)}>{show ? <EyeOff className="size-6" /> : <Eye className="size-6" />}</button>}
      </div>
    </div>
  );
}
/** AREDL's submit button: greyed out until the form is right, with a spinner while it works */
export function SubmitButton({ label, busy, disabled, className }: { label: string; busy: boolean; disabled?: boolean; className?: string }) {
  return <button type="submit" disabled={busy || disabled} className={clsx(BTN_PRIMARY, "flex justify-center disabled:cursor-not-allowed gap-2", className ?? "w-full")}>{busy && <LoaderCircle className="animate-spin" />}<p>{label}</p></button>;
}
const Or = () => <div className="flex items-center gap-3 text-secondary-light text-sm my-1"><div className="bg-border h-0.5 flex-1" />or<div className="bg-border h-0.5 flex-1" /></div>;

function Social({ verb, busy, run, row }: { verb: string; busy: boolean; run: (f: () => Promise<void>) => void; row?: boolean }) {
  const A = useAuth();
  return (
    <div className={clsx("flex gap-2 w-full", row ? "flex-col sm:flex-row" : "flex-col")}>
      <button type="button" disabled={busy} className={clsx(BTN_PRIMARY, "w-full gap-2")} onClick={A.login}><DiscordIcon size={20} />{verb} with Discord</button>
      <button type="button" disabled={busy} className={clsx(BTN_OUTLINE, "w-full gap-2")} onClick={() => run(A.google)}><GoogleIcon size={18} />{verb} with Google</button>
    </div>
  );
}

type View = "in" | "up" | "reset";
export function LoginDialog({ onClose, initial = "in" }: { onClose: () => void; initial?: View }) {
  const A = useAuth();
  const [view, setView] = useState<View>(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (A.user && A.profile) onClose(); }, [A.user, A.profile, onClose]);
  const google = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { const c = String((e as { code?: string })?.code || ""); if (!/popup-closed|cancelled-popup/.test(c)) toast("Failed to login: " + (/popup-blocked/.test(c) ? "Your browser blocked the Google window" : "Something went wrong. Try again"), true); } setBusy(false); };
  if (A.needsName) return <NamePicker onClose={onClose} />;
  if (view === "reset") return <Reset onClose={() => setView("in")} />;
  const up = view === "up";
  return (
    <Dialog title={up ? "Create an account" : "Login"} width={W + (up ? "sm:max-w-3xl!" : "sm:max-w-lg!")} onClose={onClose}
      sub={up ? "Your account is used to submit records, join a clan and customize your profile." : "Login to the Timmylist to submit records, join a clan and customize your profile."}>
      <div className="flex flex-col gap-4 mt-4 p-1">
        <Tabs tabs={[{ value: "in", label: "LOGIN" }, { value: "up", label: "SIGN UP" }]} value={up ? "up" : "in"} onChange={(v) => setView(v as View)} />
        <Social verb={up ? "Sign up" : "Login"} busy={busy} run={google} row={up} />
        <Or />
        {up ? <SignUp busy={busy} setBusy={setBusy} /> : <SignIn busy={busy} setBusy={setBusy} forgot={() => setView("reset")} />}
      </div>
    </Dialog>
  );
}

type FormProps = { busy: boolean; setBusy: (b: boolean) => void };
function SignIn({ busy, setBusy, forgot }: FormProps & { forgot: () => void }) {
  const A = useAuth();
  const [stay, setStayS] = useState(staysIn);
  const form = useForm({
    defaultValues: { name: "", pass: "" }, validators: { onChange: loginSchema },
    onSubmit: async ({ value }) => { setBusy(true); const e = await A.password(value.name.trim(), value.pass).catch(() => "Something went wrong. Try again"); setBusy(false); if (e) toast("Failed to login: " + e, true); },
  });
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
      <form.Field name="name">{(f) => <TextBox id="login-name" label="Username" placeholder="Your username or email" auto="username" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
      <form.Field name="pass">{(f) => <TextBox id="login-pass" label="Password" type="password" placeholder="Your password" auto="current-password" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} side={<button type="button" className={LINK} onClick={forgot}>Forgot password?</button>} />}</form.Field>
      <div className="flex items-center gap-2"><Toggle id="login-stay" checked={stay} onChange={(v) => { setStayS(v); setStay(v); }} /><label htmlFor="login-stay" className="cursor-pointer">Stay logged in</label></div>
      <SubmitButton label="Login" busy={busy} />
    </form>
  );
}

function SignUp({ busy, setBusy }: FormProps) {
  const A = useAuth();
  const form = useForm({
    defaultValues: { name: "", email: "", pass: "", pass2: "", agree: false }, validators: { onChange: signUpSchema },
    onSubmit: async ({ value }) => { setBusy(true); const e = await A.signUp(value.name.trim(), value.email.trim(), value.pass).catch(() => "Something went wrong. Try again"); setBusy(false); if (e) toast("Failed to create account: " + e, true); },
  });
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
      <div className="flex flex-col sm:flex-row gap-4">
        <form.Field name="name">{(f) => <TextBox id="up-name" label="Username" placeholder="The name shown on the list" auto="username" max={20} value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
        <form.Field name="email">{(f) => <TextBox id="up-email" label="Email" type="email" placeholder="you@example.com" auto="email" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
      </div>
      <div className="flex flex-col sm:flex-row gap-4">
        <form.Field name="pass">{(f) => <TextBox id="up-pass" label="Password" type="password" placeholder="At least 8 characters" auto="new-password" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
        <form.Field name="pass2">{(f) => <TextBox id="up-pass2" label="Confirm password" type="password" placeholder="Repeat the password" auto="new-password" value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
      </div>
      <form.Field name="agree">{(f) => <div className="flex items-center gap-2"><CheckBox id="up-agree" checked={f.state.value} onChange={f.handleChange} label="" /><label htmlFor="up-agree" className="cursor-pointer">I agree to the <Link to="/terms" target="_blank" className={LINK}>Terms of Service</Link> and the <Link to="/privacy" target="_blank" className={LINK}>Privacy Policy</Link></label></div>}</form.Field>
      <form.Subscribe selector={(s) => s.canSubmit && s.isDirty}>{(can) => <SubmitButton label="Create account" busy={busy} disabled={!can} />}</form.Subscribe>
      <p className={NOTE}>Already on the list as a placeholder? Submit a merge request in your settings after creating your account.</p>
    </form>
  );
}

function Reset({ onClose }: { onClose: () => void }) {
  const A = useAuth();
  const [busy, setBusy] = useState(false);
  const form = useForm({
    defaultValues: { email: "" }, validators: { onChange: resetSchema },
    onSubmit: async ({ value }) => { setBusy(true); const e = await A.resetPassword(value.email.trim()).catch(() => "Something went wrong. Try again"); setBusy(false); if (e) toast("Failed to reset password: " + e, true); else { toast("If this email has an account, a reset link has been sent"); onClose(); } },
  });
  return (
    <Dialog title="Reset password" sub="Enter the email of your account and we will send you a link to choose a new password." width={W + "sm:max-w-lg!"} onClose={onClose}>
      <form className="flex flex-col gap-4 mt-4 p-1" onSubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
        <form.Field name="email">{(f) => <TextBox id="reset-email" label="Email" type="email" placeholder="you@example.com" auto="email" focus value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
        <p className={NOTE}>Signed up with Discord or Google? You do not have a password, login with that account instead. If you never gave an email, ask the list staff.</p>
        <div className="flex flex-col-reverse py-2 gap-2 lg:flex-row lg:justify-end"><CloseButton className={BTN_SECONDARY}>Cancel</CloseButton><SubmitButton label="Send reset link" busy={busy} className="" /></div>
      </form>
    </Dialog>
  );
}

function NamePicker({ onClose }: { onClose: () => void }) {
  const A = useAuth();
  const [busy, setBusy] = useState(false);
  const g = A.user?.providerData.find((p) => p.providerId === "google.com");
  const form = useForm({
    defaultValues: { name: (g?.displayName || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20) }, validators: { onChange: nameSchema },
    onSubmit: async ({ value }) => { setBusy(true); await A.claim(value.name.trim()).then(() => toast("Account created successfully"), (e) => toast("Failed to create account: " + (/taken/.test(String(e?.code)) ? "That username is taken" : "Something went wrong. Try again"), true)); setBusy(false); },
  });
  return (
    <Dialog title="Choose your username" sub={(g ? "This is your first login with Google. " : "") + "Pick the name that will be shown on the Timmylist."} width={W + "sm:max-w-xl!"} onClose={onClose}>
      <form className="flex flex-col gap-4 mt-4 p-1" onSubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
        {g && <div className="flex items-center gap-3 rounded-lg border p-3"><GoogleIcon size={28} /><div className="min-w-0"><p className="font-semibold">{g.displayName}</p><p className="text-sm text-secondary-light truncate">{g.email}</p></div></div>}
        <form.Field name="name">{(f) => <TextBox id="pick-name" label="Username" placeholder="Your Timmylist username" help="Only the list staff can change it later." max={20} focus value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} errors={errs(f.state.meta)} />}</form.Field>
        <p className={NOTE}>Already have a Timmylist account? Login with Discord and connect Google in your settings, so you do not end up with two accounts.</p>
        <div className="flex flex-col-reverse py-2 gap-2 lg:flex-row lg:justify-end">
          <button type="button" className={clsx(BTN_OUTLINE, "gap-2")} onClick={async () => { await A.signOut(); A.login(); }}><DiscordIcon size={18} />Login with Discord</button>
          <SubmitButton label="Create account" busy={busy} className="" />
        </div>
      </form>
    </Dialog>
  );
}
