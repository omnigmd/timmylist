// Turns the guideline texts (guidelines/<List>/*.md, one card per file) into the two files the site loads, like AREDL's:
// /guideline_files/<List>/data.json (all cards) and /guideline_files/<List>/Submission_Page.md (the short list on /submissions).
import fs from "node:fs";
import path from "node:path";

const app = path.resolve(import.meta.dirname, "..");
for (const list of ["Classic", "Platformer"]) {
  const from = path.join(app, "..", "guidelines", list), to = path.join(app, "public", "guideline_files", list);
  const cards = fs.readdirSync(from).filter((f) => /^\d+-.*\.md$/.test(f)).sort().map((f) => fs.readFileSync(path.join(from, f), "utf8"));
  fs.mkdirSync(to, { recursive: true });
  fs.writeFileSync(path.join(to, "data.json"), JSON.stringify(cards));
  fs.copyFileSync(path.join(from, "Submission_Page.md"), path.join(to, "Submission_Page.md"));
}
