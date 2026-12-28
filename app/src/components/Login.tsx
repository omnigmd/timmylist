// The login window. AREDL only has Discord, so this is put together from the parts of AREDL's own form windows (Create pack, Edit
// level): the header with a title and a line of text, a tab switch, its buttons, its labelled fields and one wide button at the
// bottom. LOGIN in the header opens it over the page you are on, and /login shows the same thing as a page.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useForm } from "@tanstack/react-form";
import { KeyRound } from "lucide-react";
import { z } from "zod";
import { cn } from "../lib/cn";
import { readLast, useAuth, type LastLogin } from "../lib/auth";
import { Tabs } from "./aredl";
import { Avatar } from "./Avatar";
import { DiscordIcon, GoogleIcon } from "./icons";
import { Logo } from "./Logo";
import { BTN_OUTLINE, BTN_PRIMARY, Dialog } from "./SettingsDialog";
import { act, toast } from "./Toaster";
import { SubscribeButton, TextField } from "./ui/form";

const usernameRule = z.string().trim().regex(/^[A-Za-z0-9_-]{3,20}$/, "Your username must be 3-20 characters: letters, numbers, _ or -.");
export const emailRule = z.string().trim().email("Invalid email address.");
export const passwordRule = z.string().min(8, "Your password must be at least 8 characters.");
const loginSchema = z.object({ name: z.string().trim().min(1, "No username provided."), pass: z.string().min(1, "No password provided.") });
const signUpSchema = z.object({ name: usernameRule, email: emailRule, pass: passwordRule });

/** as wide as AREDL's form windows */
export const FORM_WINDOW = "w-full sm:w-auto sm:min-w-150 sm:max-w-150 lg:max-w-150";
const A_LINK = "text-primary font-semibold hover:underline cursor-pointer";
const WIDE = { className: "max-w-none", wrapper: "w-full" };
/** auth.tsx answers "" when it worked, or what went wrong */
const answer = (e: string) => ({ ok: !e, message: e });

/** the fields of one of AREDL's form windows with its button below them */
export function FormWindow({ id, form, label, children }: { id: string; form: { handleSubmit: () => unknown } & Parameters<typeof SubscribeButton>[0]["form"]; label: string; children: ReactNode }) {
  return (
    <form id={id} onSubmit={(e: FormEvent) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }}>
      <div className="flex flex-col justify-start items-start gap-x-6 gap-y-3 p-6 pt-6">{children}</div>
      <div className="flex justify-center py-2 px-6"><SubscribeButton form={form} label={label} className="w-full" /></div>
    </form>
  );
}

const WAYS = { discord: "Discord", google: "Google", password: "Password" };
const WayIcon = ({ how }: { how: LastLogin["how"] }) => (how === "discord" ? <DiscordIcon size={24} className="text-[#7289da]" /> : how === "google" ? <GoogleIcon size={20} /> : <KeyRound size={20} />);

function LoginForm({ fill, onReset }: { fill: { n: number; name: string }; onReset: () => void }) {
  const A = useAuth();
  const form = useForm({
    defaultValues: { name: "", pass: "" }, validators: { onChange: loginSchema },
    onSubmit: ({ value: v }) => act({ loading: "Logging in...", error: "Failed to login: ", success: "Logged in successfully" }, async () => answer(await A.password(v.name.trim(), v.pass))),
  });
  // "Sign back in with" for an account with a password: only the password is left to type
  useEffect(() => { if (!fill.n) return; form.setFieldValue("name", fill.name); document.getElementById("login-password")?.focus(); }, [fill]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <FormWindow id="login" form={form} label="Login">
      <form.Field name="name">{(f) => <TextField f={f} id="login-username" label="Username:" required placeholder="Your username or email" autoComplete="username" {...WIDE} />}</form.Field>
      <form.Field name="pass">{(f) => <TextField f={f} id="login-password" type="password" label="Password:" required placeholder="Your password" autoComplete="current-password" {...WIDE} side={<button type="button" className={A_LINK} onClick={onReset}>Forgot password?</button>} />}</form.Field>
    </FormWindow>
  );
}

function SignUpForm() {
  const A = useAuth();
  const form = useForm({
    defaultValues: { name: "", email: "", pass: "" }, validators: { onChange: signUpSchema },
    onSubmit: ({ value: v }) => act({ loading: "Creating account...", error: "Failed to create account: ", success: "Account created successfully" }, async () => answer(await A.signUp(v.name.trim(), v.email.trim(), v.pass))),
  });
  const link = (to: "/terms" | "/privacy", text: string) => <Link to={to} target="_blank" className="text-primary font-bold hover:underline transition-colors">{text}</Link>;
  return (
    <FormWindow id="sign-up" form={form} label="Create account">
      <form.Field name="name">{(f) => <TextField f={f} id="sign-up-username" label="Username:" required placeholder="Your name on the list" autoComplete="username" maxLength={20} {...WIDE} />}</form.Field>
      <form.Field name="email">{(f) => <TextField f={f} id="sign-up-email" type="email" label="Email:" required notes="Your email is only used to login and to reset your password." placeholder="Your email address" autoComplete="email" {...WIDE} />}</form.Field>
      <form.Field name="pass">{(f) => <TextField f={f} id="sign-up-password" type="password" label="Password:" required placeholder="At least 8 characters" autoComplete="new-password" {...WIDE} />}</form.Field>
      <p className="w-full text-center text-sm text-secondary-foreground">By creating an account, you agree to the {link("/terms", "Terms")} and the {link("/privacy", "Privacy Policy")}.</p>
    </FormWindow>
  );
}

function ResetPassword({ onClose }: { onClose: () => void }) {
  const A = useAuth();
  const form = useForm({
    defaultValues: { email: "" }, validators: { onChange: z.object({ email: emailRule }) },
    onSubmit: async ({ value: v }) => { const r = await act({ loading: "Sending reset link...", error: "Failed to send reset link: ", success: "If an account uses this email, a reset link has been sent to it" }, async () => answer(await A.resetPassword(v.email.trim()))); if (r.ok) onClose(); },
  });
  return (
    <Dialog className={FORM_WINDOW} title="Reset password" sub="Enter the email of your account, and we will send you a link to choose a new password." onClose={onClose}>
      <FormWindow id="reset-password" form={form} label="Send reset link">
        <form.Field name="email">{(f) => <TextField f={f} id="reset-email" type="email" label="Email:" required notes="If you never added an email to your account, please contact a staff member to be able to login again." placeholder="Your email address" autoComplete="email" {...WIDE} />}</form.Field>
      </FormWindow>
    </Dialog>
  );
}

// a first login with Google: the account still needs its username
function ChooseUsername() {
  const A = useAuth();
  const google = A.user?.providerData.find((p) => p.providerId === "google.com");
  const form = useForm({
    defaultValues: { name: (google?.displayName || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20) }, validators: { onChange: z.object({ name: usernameRule }) },
    onSubmit: ({ value: v }) => act({ loading: "Creating account...", error: "Failed to create account: ", success: "Account created successfully" }, () => A.claim(v.name.trim()).then(() => answer(""), (e) => answer(/taken/.test(String(e?.code)) ? "That username is taken" : "Something went wrong. Try again"))),
  });
  return (
    <>
      <FormWindow id="choose-username" form={form} label="Create account">
        <form.Field name="name">{(f) => <TextField f={f} id="new-username" label="Username:" required notes="Note: You can only set your username once. After it has been set, you will have to contact a staff member to change it again." placeholder="Your name on the list" maxLength={20} {...WIDE} />}</form.Field>
      </FormWindow>
      <p className="py-2 text-center text-secondary-light">Already have an account? <button type="button" className={A_LINK} onClick={async () => { await A.signOut(); A.login(); }}>Login with Discord</button></p>
    </>
  );
}

function Screen({ tab, setTab }: { tab: "in" | "up"; setTab: (t: "in" | "up") => void }) {
  const A = useAuth(), last = readLast();
  const [busy, setBusy] = useState(false), [reset, setReset] = useState(false), [fill, setFill] = useState({ n: 0, name: "" });
  const google = async (login: () => Promise<void>) => {
    setBusy(true);
    try { await login(); } catch (e) { const c = String((e as { code?: string })?.code || ""); if (!/popup-closed|cancelled-popup/.test(c)) toast("Failed to login: " + (/popup-blocked/.test(c) ? "Your browser blocked the Google window" : "Something went wrong. Try again"), true); }
    setBusy(false);
  };
  const word = tab === "in" ? "Login" : "Sign up";
  return (
    <>
      <div className="flex flex-col gap-4 px-6 pt-4">
        <Tabs size="md" tabs={[{ value: "in", label: "Login" }, { value: "up", label: "Sign up" }]} value={tab} onChange={setTab} />
        {tab === "in" && last && (
          <div className="flex flex-col">
            <p>Sign back in with:</p>
            <button type="button" disabled={busy} onClick={() => { if (last.how === "password") setFill((f) => ({ n: f.n + 1, name: last.name })); else google(() => A.signBackIn(last)); }}
              className="flex justify-between items-center p-2 rounded-xl bg-background-light hover:bg-background-dark transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
              <div className="flex items-center gap-4 min-w-0"><Avatar name={last.name} className="size-12" /><p className="truncate text-lg font-semibold">{last.name}</p></div>
              <p className="flex items-center gap-2 pr-2 text-secondary-light"><WayIcon how={last.how} />{WAYS[last.how]}</p>
            </button>
          </div>
        )}
        <div className="flex flex-col sm:flex-row w-full gap-2">
          <button type="button" disabled={busy} className={cn(BTN_PRIMARY, "w-full gap-2")} onClick={A.login}><DiscordIcon size={20} />{word} with Discord</button>
          <button type="button" disabled={busy} className={cn(BTN_OUTLINE, "w-full gap-2 text-secondary-foreground")} onClick={() => google(A.google)}><GoogleIcon size={18} />{word} with Google</button>
        </div>
        {/* AREDL's line with a word in the middle (a level's updates between its records) */}
        <div className="flex items-center gap-3">
          <div role="none" className="shrink-0 bg-border h-0.5 w-full flex-1" /><p className="text-xs font-semibold uppercase text-secondary-light">or</p><div role="none" className="shrink-0 bg-border h-0.5 w-full flex-1" />
        </div>
      </div>
      {tab === "in" ? <LoginForm fill={fill} onReset={() => setReset(true)} /> : <SignUpForm />}
      {reset && <ResetPassword onClose={() => setReset(false)} />}
    </>
  );
}

function useScreen(onDone: () => void) {
  const A = useAuth(), [tab, setTab] = useState<"in" | "up">("in");
  useEffect(() => { if (A.user && A.profile) onDone(); }, [A.user, A.profile, onDone]);
  return A.needsName
    ? { title: "Choose your username", sub: "Pick the name that will be displayed on the list.", body: <ChooseUsername /> }
    : { title: tab === "in" ? "Login" : "Sign up", sub: tab === "in" ? "Login to submit records, join a clan and customize your profile." : "Create an account to submit records and join a clan.", body: <Screen tab={tab} setTab={setTab} /> };
}
// smaller on short screens, so that the button at the bottom stays in view
const LOGO = <Logo className="mx-auto mb-3 w-auto" style={{ height: "clamp(3rem, 7.2vh, 5rem)" }} />;

export function LoginDialog({ onClose }: { onClose: () => void }) {
  const s = useScreen(onClose);
  return <Dialog className={FORM_WINDOW} headClass="sm:text-center" top={LOGO} title={s.title} sub={s.sub} onClose={onClose}>{s.body}</Dialog>;
}
export function LoginPage({ onDone }: { onDone: () => void }) {
  const s = useScreen(onDone);
  return (
    <div className="flex flex-col min-h-[80vh] w-full items-center justify-center gap-4">
      <div className="w-full max-w-150 bg-background-semilight py-6 px-2-6-clamp shadow-lg sm:rounded-lg">
        <div className="mx-4">
          <div className="flex flex-col space-y-1.5 text-center">
            {LOGO}
            <h2 className="mb-1 text-secondary-foreground text-2xl font-semibold leading-none tracking-tight">{s.title}</h2>
            <p className="text-sm text-muted-foreground">{s.sub}</p>
          </div>
          {s.body}
        </div>
      </div>
    </div>
  );
}
