// The Timmylist bot's record posts, laid out like AREDL Manager's (submission_accept / submission_denied): a public post in the
// records channel and a detailed one in the staff archive channel. Both channels are picked with the bot's /settings command.
const SITE = "https://www.timmylist.org";
export const COLORS = { ok: 0x8fce00, no: 0xcc0000, blue: 0x3478f6, red: 0xff0000, green: 0x00ff00 };
export const md = (s) => String(s == null ? "" : s).replace(/([\\*_~`|>\[\]#])/g, "\\$1").replace(/@/g, "@\u200b");
const clip = (s, n) => { s = String(s == null ? "" : s); return s.length > n ? s.slice(0, n - 1) + "\u2026" : s; };
const link = (u) => (/^https?:\/\/\S+$/.test(String(u || "")) ? String(u) : /^#\//.test(String(u || "")) ? SITE + "/classic" + u : "");
const orNone = (s) => clip(md(s), 1000) || "None";
// a denial is stored as "[Reason] note"
const reason = (r) => { const m = /^\[([^\]]{1,60})\]\s*([\s\S]*)$/.exec(String(r || "")); return m ? m[1] + (m[2] ? "\n" + m[2] : "") : String(r || ""); };
const WIDE = "\u2800".repeat(43); // AREDL pads the description so every post is the same width

// o = { s: "accepted" | "declined", level: { name, position }, player, did, by, byDid, dev, cid, video, raw, mod, userNotes, notes, privateNotes }
export function recordPosts(o) {
  const ok = o.s === "accepted", color = ok ? COLORS.ok : COLORS.no;
  const title = clip((ok ? ":white_check_mark:" : ":x:") + " [" + (o.level.position ? "#" + o.level.position : "Pending") + "] " + md(o.level.name || "Unknown level"), 250);
  const video = link(o.video), notes = reason(o.notes), dev = md(o.dev || "PC"), who = (n, d) => (d ? "<@" + d + ">" : md(n) || "Unknown");
  const pub = { title, color, description: (ok ? "Accepted" : "Denied") + WIDE, fields: [{ name: "Record holder", value: md(o.player) || "Unknown", inline: true }, { name: "Device", value: dev, inline: true }] };
  if (notes) pub.fields.push({ name: "Notes", value: orNone(notes) });
  const staff = { title, color, timestamp: new Date(o.ts || Date.now()).toISOString(), fields: [
    { name: "Record submitted by", value: who(o.player, o.did) },
    { name: ok ? "Record accepted by" : "Record rejected by", value: who(o.by, o.byDid) },
    { name: "Device", value: dev, inline: true },
    { name: "Custom copy ID", value: orNone(o.cid), inline: true },
    { name: "Completion link", value: clip(video, 1000) || "None" },
    { name: "Raw link", value: clip(link(o.raw), 1000) || "None" },
    { name: "Mod menu", value: orNone(o.mod) },
    { name: "User notes", value: orNone(o.userNotes) },
    { name: "Reviewer notes", value: orNone(notes) },
    { name: "Private Reviewer Notes", value: orNone(o.privateNotes) },
    { name: "Link", value: "[Open submissions](" + SITE + "/staff)" },
  ] };
  return {
    pub: Object.assign({ embeds: [pub], allowed_mentions: { parse: [], users: o.did ? [o.did] : [] } }, o.did ? { content: "<@" + o.did + ">" } : {}),
    video: video ? { content: video, allowed_mentions: { parse: [] } } : null,
    staff: { embeds: [staff], allowed_mentions: { parse: [] } },
  };
}
