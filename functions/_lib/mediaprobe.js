// AREDL's "Exif Checker" (Submissions Review > Tools) for the Timmylist. AREDL runs exiftool and ffprobe on its server; a Cloudflare
// Function can't, so this reads the file's own headers with range requests: MP4 / MOV (boxes) and MKV / WebM (EBML).
// Result has AREDL's shape: { exif: { data: [ {...} ] }, ffprobe: { data: { streams: [ ... ] } } }
const BLOCK = 128 * 1024, MAX_BLOCKS = 34;
const txt = (b) => new TextDecoder("utf-8").decode(b).replace(/\0+$/g, "").trim();
const fail = (m) => Object.assign(new Error(m), { probe: true });

// share links -> the file itself
export function directUrl(u) {
  let x; try { x = new URL(u); } catch (e) { return ""; }
  if (x.protocol !== "https:" && x.protocol !== "http:") return "";
  const h = x.hostname.toLowerCase();
  if (!/\.[a-z]{2,}$/.test(h) || /(^|\.)(localhost|local|internal|localdomain)$/.test(h) || x.username || x.password || (x.port && x.port !== "443" && x.port !== "80")) return "";
  const gd = /^(?:drive|docs)\.google\.com$/.test(h) && (/\/d\/([\w-]{10,})/.exec(x.pathname) || [, x.searchParams.get("id")])[1];
  if (gd) return "https://drive.usercontent.google.com/download?id=" + encodeURIComponent(gd) + "&export=download&confirm=t";
  if (/(^|\.)dropbox\.com$/.test(h)) { x.searchParams.delete("dl"); x.searchParams.set("raw", "1"); return x.href; }
  return x.href;
}

function reader(url) {
  const blocks = new Map(); let n = 0; const R = { size: 0, type: "" };
  async function block(i) {
    if (blocks.has(i)) return blocks.get(i);
    if (++n > MAX_BLOCKS) throw fail("The file is laid out in a way this tool can't read.");
    const a = i * BLOCK, r = await fetch(url, { headers: { range: "bytes=" + a + "-" + (a + BLOCK - 1) }, redirect: "follow" });
    if (r.status === 416) { blocks.set(i, new Uint8Array(0)); return blocks.get(i); }
    if (!r.ok) throw fail("The link answered with an error (" + r.status + ").");
    const ct = r.headers.get("content-type") || "";
    if (/text\/html/i.test(ct)) { try { await r.body.cancel(); } catch (e) {} throw fail("The link opens a web page, not a video file. Use a direct download link."); }
    const cr = /\/(\d+)\s*$/.exec(r.headers.get("content-range") || "");
    R.type = R.type || ct; if (cr) R.size = Number(cr[1]); else if (!R.size) R.size = Number(r.headers.get("content-length")) || 0;
    if (r.status === 200 && i > 0) { try { await r.body.cancel(); } catch (e) {} throw fail("The host doesn't allow reading parts of the file."); }
    // read one block only, also when the host ignores the range
    const out = new Uint8Array(BLOCK), rd = r.body.getReader(); let p = 0;
    while (p < BLOCK) { const { done, value } = await rd.read(); if (done) break; const k = Math.min(value.length, BLOCK - p); out.set(value.subarray(0, k), p); p += k; }
    try { await rd.cancel(); } catch (e) {}
    blocks.set(i, out.subarray(0, p)); return blocks.get(i);
  }
  R.read = async (off, len) => {
    const out = new Uint8Array(len); let p = 0;
    while (p < len) { const i = Math.floor((off + p) / BLOCK), b = await block(i), s = (off + p) - i * BLOCK; if (s >= b.length) break; const k = Math.min(b.length - s, len - p); out.set(b.subarray(s, s + k), p); p += k; }
    return out.subarray(0, p);
  };
  return R;
}
const u32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const u16 = (b, o) => (b[o] << 8) | b[o + 1];
const u64 = (b, o) => u32(b, o) * 4294967296 + u32(b, o + 4);
const s4 = (b, o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
const mdate = (t) => (t ? new Date((t - 2082844800) * 1000).toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC") : "0000:00:00 00:00:00");
const dur = (s) => { s = Math.max(0, s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return s < 60 ? s.toFixed(2) + " s" : h + ":" + String(m).padStart(2, "0") + ":" + String(Math.round(x)).padStart(2, "0"); };
const mb = (n) => (n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GB" : n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " kB");
const CODEC = { avc1: "h264", avc3: "h264", hvc1: "hevc", hev1: "hevc", av01: "av1", vp09: "vp9", vp08: "vp8", mp4v: "mpeg4", mp4a: "aac", Opus: "opus", fLaC: "flac", alac: "alac", "ac-3": "ac3", "ec-3": "eac3", ".mp3": "mp3" };

async function* boxes(R, from, to) {
  let o = from, guard = 0;
  while (o + 8 <= to && ++guard < 400) {
    const h = await R.read(o, 16); if (h.length < 8) return;
    let size = u32(h, 0), head = 8; const type = s4(h, 4);
    if (size === 1 && h.length >= 16) { size = u64(h, 8); head = 16; } else if (size === 0) size = to - o;
    if (size < head) return;
    yield { type, at: o, body: o + head, end: Math.min(o + size, to), size };
    o += size;
  }
}
async function mp4(R, first) {
  const x = { FileType: "MP4", MIMEType: "video/mp4" }, streams = [], end = R.size || Number.MAX_SAFE_INTEGER; let moov = null, mdat = 0;
  for await (const b of boxes(R, 0, end)) {
    if (b.type === "ftyp") { const d = await R.read(b.body, Math.min(64, b.end - b.body)); x.MajorBrand = s4(d, 0).trim(); if (x.MajorBrand === "qt") { x.FileType = "MOV"; x.MIMEType = "video/quicktime"; } x.MinorVersion = String(u32(d, 4)); const c = []; for (let i = 8; i + 4 <= d.length; i += 4) c.push(s4(d, i).trim()); x.CompatibleBrands = c; }
    else if (b.type === "mdat") { mdat += b.end - b.body; x.MediaDataOffset = b.body; }
    else if (b.type === "moov") { moov = b; if (mdat) break; }
  }
  if (!moov) throw fail("No video header was found. The file may be cut off or still uploading.");
  let ts = 0;
  for await (const b of boxes(R, moov.body, moov.end)) {
    if (b.type === "mvhd") { const d = await R.read(b.body, 36), v1 = d[0] === 1; x.CreateDate = mdate(v1 ? u64(d, 4) : u32(d, 4)); x.ModifyDate = mdate(v1 ? u64(d, 12) : u32(d, 8)); ts = u32(d, v1 ? 20 : 12); x.TimeScale = ts; x._d = (v1 ? u64(d, 24) : u32(d, 16)) / (ts || 1); x.Duration = dur(x._d); }
    else if (b.type === "trak" && streams.length < 12) streams.push(await trak(R, b, streams.length));
    else if (b.type === "udta" || b.type === "meta") await tags(R, b, x, 0);
  }
  const v = streams.find((s) => s.codec_type === "video");
  if (v) { x.ImageWidth = v.width; x.ImageHeight = v.height; if (v._fps) x.VideoFrameRate = Number(v._fps.toFixed(3)); if (v.tags.encoder) x.CompressorName = v.tags.encoder; }
  if (mdat && isFinite(mdat)) { x.MediaDataSize = mb(mdat); if (x._d) x.AvgBitrate = (mdat * 8 / x._d / 1e6).toFixed(2) + " Mbps"; }
  delete x._d; streams.forEach((s) => delete s._fps);
  return { x, streams };
}
async function tags(R, box, x, depth) {
  if (depth > 3) return; let from = box.body; if (box.type === "meta") { const p = await R.read(box.body, 8); if (s4(p, 4) !== "hdlr") from += 4; }
  for await (const b of boxes(R, from, box.end)) {
    if (b.type === "meta" || b.type === "ilst") { await tags(R, b, x, depth + 1); continue; }
    const name = { "\u00a9too": "Encoder", "\u00a9nam": "Title", "\u00a9cmt": "Comment", "\u00a9day": "ContentCreateDate", "\u00a9swr": "Software", "\u00a9mak": "Make", "\u00a9mod": "Model", desc: "Description" }[b.type]; if (!name) continue;
    const d = await R.read(b.body, Math.min(300, b.end - b.body)); x[name] = s4(d, 4) === "data" ? txt(d.subarray(16)) : txt(d.subarray(4));
  }
}
async function trak(R, t, index) {
  const s = { index, codec_type: "unknown", tags: {} }; let mts = 0, md = 0, count = 0;
  const walk = async (box) => {
    for await (const b of boxes(R, box.body, box.end)) {
      if (b.type === "mdia" || b.type === "minf" || b.type === "stbl") await walk(b);
      else if (b.type === "mdhd") { const d = await R.read(b.body, 36), v1 = d[0] === 1; mts = u32(d, v1 ? 20 : 12); md = v1 ? u64(d, 24) : u32(d, 16); const l = u16(d, v1 ? 32 : 20); s.tags.creation_time = mdate(v1 ? u64(d, 4) : u32(d, 4)); s.tags.language = String.fromCharCode(((l >> 10) & 31) + 96, ((l >> 5) & 31) + 96, (l & 31) + 96); }
      else if (b.type === "hdlr") { const d = await R.read(b.body, Math.min(120, b.end - b.body)), k = s4(d, 8); if (k === "vide" || k === "soun") s.codec_type = k === "vide" ? "video" : "audio"; else if (s.codec_type === "unknown" && k !== "url " && k !== "alis") s.codec_type = "data"; if (box.type === "mdia") { let nm = d.subarray(24); if (nm.length && nm[0] === nm.length - 1) nm = nm.subarray(1); s.tags.handler_name = txt(nm); } }
      else if (b.type === "stsd") { const d = await R.read(b.body, Math.min(120, b.end - b.body)), f = s4(d, 12); s.codec_tag_string = f; s.codec_name = CODEC[f] || f.trim(); if (s.codec_type === "video") { s.width = u16(d, 40); s.height = u16(d, 42); const e = txt(d.subarray(59, 59 + Math.min(31, d[58]))); if (e) s.tags.encoder = e; } else if (s.codec_type === "audio") { s.channels = u16(d, 32); s.sample_rate = String(u16(d, 40)); } }
      else if (b.type === "stsz") { const d = await R.read(b.body, 12); count = u32(d, 8); }
    }
  };
  await walk(t);
  if (mts && md) { s.time_base = "1/" + mts; s.duration = (md / mts).toFixed(6); s.duration_ts = md; }
  if (count) { s.nb_frames = String(count); if (s.codec_type === "video" && md) { s._fps = count * mts / md; s.avg_frame_rate = count * mts + "/" + md; s.r_frame_rate = s.avg_frame_rate; } }
  return s;
}
function mkv(b, R) {
  const x = {}, streams = []; let scale = 1000000;
  const vint = (o, keep) => { const f = b[o]; let l = 1, m = 128; while (l <= 8 && !(f & m)) { l++; m >>= 1; } if (l > 8) return null; let v = keep ? f : f & (m - 1), all = !keep && v === m - 1; for (let i = 1; i < l; i++) { v = v * 256 + b[o + i]; if (b[o + i] !== 255) all = false; } return { v, l, unk: all }; };
  const num = (o, n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + b[o + i]; return v; };
  const flt = (o, n) => { const d = new DataView(b.buffer, b.byteOffset + o, n); return n === 8 ? d.getFloat64(0) : n === 4 ? d.getFloat32(0) : 0; };
  const walk = (o, end, t) => {
    while (o < end && o < b.length - 2) {
      const id = vint(o, true); if (!id) return; const sz = vint(o + id.l, false); if (!sz) return;
      const p = o + id.l + sz.l, e = sz.unk ? end : Math.min(p + sz.v, end), n = sz.v, whole = p + n <= b.length;
      switch (id.v) {
        case 0x1A45DFA3: case 0x18538067: case 0x1549A966: case 0x1654AE6B: walk(p, e, t); break;
        case 0x4282: x.DocType = txt(b.subarray(p, e)); break;
        case 0x2AD7B1: scale = num(p, n); break;
        case 0x4489: if (whole) x._d = flt(p, n); break;
        case 0x4D80: x.MuxingApp = txt(b.subarray(p, e)); break;
        case 0x5741: x.WritingApp = txt(b.subarray(p, e)); break;
        case 0x4461: if (whole) x.DateTimeOriginal = new Date(Date.UTC(2001, 0, 1) + (n === 8 ? Number(new DataView(b.buffer, b.byteOffset + p, 8).getBigInt64(0)) / 1e6 : 0)).toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC"); break;
        case 0xAE: { const s = { index: streams.length, codec_type: "unknown", tags: {} }; streams.push(s); walk(p, e, s); break; }
        case 0xE0: case 0xE1: if (t) walk(p, e, t); break;
        case 0x83: if (t) t.codec_type = { 1: "video", 2: "audio", 17: "subtitle" }[num(p, n)] || "data"; break;
        case 0x86: if (t) { const c = txt(b.subarray(p, e)); t.codec_tag_string = c; t.codec_name = c.replace(/^[VAS]_/, "").replace("MPEG4/ISO/AVC", "h264").replace("MPEGH/ISO/HEVC", "hevc").toLowerCase(); } break;
        case 0x536E: if (t) t.tags.title = txt(b.subarray(p, e)); break;
        case 0x22B59C: if (t) t.tags.language = txt(b.subarray(p, e)); break;
        case 0x23E383: if (t && num(p, n)) { t._ns = num(p, n); t.r_frame_rate = "1000000000/" + t._ns; } break;
        case 0xB0: if (t) t.width = num(p, n); break;
        case 0xBA: if (t) t.height = num(p, n); break;
        case 0x9F: if (t) t.channels = num(p, n); break;
        case 0xB5: if (t && whole) t.sample_rate = String(flt(p, n)); break;
        case 0x1F43B675: return;
      }
      if (sz.unk) return; o = p + n;
    }
  };
  walk(0, b.length, null);
  const wm = x.DocType === "webm", v = streams.find((s) => s.codec_type === "video"), y = { FileType: wm ? "WEBM" : "MKV", MIMEType: wm ? "video/webm" : "video/x-matroska" };
  if (x._d) { const s = x._d * scale / 1e9; y.Duration = dur(s); if (R.size) y.AvgBitrate = (R.size * 8 / s / 1e6).toFixed(2) + " Mbps"; } delete x._d; Object.assign(y, x);
  if (v) { y.ImageWidth = v.width; y.ImageHeight = v.height; if (v._ns) y.VideoFrameRate = Number((1e9 / v._ns).toFixed(3)); } streams.forEach((s) => delete s._ns);
  return { x: y, streams };
}
export async function probe(input) {
  const url = directUrl(input); if (!url) throw fail("Enter a public link to the file.");
  if (/(^|\.)(youtube\.com|youtu\.be|twitch\.tv|medal\.tv|streamable\.com)$/i.test(new URL(url).hostname)) throw fail("That site only streams the video. Use a direct download link to the raw file.");
  const R = reader(url), h = await R.read(0, BLOCK);
  if (h.length < 12) throw fail("The file is empty.");
  let r;
  if (u32(h, 0) === 0x1A45DFA3) r = mkv(await R.read(0, 4 * BLOCK), R);
  else if (/^(ftyp|moov|mdat|free|skip|wide)$/.test(s4(h, 4))) r = await mp4(R, h);
  else throw fail("Only MP4, MOV, MKV and WebM files can be read.");
  return { exif: { data: [r.x] }, ffprobe: { data: { streams: r.streams } } };
}
