// After `vite build`: put the built site at the top of the repo, where Cloudflare Pages serves it from.
//  - The first time, the old single-page site (index.html with the list data inside) is kept as /classic,
//    because the API and the link previews read the list data from it and unbuilt pages still open there.
//  - Links every stylesheet into index.html (the SPA shell is prerendered without them).
import fs from "node:fs";
import path from "node:path";

const app = path.resolve(import.meta.dirname, "..");
const root = path.resolve(app, "..");
const out = path.join(app, "dist", "client");

let shell = fs.readFileSync(path.join(out, "index.html"), "utf8");
const css = fs.readdirSync(path.join(out, "_app")).filter((f) => f.endsWith(".css"));
const links = css.map((f) => `<link rel="stylesheet" href="/_app/${f}"/>`).join("");
if (!shell.includes(css[0] || "@none@")) shell = shell.replace("</head>", links + "</head>");
// AREDL's own compiled stylesheet goes last, so its classes look exactly as on aredl.net
const v = fs.statSync(path.join(out, "aredl.css")).mtimeMs | 0;
shell = shell.replace(/<link rel="stylesheet" href="\/aredl\.css[^>]*>/g, "").replace("</head>", `<link rel="stylesheet" href="/aredl.css?v=${v}"/></head>`);
fs.writeFileSync(path.join(out, "index.html"), shell);

const oldIndex = path.join(root, "index.html"), classic = path.join(root, "classic.html");
if (fs.existsSync(oldIndex) && fs.readFileSync(oldIndex, "utf8").includes('<script id="state"')) fs.copyFileSync(oldIndex, classic);
if (!fs.existsSync(classic)) throw new Error("classic.html is missing: the list data would be lost");

// Keep the files of the last few builds, so a tab that was open during an update keeps working (and stays logged in)
// instead of asking for files that are gone. builds.json says which build each file belongs to.
const dir = path.join(root, "_app"), log = path.join(app, "builds.json"), KEEP = 6;
const now = fs.readdirSync(path.join(out, "_app"));
let builds = fs.existsSync(log) ? JSON.parse(fs.readFileSync(log, "utf8")) : fs.existsSync(dir) ? [fs.readdirSync(dir)] : [];
builds = [now, ...builds.filter((b) => b.join() !== now.join())].slice(0, KEEP);
const keep = new Set(builds.flat());
if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (!keep.has(f)) fs.rmSync(path.join(dir, f), { recursive: true, force: true });
fs.cpSync(out, root, { recursive: true });
fs.writeFileSync(log, JSON.stringify(builds));
console.log("site written to", root, "(" + css.length + " stylesheet" + (css.length === 1 ? "" : "s") + ")");
