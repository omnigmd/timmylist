// API keys (Settings > Developer Settings, like AREDL's): "tml_<who and until when>.<signature>". The server signs them with a secret made
// from its own database key, so nothing has to be stored; "revoke all API Keys" writes the time, and older keys stop working.
// A key only opens the read-only "@me" pages of /api/v2 (your profile, submissions and notifications), never the staff panel.
const enc = new TextEncoder(), dec = new TextDecoder();
const to = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const from = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function secret(sa) {
  const raw = await crypto.subtle.digest("SHA-256", enc.encode("timmylist api keys v1\n" + sa.private_key));
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
export const MAX_MINUTES = 525600; // one year, like AREDL
export async function makeKey(sa, uid, minutes) {
  const now = Date.now(), exp = now + Math.max(1, Math.min(MAX_MINUTES, Math.floor(Number(minutes)))) * 60000;
  const body = to(enc.encode(JSON.stringify({ u: uid, i: now, e: exp }))), sig = await crypto.subtle.sign("HMAC", await secret(sa), enc.encode(body));
  return { key: "tml_" + body + "." + to(sig), exp };
}
/** { uid, made } of a key that is genuine and hasn't run out, else null (whether it was revoked is checked by the caller) */
export async function readKey(sa, key) {
  const m = /^tml_([A-Za-z0-9_-]{20,400})\.([A-Za-z0-9_-]{43})$/.exec(String(key || "")); if (!m) return null;
  try {
    if (!(await crypto.subtle.verify("HMAC", await secret(sa), from(m[2]), enc.encode(m[1])))) return null;
    const p = JSON.parse(dec.decode(from(m[1])));
    return p && p.u && p.e > Date.now() ? { uid: String(p.u), made: Number(p.i) || 0 } : null;
  } catch (e) { return null; }
}
