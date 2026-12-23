import { useEffect, useMemo, useState } from "react";
import { MenuSelect } from "../components/Menu";
import { Picker } from "../components/Picker";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ExternalLink } from "lucide-react";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { useAuth } from "../lib/auth";
import { LevelRow, Tabs, fmtDate } from "../components/aredl";
import { LoginDialog } from "../components/LoginDialog";

// AREDL's record submission page: the form and your previous submissions on the left, the main rules on the right.
export const Route = createFileRoute("/submissions")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Record Submissions" }] }),
  component: Submissions,
});

const MODS = ["None", "Mega Hack v9", "Mega Hack v8", "Mega Hack v7", "Mega Hack v6", "QOLMod", "Eclipse", "iCreate", "Prism Menu", "GDHM", "GDH", "Other (specify in notes)"];
const FIELD = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semi-light transition-colors placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content";
const SELECT = clsx(FIELD, "appearance-none pr-10 cursor-pointer text-secondary-foreground");
type Item = { id: string; lvl: number; ln?: string; v?: string; s: string; r?: string; ts?: number; n?: string };

// AREDL's select fields: a field that opens a menu of radio items
const SELECT_FIELD = "flex items-center w-full max-w-full rounded-md bg-background-light p-4 text-lg ring-offset-background cursor-pointer hover:bg-background-semilight transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 text-secondary-light";
function Select({ id, value, onChange, label, required, options, placeholder, long }: { id: string; value: string; onChange: (v: string) => void; label: string; required?: boolean; options: { value: string; label: string }[]; placeholder: string; long?: boolean }) {
  return (
    <div className="flex flex-col">
      <label className={required ? "required" : ""} htmlFor={id}>{label}</label>
      <MenuSelect id={id} value={value} onChange={onChange} options={options} placeholder={placeholder} fieldClass={SELECT_FIELD} panelClass={long ? "max-h-80 overflow-y-auto!" : undefined} />
    </div>
  );
}

// AREDL's level field: a box showing the chosen level that opens the "Select Level" window
function LevelField({ value, options, onChange }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.value === value);
  return (
    <div className="flex flex-col">
      <label className="required" htmlFor="level">Level</label>
      <div id="level" role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); } }}
        className={clsx("flex items-center w-full max-w-full rounded-md bg-background-light p-4 text-lg ring-offset-background cursor-pointer hover:bg-background-semilight transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50", cur ? "text-secondary-foreground" : "text-secondary-light")}>
        <p className="text-ellipsis text-nowrap overflow-clip w-11/12">{cur ? cur.label : "Select a level"}</p>
        <ChevronDown aria-hidden="true" className="min-h-5 min-w-5 max-h-5 max-w-5 transition-all text-primary" />
      </div>
      {open && <Picker title="Select Level" head="Level" value={value} items={options.map((o) => ({ key: o.value, label: o.label }))} onClose={() => setOpen(false)} onSave={(v) => { onChange(v); setOpen(false); }} />}
    </div>
  );
}

function Submissions() {
  const levels = Route.useLoaderData();
  const A = useAuth();
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [lvl, setLvl] = useState(""); const [video, setVideo] = useState(""); const [dev, setDev] = useState(""); const [mod, setMod] = useState("");
  const [cid, setCid] = useState(""); const [raw, setRaw] = useState(""); const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<{ t: string; ok?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [queue, setQueue] = useState<number | null>(null);
  const [open, setOpen] = useState<{ ok: boolean; why: string }>({ ok: true, why: "" });
  const [mine, setMine] = useState<Item[] | null>(null);
  const [fl, setFl] = useState(""); const [fs, setFs] = useState("");
  const [login, setLogin] = useState(false);
  const list = levels.filter((l) => !!l.platformer === (mode === "platformer"));
  const lv = (id: string | number) => levels.find((l) => String(l.id) === String(id));

  useEffect(() => {
    fetch("/api/social", { method: "POST", body: JSON.stringify({ a: "queueCount" }) }).then((r) => r.json()).then((j) => j?.ok && setQueue(j.n)).catch(() => {});
    fetch("/api/social", { method: "POST", body: JSON.stringify({ a: "subOpen" }) }).then((r) => r.json()).then((j) => j?.ok && setOpen({ ok: j.open !== false, why: j.why || "" })).catch(() => {});
  }, []);
  const loadMine = () => { if (A.user && A.profile) A.call<{ items: Item[] }>("myRecords", {}).then((j) => setMine(j.items || []), () => setMine([])); };
  useEffect(loadMine, [A.user, A.profile]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null);
    if (!A.user || !A.profile) { setLogin(true); return; }
    if (!open.ok) { setMsg({ t: "Submissions are closed right now." + (open.why ? " " + open.why : "") }); return; }
    if (!lvl) { setMsg({ t: "Select a level." }); return; }
    if (!/^https?:\/\/\S{3,}$/.test(video)) { setMsg({ t: "Enter a valid completion link." }); return; }
    if (!dev) { setMsg({ t: "Select a device." }); return; }
    if (!mod) { setMsg({ t: "Select a mod menu." }); return; }
    if (raw && !/^https?:\/\//.test(raw)) { setMsg({ t: "Raw footage must be a link." }); return; }
    setBusy(true);
    try {
      const F = await import("firebase/firestore");
      const base = { lvl: Number(lvl), user: A.profile.username, video, ts: Date.now(), uid: A.user.uid, by: A.profile.username };
      const full = { ...base, dev, mod, cid: cid.replace(/\D/g, ""), raw, notes: notes.slice(0, 300) };
      // same as the classic site: send the extra details, and the plain submission if the database refuses them
      await F.addDoc(F.collection(A.db!, "pending"), full).catch(() => F.addDoc(F.collection(A.db!, "pending"), base));
      setMsg({ t: "Submitted! The list team will review it.", ok: true });
      setLvl(""); setVideo(""); setDev(""); setMod(""); setCid(""); setRaw(""); setNotes("");
      setTimeout(loadMine, 800);
    } catch { setMsg({ t: "Couldn't send it. Try again later." }); }
    setBusy(false);
  };

  const shown = useMemo(() => (mine || []).filter((i) => (!fl || String(i.lvl) === fl) && (!fs || (fs === "pending" ? i.s === "pending" : fs === "accepted" ? i.s === "accepted" : i.s === "declined"))), [mine, fl, fs]);
  return (
    <div className="flex flex-col lg:flex-row gap-3">
      <div className="w-full lg:w-7/12 lg:h-[calc(100vh-150px)] bg-background-dark rounded-xl py-2">
        <div className="scroll-area h-full px-3">
          <div className="h-full items-center flex flex-col mx-3 pt-[clamp(1rem,-1.5rem+6.25vw,3.5rem)]">
            <h1 className="text-3xl font-bold text-secondary-foreground">RECORD SUBMISSION</h1>
            <p className="text-center text-secondary-light py-2">{queue == null ? "\u00a0" : "There are currently " + queue + " submissions in the queue."}</p>
            {!open.ok && <p className="text-center text-destructive-light">Submissions are closed right now.{open.why ? " " + open.why : ""}</p>}
            <div className="my-2 w-5/6"><Tabs size="lg" tabs={[{ value: "classic", label: "Classic" }, { value: "platformer", label: "Platformer" }]} value={mode} onChange={(m) => { setMode(m); setLvl(""); }} /></div>
            <form className="w-full flex flex-col gap-3 items-center justify-center p-6" onSubmit={submit}>
              <div className="flex w-full gap-3 justify-center flex-wrap">
                <LevelField value={lvl} onChange={setLvl} options={list.map((l) => ({ value: String(l.id), label: (l.position ? "#" + l.position + " " : "Pending - ") + l.name }))} />
                <div className="flex flex-col"><label className="required" htmlFor="video_url">Completion Link</label><input id="video_url" type="url" className={clsx(FIELD, "max-w-md")} placeholder="Video link to your completion" value={video} onChange={(e) => setVideo(e.target.value)} required /></div>
                <Select id="mobile" label="Device" required value={dev} onChange={setDev} placeholder="Select a device" options={[{ value: "PC", label: "PC" }, { value: "Mobile", label: "Mobile" }]} />
                <Select id="mod_menu" label="Mod Menu" required value={mod} onChange={setMod} placeholder="Select a mod menu" long options={MODS.map((m) => ({ value: m, label: m }))} />
              </div>
              <div className="w-full justify-center flex flex-wrap gap-3">
                <div className="flex flex-col"><label htmlFor="custom_copy_id">Custom ID</label><input id="custom_copy_id" inputMode="numeric" className={clsx(FIELD, "max-w-lg")} placeholder="ID of the level copy used" value={cid} onChange={(e) => setCid(e.target.value)} /></div>
                <div className="flex flex-col"><label htmlFor="raw_url">Raw Footage</label><input id="raw_url" type="url" className={clsx(FIELD, "max-w-md")} placeholder="Link to your raw footage" value={raw} onChange={(e) => setRaw(e.target.value)} /></div>
                <div className="flex flex-col"><label htmlFor="user_notes">Additional Notes</label><input id="user_notes" maxLength={300} className={clsx(FIELD, "max-w-lg")} placeholder="Anything you'd like the staff to know" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
              </div>
              <p className="text-center text-secondary-foreground">By submitting this record, you acknowledge that it follows the <Link to="/guidelines" className="text-primary font-bold hover:underline transition-colors">submission guidelines</Link>.</p>
              {msg && <p className={clsx("text-center", msg.ok ? "text-confirm-light" : "text-destructive-light")} role="status">{msg.t}</p>}
              <button type="submit" disabled={busy} className="cursor-pointer items-center whitespace-nowrap rounded-md font-medium transition-all hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 flex justify-center disabled:cursor-not-allowed disabled:opacity-50 clamp-[text-sm-2xl-clamp] p-6 w-1/2"><p>{!A.user ? "Log in to submit" : busy ? "Sending..." : "Submit Record"}</p></button>
            </form>
            <div className="w-full">
              <h2>Previous Submissions</h2>
              {!A.user ? (
                <p className="text-secondary-light p-2">Log in to see your submissions.</p>
              ) : (
                <div className="w-full mt-1">
                  <div className="flex p-2 flex-col gap-2 items-start lg:flex-row lg:justify-between lg:items-end">
                    <div className="flex gap-2">
                      <Select id="f_level" label="Level" value={fl} onChange={setFl} placeholder="All" long options={[{ value: "", label: "All" }, ...levels.map((l) => ({ value: String(l.id), label: l.name }))]} />
                      <Select id="f_status" label="Status" value={fs} onChange={setFs} placeholder="All" options={[{ value: "", label: "All" }, { value: "pending", label: "Pending" }, { value: "accepted", label: "Accepted" }, { value: "declined", label: "Denied" }]} />
                    </div>
                  </div>
                  {mine == null ? <p className="text-secondary-light p-2">Loading...</p> : shown.length ? shown.map((i) => { const l = lv(i.lvl); return (
                    <div key={i.id} className="relative">
                      <LevelRow id={i.lvl} position={l?.position ?? null} name={l?.name || i.ln || "A level that is no longer on the list"} sub={i.v ? "" : ""} thumb={l?.thumbnail} />
                      <div className="absolute right-[clamp(0.25rem,-1.498rem+4.37vw,2rem)] top-1/2 -translate-y-1/2 flex items-center gap-[clamp(0.5rem,-1rem+3.75vw,2rem)] pointer-events-none">
                        <div className={clsx("px-[clamp(0.25rem,-0.498rem+1.87vw,1rem)] py-1 backdrop-brightness-50 text-shadow-3 uppercase w-fit text-[clamp(0.5rem,-0.124rem+1.56vw,1.125rem)] rounded-lg font-semibold border text-secondary-foreground saturate-250", i.s === "declined" ? "bg-destructive-transparent border-destructive" : i.s === "accepted" ? "bg-confirm-transparent border-confirm" : "bg-pending-transparent border-pending")}><p className="text-shadow-3">{i.s === "declined" ? "Denied" : i.s === "accepted" ? "Accepted" : "Pending"}</p></div>
                        {i.ts ? <div className="flex flex-col justify-center text-right text-[clamp(0.5rem,-0.248rem+1.87vw,1.25rem)] font-medium text-shadow-3"><p className="text-[clamp(0.5rem,1.25vw,1rem)] font-thin text-nowrap">Last updated on:</p>{fmtDate(new Date(i.ts).toISOString())}</div> : null}
                      </div>
                    </div>
                  ); }) : <p className="text-secondary-light p-2">No submissions yet.</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="w-full lg:w-5/12 lg:h-[calc(100vh-150px)] bg-background-dark rounded-xl flex flex-col py-9 px-8">
        <div className="relative flex min-h-0 flex-col overflow-hidden pr-6">
        <div className="scroll-area min-h-0 flex-1 px-3 w-full">
          <div className="flex justify-center items-center gap-x-2 w-fit clamp-[text-xl-3xl-clamp] border-b border-secondary-foreground pb-3 group cursor-pointer">
            <h1 className="clamp-[text-xl-3xl-clamp] leading-none"><Link to="/guidelines" className="text-white group-hover:text-primary transition-colors">Submission Guidelines</Link></h1>
            <ExternalLink size={30} className="text-white group-hover:text-primary transition-colors" />
          </div>
          <div className="text-lg leading-relaxed text-justify space-y-3">
            <p className="py-2 font-semibold text-x1"></p>
            <h3 className="text-[1.1rem] pt-0 pb-[0.2rem]">We <strong>highly</strong> recommend you <Link to="/guidelines" className="font-bold underline text-primary transition-colors">read the full guidelines here</Link>, but these are the main things you need to know.</h3>
            <ul className="list-disc pl-5 space-y-2">
              <li>Your completion video must show the whole run, from the start of the attempt to 100%.</li>
              <li>Upload the video to YouTube or another video site, and keep it online after your record is accepted.</li>
              <li>Your record must be on the official copy of the level, using the level ID shown on the list.</li>
              <li>Your record must show the end screen with the attempt count.</li>
              <li>Hacks such as noclip, speedhack, macros or bots are not allowed.</li>
              <li>You may not use skips that make a section of the level significantly easier.</li>
              <li>You get a notification when the list team accepts or declines your record.</li>
            </ul>
          </div>
        </div>
        </div>
      </div>
      {login && <LoginDialog onClose={() => setLogin(false)} />}
    </div>
  );
}
