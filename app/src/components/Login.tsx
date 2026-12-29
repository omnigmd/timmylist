// The login page. AREDL only has Discord, so it has no page for this. It is built like AREDL's own screen with two ways to begin
// (the start of AREDLE): a wide panel with a title and a line of text, and two cards below it, each with its own wide button.
// Every LOGIN button on the site opens /login.
import { Button } from "./ui/button";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { KeyRound, Users } from "lucide-react";
import { z } from "zod";
import { cn } from "../lib/cn";
import { readLast, useAuth } from "../lib/auth";
import { Tabs } from "./aredl";
import { Avatar } from "./Avatar";
import { DiscordIcon, GoogleIcon } from "./icons";
import { Logo } from "./Logo";
import { Dialog } from "./SettingsDialog";
import { act, toast } from "./Toaster";
import { submits, useAppForm } from "./useAppForm";

const usernameRule = z.string({ error: "No username provided." }).trim().regex(/^[A-Za-z0-9_-]{3,20}$/, "Your username must be 3-20 characters: letters, numbers, _ or -.");
export const emailRule = z.string({ error: "No email provided." }).trim().email("Invalid email address.");
export const passwordRule = z.string({ error: "No password provided." }).min(8, "Your password must be at least 8 characters.");
const loginSchema = z.object({ username: z.string({ error: "No username provided." }).trim().min(1, "No username provided."), password: z.string({ error: "No password provided." }) });
const signUpSchema = z.object({ username: usernameRule, email: emailRule, password: passwordRule });
/** what a box that was never typed in holds */
const EMPTY: string | null = null;

/** as wide as AREDL's form windows */
export const FORM_WINDOW = "w-full sm:w-auto sm:min-w-150 sm:max-w-150 lg:max-w-150";
const WIDE = { classname: "max-w-none", wrapperClassname: "w-full" };
/** auth.tsx answers "" when it worked, or what went wrong */
const answer = (e: string) => ({ ok: !e, message: e });

/** the fields of one of AREDL's form windows with its button below them */
export function FormWindow({ id, form, label, children }: { id: string; form: { handleSubmit: () => unknown; AppForm: ComponentType<{ children?: ReactNode }>; SubscribeButton: ComponentType<{ label: string; classname?: string }> }; label: string; children: ReactNode }) {
  return (
    <form id={id} onSubmit={submits(form)}>
      <div className="flex flex-col justify-start items-start gap-x-6 gap-y-3 p-6 pt-6">{children}</div>
      <div className="flex justify-center py-2 px-6"><form.AppForm><form.SubscribeButton label={label} classname="w-full" /></form.AppForm></div>
    </form>
  );
}

/** AREDL's line above a form's button ("By submitting this record, you acknowledge that ...") */
const Line = ({ children }: { children: ReactNode }) => <p className="w-full text-center text-secondary-foreground">{children}</p>;
const LINE_LINK = "text-primary font-bold hover:underline transition-colors";

const CARD = "flex flex-col bg-background-darker rounded-xl p-4 lg:min-h-[24rem]", MIDDLE = "flex-1 flex flex-col justify-evenly gap-4 py-4";
const CardHead = ({ title, children }: { title: string; children: ReactNode }) => (
  <>
    <h2 className="text-center text-secondary-foreground text-xl font-bold">{title}</h2>
    <p className="mt-3 text-center text-sm text-secondary-light">{children}</p>
  </>
);
const CARD_BUTTON = "py-4 font-semibold rounded-xl w-full";

function LoginForm({ fill }: { fill: { n: number; name: string } }) {
  const A = useAuth(), [reset, setReset] = useState(false);
  const form = useAppForm({
    defaultValues: { username: EMPTY, password: EMPTY },
    validators: { onChange: loginSchema },
    onSubmit: ({ value }) => act({ loading: "Logging in...", error: "Failed to login: ", success: "Logged in successfully" }, async () => { const v = loginSchema.parse(value); return answer(await A.password(v.username, v.password)); }),
  });
  // signing back in to an account with a password: only the password is left to type
  useEffect(() => { if (!fill.n) return; form.setFieldValue("username", fill.name); document.getElementById("password")?.focus(); }, [fill]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form id="login" className={CARD} onSubmit={submits(form)}>
      <CardHead title="Username and Password">Use the username or the email of your account.</CardHead>
      <div className={MIDDLE}>
        <form.AppField name="username">{(field) => <field.TextField label="Username:" required placeholder="Your username or email" autoComplete="username" {...WIDE} />}</form.AppField>
        <form.AppField name="password">{(field) => <field.PasswordField label="Password:" required placeholder="Your password" autoComplete="current-password" {...WIDE} />}</form.AppField>
        <Line>Forgot your password? <button type="button" className={LINE_LINK + " cursor-pointer"} onClick={() => setReset(true)}>Reset it</button></Line>
      </div>
      <form.AppForm><form.SubscribeButton label="LOGIN" classname={CARD_BUTTON} /></form.AppForm>
      {reset && <ResetPassword onClose={() => setReset(false)} />}
    </form>
  );
}

function SignUpForm() {
  const A = useAuth();
  const form = useAppForm({
    defaultValues: { username: EMPTY, email: EMPTY, password: EMPTY },
    validators: { onChange: signUpSchema },
    onSubmit: ({ value }) => act({ loading: "Creating account...", error: "Failed to create account: ", success: "Account created successfully" }, async () => { const v = signUpSchema.parse(value); return answer(await A.signUp(v.username, v.email, v.password)); }),
  });
  return (
    <form id="sign-up" className={CARD} onSubmit={submits(form)}>
      <CardHead title="Username and Password">Choose the name that will be displayed on the list. Your email is only used to login and to reset your password.</CardHead>
      <div className={MIDDLE}>
        <form.AppField name="username">{(field) => <field.TextField label="Username:" required placeholder="Your name on the list" autoComplete="username" {...WIDE} />}</form.AppField>
        <form.AppField name="email">{(field) => <field.EmailField label="Email:" required placeholder="Your email address" {...WIDE} />}</form.AppField>
        <form.AppField name="password">{(field) => <field.PasswordField label="Password:" required placeholder="At least 8 characters" autoComplete="new-password" {...WIDE} />}</form.AppField>
      </div>
      <form.AppForm><form.SubscribeButton label="CREATE ACCOUNT" classname={CARD_BUTTON} /></form.AppForm>
    </form>
  );
}

const resetSchema = z.object({ email: emailRule });
function ResetPassword({ onClose }: { onClose: () => void }) {
  const A = useAuth();
  const form = useAppForm({
    defaultValues: { email: EMPTY },
    validators: { onChange: resetSchema },
    onSubmit: async ({ value }) => { const r = await act({ loading: "Sending reset link...", error: "Failed to send reset link: ", success: "If an account uses this email, a reset link has been sent to it" }, async () => answer(await A.resetPassword(resetSchema.parse(value).email))); if (r.ok) onClose(); },
  });
  return (
    <Dialog className={FORM_WINDOW} title="Reset password" sub="Enter the email of your account, and we will send you a link to choose a new password." onClose={onClose}>
      <FormWindow id="reset-password" form={form} label="Send reset link">
        <form.AppField name="email">{(field) => <field.EmailField label="Email:" labelNotes="If you never added an email to your account, please contact a staff member to be able to login again." required placeholder="Your email address" {...WIDE} />}</form.AppField>
      </FormWindow>
    </Dialog>
  );
}

// a first login with Google: the account still needs its username
const nameSchema = z.object({ username: usernameRule });
function ChooseUsername() {
  const A = useAuth();
  const google = A.user?.providerData.find((p) => p.providerId === "google.com");
  const form = useAppForm({
    defaultValues: { username: (google?.displayName || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20) || null },
    validators: { onChange: nameSchema },
    onSubmit: ({ value }) => act({ loading: "Creating account...", error: "Failed to create account: ", success: "Account created successfully" }, () => A.claim(nameSchema.parse(value).username).then(() => answer(""), (e) => answer(/taken/.test(String(e?.code)) ? "That username is taken" : "Something went wrong. Try again"))),
  });
  return (
    <form id="choose-username" className={cn(CARD, "w-full max-w-2xl mx-auto lg:min-h-0")} onSubmit={submits(form)}>
      <div className={MIDDLE}>
        <form.AppField name="username">{(field) => <field.TextField label="Username:" labelNotes="Note: You can only set your username once. After it has been set, you will have to contact a staff member to change it again." required placeholder="Your name on the list" {...WIDE} />}</form.AppField>
      </div>
      <div className="flex flex-col gap-2">
        <form.AppForm><form.SubscribeButton label="CREATE ACCOUNT" classname={CARD_BUTTON} /></form.AppForm>
        <Button type="button" variant="ghost" className={SMALL_BUTTON} onClick={async () => { await A.signOut(); A.login(); }}><DiscordIcon size={18} />Already have an account? Login with Discord</Button>
      </div>
    </form>
  );
}

const WAYS = { discord: "Discord", google: "Google", password: "Password" };
/** Google's G keeps its own colours, so it stands on white when the button is blue */
const G = ({ blue }: { blue?: boolean }) => (blue ? <span className="rounded-full bg-white p-0.5"><GoogleIcon size={16} /></span> : <GoogleIcon size={20} />);
const SMALL_BUTTON = "flex items-center justify-center gap-2 text-secondary-light hover:text-secondary-foreground px-4 py-1";

/** the card with Discord and Google, or with the account you last logged in with */
function OtherAccounts({ tab, onFill }: { tab: "in" | "up"; onFill: (name: string) => void }) {
  const A = useAuth(), [busy, setBusy] = useState(false), [other, setOther] = useState(false);
  const last = tab === "in" && !other ? readLast() : null;
  const google = async (login: () => Promise<void>) => {
    setBusy(true);
    try { await login(); } catch (e) { const c = String((e as { code?: string })?.code || ""); if (!/popup-closed|cancelled-popup/.test(c)) toast("Failed to login: " + (/popup-blocked/.test(c) ? "Your browser blocked the Google window" : "Something went wrong. Try again"), true); }
    setBusy(false);
  };
  const button = "flex items-center justify-center gap-3 text-base " + CARD_BUTTON, word = tab === "in" ? "LOGIN" : "SIGN UP";
  if (last) return (
    <div className={CARD}>
      <CardHead title="Welcome Back">This is the account you last logged in with.</CardHead>
      <div className={MIDDLE}>
        <div className="flex flex-col items-center gap-2">
          <Avatar name={last.name} className="size-24" />
          <p className="max-w-full truncate text-secondary-foreground text-lg font-semibold">{last.name}</p>
          <p className="text-secondary-light text-base">{last.how === "password" ? "Username and password" : WAYS[last.how]}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Button type="button" disabled={busy} className={button} onClick={() => (last.how === "password" ? onFill(last.name) : google(() => A.signBackIn(last)))}>
          {last.how === "discord" ? <DiscordIcon size={20} /> : last.how === "google" ? <G blue /> : <KeyRound className="w-5 h-5" />}SIGN BACK IN{last.how === "password" ? "" : " WITH " + WAYS[last.how].toUpperCase()}
        </Button>
        <Button type="button" variant="ghost" className={SMALL_BUTTON} onClick={() => setOther(true)}><Users className="w-4 h-4" />Use another account</Button>
      </div>
    </div>
  );
  return (
    <div className={CARD}>
      <CardHead title="Discord or Google">{tab === "in" ? "Login with an account that you already have. The first time you do this, your Timmylist account is created for you." : "Sign up with an account that you already have. After that, you login with it in one click."}</CardHead>
      <div className={MIDDLE}>
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-6"><DiscordIcon size={64} className="text-primary" /><GoogleIcon size={52} /></div>
          <p className="text-secondary-foreground text-lg font-semibold">No password needed</p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Button type="button" disabled={busy} className={button} onClick={A.login}><DiscordIcon size={20} />{word} WITH DISCORD</Button>
        <Button type="button" disabled={busy} variant="outline" className={cn(button, "text-secondary-foreground")} onClick={() => google(A.google)}><G />{word} WITH GOOGLE</Button>
      </div>
    </div>
  );
}

/** onDone: you are logged in and have a username */
export function LoginPage({ onDone }: { onDone: () => void }) {
  const A = useAuth(), [tab, setTab] = useState<"in" | "up">("in"), [fill, setFill] = useState({ n: 0, name: "" });
  useEffect(() => { if (A.user && A.profile) onDone(); }, [A.user, A.profile, onDone]);
  return (
    <div className="flex justify-center min-h-[calc(100dvh-16rem)] py-6">
      <div className="bg-background-dark clamp-[py-5-8-clamp] clamp-[px-6-20-clamp] rounded-xl shadow-lg w-full max-w-7xl backdrop-blur-md flex flex-col">
        <Logo className={cn("mx-auto w-auto", A.needsName && "mb-4")} style={{ height: "clamp(4rem, 11vh, 6.5rem)" }} />
        {A.needsName ? (
          <>
            <h1 className="text-center text-secondary-foreground font-bold" style={{ fontSize: "clamp(2rem, 6vw, 3.25rem)" }}>CHOOSE YOUR USERNAME</h1>
            <p className="text-center my-4 text-secondary-light text-base max-w-2xl mx-auto">Pick the name that will be displayed on the list.</p>
            <ChooseUsername />
          </>
        ) : (
          <>
            <h1 className="sr-only">{tab === "in" ? "Login" : "Sign up"}</h1>
            <p className="text-center my-4 text-secondary-light text-base max-w-2xl mx-auto">{tab === "in" ? "Login to submit records, join a clan and customize your profile." : "Create an account to submit records, join a clan and customize your profile."}</p>
            <Tabs className="mx-auto mb-5 w-full max-w-2xl" size="lg" tabs={[{ value: "in", label: "Login" }, { value: "up", label: "Sign up" }]} value={tab} onChange={setTab} />
            <div className="grid lg:grid-cols-2 gap-5 items-stretch flex-1">
              <OtherAccounts tab={tab} onFill={(name) => setFill((f) => ({ n: f.n + 1, name }))} />
              {tab === "in" ? <LoginForm fill={fill} /> : <SignUpForm />}
            </div>
            {tab === "up" && <p className="mt-5 text-center text-secondary-foreground">By creating an account, you agree to the <Link to="/terms" target="_blank" className={LINE_LINK}>Terms</Link> and the <Link to="/privacy" target="_blank" className={LINE_LINK}>Privacy Policy</Link>.</p>}
          </>
        )}
      </div>
    </div>
  );
}
