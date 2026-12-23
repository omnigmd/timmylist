/*
  AREDL full dump - paste this into the DevTools console on https://aredl.net (any page) and press Enter.
  It takes about 5-15 minutes and then downloads one big file (aredl-dump-<date>.json, usually 50+ MB).

  What it collects (all public, read-only - it never clicks Save/Submit/Delete and never sends anything anywhere):
    1. pages   - every public page rendered at 1440px and 390px wide: the full HTML, and every element's
                 position, size and computed styles (fonts, colours, spacing, borders, shadows...), plus the
                 extra views behind tabs (leaderboard Countries/Clans, profile Created/Packs, Platformer...)
    2. css     - the full text of every stylesheet (Tailwind theme, colours, hover states, animations)
    3. js      - the source of every JavaScript file the site loads (all components and their exact classes)
    4. assets  - every image/icon/font the site uses (/assets/...), as base64 (badge sheet, staff icons, flags...)
    5. api     - the public API: its OpenAPI spec and a sample of every public endpoint (levels, records,
                 leaderboard, packs, clans, changelog...)
  It does NOT read cookies, passwords, tokens or localStorage. Pages you are logged into (Settings, Submissions)
  will include your own username and settings, nothing else.
*/
(async () => {
  const GZIP = false;          // true = smaller .json.gz file (use this if the upload is too big)
  const MAX_API_CALLS = 450;   // how many public API requests at most (they are spaced out, ~4 per second)
  const MAX_ASSET_MB = 35;     // how much image/font data to include at most
  const MAX_ELEMENTS = 7000;   // elements measured per page view
  const WIDTHS = [1440, 390];  // desktop and phone

  const T0 = Date.now();
  const log = (...a) => console.log("%c[AREDL dump]", "color:#ff6f00;font-weight:bold", ...a);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = { meta: { site: location.origin, made: new Date().toISOString(), userAgent: navigator.userAgent, widths: WIDTHS, version: 1 }, pages: {}, css: {}, js: {}, assets: {}, api: { spec: null, calls: {} }, errors: [] };
  const err = (where, e) => { out.errors.push({ where, error: String((e && e.message) || e) }); };

  if (!/aredl\.net$/.test(location.hostname)) { alert("Open https://aredl.net first, then paste this again."); return; }

  // ---------- 1. CSS ----------
  log("1/5 stylesheets...");
  for (const sh of document.styleSheets) {
    const href = sh.href || "inline-" + Object.keys(out.css).length;
    try { out.css[href] = sh.href ? await (await fetch(sh.href)).text() : [...sh.cssRules].map((r) => r.cssText).join("\n"); }
    catch (e) { try { out.css[href] = [...sh.cssRules].map((r) => r.cssText).join("\n"); } catch (e2) { err("css " + href, e2); } }
  }
  // the CSS custom properties actually in use
  const rootStyle = getComputedStyle(document.documentElement);
  out.meta.cssVars = {};
  for (let i = 0; i < rootStyle.length; i++) { const p = rootStyle[i]; if (p.startsWith("--")) out.meta.cssVars[p] = rootStyle.getPropertyValue(p).trim(); }

  // ---------- 2. JS (every chunk, following imports) ----------
  log("2/5 javascript files...");
  const jsQueue = new Set(performance.getEntriesByType("resource").map((e) => e.name).filter((n) => /\/assets\/.*\.js(\?|$)/.test(n) && n.startsWith(location.origin)));
  document.querySelectorAll("script[src]").forEach((s) => { if (s.src.startsWith(location.origin)) jsQueue.add(s.src); });
  document.querySelectorAll('link[rel="modulepreload"]').forEach((l) => jsQueue.add(new URL(l.getAttribute("href"), location.href).href));
  const seenJs = new Set();
  while (jsQueue.size) {
    const url = [...jsQueue][0]; jsQueue.delete(url);
    if (seenJs.has(url)) continue; seenJs.add(url);
    try {
      const t = await (await fetch(url)).text();
      out.js[url.replace(location.origin, "")] = t;
      const base = url.slice(0, url.lastIndexOf("/") + 1);
      for (const m of t.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+\.js)["']/g)) { const u = new URL(m[1], base).href; if (!seenJs.has(u)) jsQueue.add(u); }
      for (const m of t.matchAll(/["'](\/assets\/[^"']+\.js)["']/g)) { const u = location.origin + m[1]; if (!seenJs.has(u)) jsQueue.add(u); }
    } catch (e) { err("js " + url, e); }
  }
  log("   " + Object.keys(out.js).length + " js files");

  // ---------- 3. pages (rendered in a hidden same-site frame) ----------
  log("3/5 pages (this is the slow part)...");
  const pick = (sel, re) => { const a = [...document.querySelectorAll(sel)].map((x) => x.getAttribute("href") || "").filter((h) => re.test(h)); return a[0] || null; };
  async function firstLink(path, re) {
    const f = await openFrame(1440, path); await sleep(3500);
    const h = [...f.contentDocument.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).find((x) => re.test(x)) || null;
    f.remove(); return h;
  }
  const STYLE_KEYS = ["display", "position", "top", "left", "right", "bottom", "width", "height", "min-width", "max-width", "min-height", "max-height",
    "margin", "padding", "gap", "flex-direction", "flex-wrap", "justify-content", "align-items", "grid-template-columns", "grid-template-rows",
    "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "text-transform", "text-align", "text-shadow", "white-space",
    "color", "background-color", "background-image", "background-size", "background-position", "opacity", "filter", "backdrop-filter",
    "border-top", "border-right", "border-bottom", "border-left", "border-radius", "outline", "box-shadow", "transform", "transition", "z-index",
    "overflow-x", "overflow-y", "cursor", "object-fit", "aspect-ratio", "list-style-type"];
  function openFrame(w, path) {
    return new Promise((res) => {
      const f = document.createElement("iframe");
      f.style.cssText = "position:fixed;left:-20000px;top:0;width:" + w + "px;height:" + (w < 600 ? 844 : 900) + "px;border:0;visibility:hidden";
      f.src = path; f.onload = () => res(f);
      document.body.appendChild(f);
    });
  }
  function snapshot(doc, win) {
    const els = [...doc.body.querySelectorAll("*")].filter((e) => !["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(e.tagName)).slice(0, MAX_ELEMENTS);
    const index = new Map(els.map((e, i) => [e, i]));
    const nodes = els.map((e) => {
      const r = e.getBoundingClientRect(), cs = win.getComputedStyle(e), st = {};
      for (const k of STYLE_KEYS) { const v = cs.getPropertyValue(k); if (v && v !== "none" && v !== "normal" && v !== "auto" && v !== "0px" && v !== "rgba(0, 0, 0, 0)") st[k] = v.length > 300 ? v.slice(0, 300) : v; }
      const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
      const o = { i: index.get(e), p: e.parentElement && index.has(e.parentElement) ? index.get(e.parentElement) : -1, tag: e.tagName.toLowerCase(), cls: typeof e.className === "string" ? e.className : (e.getAttribute("class") || ""), r: [Math.round(r.x), Math.round(r.y + win.scrollY), Math.round(r.width), Math.round(r.height)], s: st };
      if (e.id) o.id = e.id;
      if (own) o.t = own.slice(0, 200);
      for (const a of ["href", "src", "alt", "role", "type", "placeholder", "aria-label", "data-state", "viewBox", "d"]) { const v = e.getAttribute(a); if (v != null) (o.a = o.a || {})[a] = v.length > 400 ? v.slice(0, 400) : v; }
      return o;
    });
    return { title: doc.title, scrollHeight: doc.documentElement.scrollHeight, html: doc.documentElement.outerHTML, nodes };
  }
  async function capture(name, path, variants = []) {
    for (const w of WIDTHS) {
      const key = name + "@" + w;
      try {
        const f = await openFrame(w, path);
        await sleep(4500);
        const doc = f.contentDocument, win = f.contentWindow;
        const views = { main: snapshot(doc, win) };
        for (const v of variants) {
          const b = [...doc.querySelectorAll("button,[role=tab],a")].find((x) => x.textContent.trim().toLowerCase().startsWith(v.toLowerCase()));
          if (!b) continue;
          b.click(); await sleep(2200);
          views["tab:" + v] = snapshot(doc, win);
        }
        out.pages[key] = { path, url: win.location.pathname, views };
        f.remove();
        log("   " + key + " (" + views.main.nodes.length + " elements)");
      } catch (e) { err("page " + key, e); }
    }
  }
  const lvl = (await firstLink("/list", /^\/list\/\d+/)) || "/list";
  const user = (await firstLink("/leaderboard", /^\/profile\/user\//)) || null;
  const pack = (await firstLink("/packs", /^\/packs\/[0-9a-f-]{8,}/)) || "/packs";
  const clan = (await firstLink("/leaderboard", /^\/profile\/clan\//)) || null;
  const bounty = (await firstLink("/games/bounty-board", /^\/games\/bounty-board\/.+/)) || null;
  const PAGES = [
    ["home", "/", ["Platformer"]],
    ["list", lvl, ["Platformer"]],
    ["leaderboard", "/leaderboard", ["Countries", "Clans", "Platformer"]],
    ["packs", "/packs", ["Platformer"]],
    ["pack", pack, []],
    ["profile", user, ["Created", "Packs", "NLW Tiers"]],
    ["country", "/profile/country/840", ["Created"]],
    ["clan", clan, []],
    ["submissions", "/submissions", ["Platformer"]],
    ["settings", "/settings", []],
    ["guidelines", "/guidelines", ["Platformer"]],
    ["terms", "/terms", []],
    ["privacy", "/privacy", []],
    ["bounty-board", bounty || "/games/bounty-board", []],
    ["roulette", "/games/roulette", []],
    ["alphabet", "/games/alphabet", []],
    ["aredle", "/games/aredle", []],
    ["higher-lower", "/games/higher-lower", []],
    ["level-rank", "/games/level-rank", []],
    ["wheel-spinner", "/games/wheel-spinner", []],
    ["not-found", "/this-page-does-not-exist", []],
  ].filter((p) => p[1]);
  for (const [n, p, v] of PAGES) await capture(n, p, v);

  // ---------- 4. assets (images, icons, fonts) ----------
  log("4/5 images, icons and fonts...");
  const assetUrls = new Set();
  const scan = (t) => { for (const m of String(t).matchAll(/\/assets\/[A-Za-z0-9_\-./+% ]+?\.(?:webp|png|svg|jpe?g|gif|woff2?|ttf|ico)/g)) assetUrls.add(m[0]); };
  Object.values(out.css).forEach(scan); Object.values(out.js).forEach(scan); Object.values(out.pages).forEach((p) => Object.values(p.views).forEach((v) => scan(v.html)));
  const toB64 = (blob) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = () => r(null); fr.readAsDataURL(blob); });
  let assetBytes = 0;
  for (const u of [...assetUrls].sort((a, b) => (/flags\//.test(a) ? 1 : 0) - (/flags\//.test(b) ? 1 : 0))) {
    if (assetBytes > MAX_ASSET_MB * 1048576) { err("assets", "stopped at " + MAX_ASSET_MB + " MB"); break; }
    try { const r = await fetch(u); if (!r.ok) continue; const b = await r.blob(); assetBytes += b.size; out.assets[u] = { type: b.type, size: b.size, data: await toB64(b) }; }
    catch (e) { err("asset " + u, e); }
  }
  log("   " + Object.keys(out.assets).length + " files, " + (assetBytes / 1048576).toFixed(1) + " MB");

  // ---------- 5. public API ----------
  log("5/5 public API...");
  // find the API address inside the site's own code (falls back to the usual one)
  const allJs = Object.values(out.js).join("\n");
  const found = (allJs.match(/https:\/\/api\.aredl\.net\/v\d+\/api/) || [])[0];
  const API = found || "https://api.aredl.net/v2/api";
  out.api.base = API;
  let calls = 0;
  async function api(path) {
    if (calls >= MAX_API_CALLS || out.api.calls[path]) return out.api.calls[path] && out.api.calls[path].body;
    calls++; await sleep(250);
    try {
      const r = await fetch(API + path, { credentials: "omit", headers: { accept: "application/json" } });
      const body = await r.json().catch(() => null);
      out.api.calls[path] = { status: r.status, body };
      return body;
    } catch (e) { err("api " + path, e); return null; }
  }
  const root = API.replace(/\/api$/, "");
  for (const u of [root + "/openapi.json", root + "/docs/openapi.json", root + "/api/openapi.json", root + "/api-docs/openapi.json", root + "/docs/openapi.yaml"]) {
    try { const r = await fetch(u, { credentials: "omit" }); if (r.ok) { const t = await r.text(); try { out.api.spec = JSON.parse(t); } catch { out.api.specText = t; } out.api.specUrl = u; break; } } catch (e) { err("openapi " + u, e); }
  }
  if (!out.api.spec) { // no spec found: try the usual public endpoints by hand
    out.api.spec = { paths: Object.fromEntries(["/aredl/levels", "/aredl/leaderboard", "/aredl/leaderboard/countries", "/aredl/leaderboard/clans", "/aredl/packs", "/aredl/pack-tiers", "/aredl/changelog", "/arepl/levels", "/arepl/leaderboard", "/arepl/packs", "/clans", "/users", "/health"].map((p) => ["/api" + p, { get: {} }])) };
  }
  const spec = out.api.spec || { paths: {} };
  const getPaths = Object.entries(spec.paths || {}).filter(([, ops]) => ops.get && !(ops.get.security && ops.get.security.length)).map(([p]) => p);
  // endpoints without path parameters first
  for (const p of getPaths.filter((p) => !p.includes("{"))) await api(p.replace(/^\/api/, "") + (/(leaderboard|records|submissions|users|clans|changelog|audit)/.test(p) ? "?page=1&per_page=100" : ""));
  // then fill {id}-style parameters with real IDs found so far
  const ids = { level: [], user: [], pack: [], clan: [] };
  const walk = (o, depth = 0) => {
    if (!o || depth > 4) return;
    if (Array.isArray(o)) return o.slice(0, 200).forEach((x) => walk(x, depth + 1));
    if (typeof o !== "object") return;
    if (o.id && o.level_id !== undefined && ids.level.length < 40) ids.level.push(o.id);
    if (o.id && o.username !== undefined && ids.user.length < 25) ids.user.push(o.id);
    if (o.id && o.tier && o.name && ids.pack.length < 15) ids.pack.push(o.id);
    if (o.id && o.tag !== undefined && o.global_name === undefined && ids.clan.length < 15) ids.clan.push(o.id);
    Object.values(o).forEach((v) => walk(v, depth + 1));
  };
  Object.values(out.api.calls).forEach((c) => walk(c.body));
  for (const p of getPaths.filter((p) => p.includes("{"))) {
    const kind = /pack/.test(p) ? "pack" : /clan/.test(p) ? "clan" : /user|profile/.test(p) ? "user" : "level";
    const vals = [...new Set(ids[kind])].slice(0, kind === "level" ? 30 : 10);
    for (const v of vals) { if (calls >= MAX_API_CALLS) break; await api(p.replace(/^\/api/, "").replace(/\{[^}]+\}/g, encodeURIComponent(v))); }
  }
  log("   " + calls + " API calls");

  // ---------- save ----------
  out.meta.seconds = Math.round((Date.now() - T0) / 1000);
  out.meta.counts = { pages: Object.keys(out.pages).length, css: Object.keys(out.css).length, js: Object.keys(out.js).length, assets: Object.keys(out.assets).length, api: Object.keys(out.api.calls).length, errors: out.errors.length };
  log("saving...", out.meta.counts);
  const text = JSON.stringify(out);
  let blob = new Blob([text], { type: "application/json" }), ext = "json";
  if (GZIP && window.CompressionStream) { blob = await new Response(blob.stream().pipeThrough(new CompressionStream("gzip"))).blob(); ext = "json.gz"; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "aredl-dump-" + new Date().toISOString().slice(0, 10) + "." + ext;
  document.body.appendChild(a); a.click(); a.remove();
  log("done! " + (text.length / 1048576).toFixed(1) + " MB of data" + (GZIP ? ", " + (blob.size / 1048576).toFixed(1) + " MB file" : "") + " in " + out.meta.seconds + "s. Upload the downloaded file to Claude.");
})();
