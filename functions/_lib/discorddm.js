// Discord DMs from the Timmylist bot (secret: DISCORD_BOT_TOKEN). Discord only delivers a bot's DM when the bot and the player share
// a server and the player allows DMs there; otherwise it answers 403 (50007), which is reported here as "closed".
const API = "https://discord.com/api/v10", SITE = "https://www.timmylist.org";
const md = (s) => String(s == null ? "" : s).replace(/([\\*_~`|>\[\]])/g, "\\$1").replace(/@/g, "@\u200b");

export async function call(token, path, method, body, reason) {
  for (let i = 0; i < 2; i++) {
    const r = await fetch(API + path, { method: method || "GET", headers: Object.assign({ authorization: "Bot " + token }, body ? { "content-type": "application/json" } : {}, reason ? { "x-audit-log-reason": encodeURIComponent(reason).slice(0, 500) } : {}), body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 429 && !i && Number(j.retry_after) <= 5) { await new Promise((k) => setTimeout(k, Number(j.retry_after) * 1000 + 100)); continue; }
    return { ok: r.ok, status: r.status, j };
  }
}
// "sent" | "closed" (no shared server, or DMs off) | "error-<status>"
export async function sendDm(token, discordId, message) {
  const c = await call(token, "/users/@me/channels", "POST", { recipient_id: String(discordId) });
  if (!c.ok || !c.j.id) return c.j.code === 50007 ? "closed" : "error-" + c.status;
  const m = await call(token, "/channels/" + c.j.id + "/messages", "POST", message);
  return m.ok ? "sent" : m.status === 403 ? "closed" : "error-" + m.status;
}
// the DM a player gets when their record is accepted or denied. rec.r can start with the denial reason: "[Reason] note"
export function recordMessage(rec) {
  const ok = rec.s === "accepted", lvl = md(rec.ln || "a level"), m = /^\[([^\]]{1,60})\]\s*([\s\S]*)$/.exec(rec.r || ""), fields = [];
  if (!ok && m) fields.push({ name: "Denial reason", value: md(m[1]), inline: true });
  const note = m ? m[2] : rec.r; if (!ok && note) fields.push({ name: "Reviewer notes", value: md(note).slice(0, 1000) });
  return {
    embeds: [{
      title: ok ? "Record accepted" : "Record denied", color: ok ? 0x4f994d : 0xc92638,
      description: "Your record on **" + lvl + "** has been " + (ok ? "accepted. Congratulations!" : "denied."),
      fields, footer: { text: "The Timmylist" }, timestamp: new Date(rec.ts || Date.now()).toISOString(),
    }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label: "View my submissions", url: SITE + "/submissions" }] }],
    allowed_mentions: { parse: [] },
  };
}
// is the bot ready, and which of its servers is this person in? (sends nothing)
export async function dmStatus(token, discordId) {
  if (!token) return { token: false };
  const me = await call(token, "/users/@me"), g = me.ok ? await call(token, "/users/@me/guilds") : { ok: false, j: [] }, servers = [];
  for (const x of (g.ok ? g.j : []).slice(0, 10)) { const r = discordId ? await call(token, "/guilds/" + x.id + "/members/" + discordId) : { ok: false }; servers.push({ name: x.name, member: r.ok }); }
  return { token: true, works: me.ok, bot: me.ok ? me.j.username : "", botId: me.ok ? me.j.id : "", servers };
}
// change the bot's profile: { username?, avatar?, banner? } (pictures as png bytes)
const dataUrl = (bytes) => { let s = ""; const b = new Uint8Array(bytes); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return "data:image/png;base64," + btoa(s); };
export async function setBotProfile(token, p) {
  const o = {}; if (p.username) o.username = p.username; if (p.avatar) o.avatar = dataUrl(p.avatar); if (p.banner) o.banner = dataUrl(p.banner);
  const r = await call(token, "/users/@me", "PATCH", o), cdn = (k, h) => (h ? "https://cdn.discordapp.com/" + k + "/" + r.j.id + "/" + h + ".png?size=1024" : "");
  return r.ok ? { ok: true, bot: r.j.username, avatar: cdn("avatars", r.j.avatar), banner: cdn("banners", r.j.banner) } : { ok: false, status: r.status, message: String(r.j.message || "").slice(0, 200), errors: JSON.stringify(r.j.errors || {}).slice(0, 300) };
}
