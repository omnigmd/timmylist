/* The Timmylist service worker.
   1) Push alerts: shows the notification and opens the right place when it is tapped.
   2) Offline: the page you last loaded still opens without a connection.
   It never caches /api/ calls, and the page itself is always fetched fresh when you are online,
   so an update is never held back by this file. */
const VER = "v439", SHELL = "tml-shell-" + VER, ASSETS = "tml-assets-v2";
const APPLE = /iPhone|iPad|iPod|Macintosh/.test(self.navigator.userAgent) && !/Chrome|Chromium|Edg\//.test(self.navigator.userAgent);

self.addEventListener("install", () => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL && k !== ASSETS) await caches.delete(k); // also clears the old "tml-v1" copy
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin || u.pathname.startsWith("/api/")) return;
  if (/\.mp4$/i.test(u.pathname)) return; // let the browser stream the trailer itself (range requests)
  if (/\.xml$/i.test(u.pathname)) return; // the list-changes feed and the sitemap are not pages, so they never become the offline copy
  if (r.mode === "navigate") {
    // online: always the newest page. offline: the last one that loaded.
    e.respondWith(fetch(r).then((res) => { if (res && res.ok && u.pathname === "/" && /text\/html/i.test(res.headers.get("content-type") || "")) { const c = res.clone(); caches.open(SHELL).then((ca) => ca.put("/", c)).catch(() => {}); } return res; })
      .catch(() => caches.match("/").then((x) => x || Response.error())));
    return;
  }
  if (u.pathname.startsWith("/a/")) { // hashed files never change, so the first copy is the right one
    // guard: a request for a missing /a/ file can land on the SPA's index.html fallback (status 200, text/html) -
    // never cache that under the real filename, or that file is "broken" forever until this cache is next busted.
    e.respondWith(caches.open(ASSETS).then((ca) => ca.match(r).then((hit) => hit || fetch(r).then((res) => { if (res && res.ok && !/text\/html/i.test(res.headers.get("content-type") || "")) ca.put(r, res.clone()).catch(() => {}); return res; }))));
  }
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  const title = String(d.title || "The Timmylist").slice(0, 80);
  const isCall = d.kind === "call";
  const opts = { body: String(d.body || "").slice(0, 200), icon: "icon-192.png", badge: "badge-96.png", tag: d.tag || undefined, renotify: !!d.tag, timestamp: Date.now(), data: { url: String(d.url || "#/"), kind: d.kind || "" } };
  // a call stays on screen until you act on it, buzzes, and has an Answer button. Everything else disappears by itself.
  if (isCall) { opts.requireInteraction = true; opts.vibrate = [300, 150, 300, 150, 300]; opts.actions = [{ action: "open", title: "Answer" }]; }
  else if (d.kind === "dm" || d.kind === "men") opts.vibrate = [120, 60, 120];
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // v382: wake every open tab right now so it fetches the new message or call at once instead of waiting for its next check
    for (const c of cl) { try { c.postMessage({ t: "poke", kind: d.kind || "" }); } catch (_) {} }
    // if you are looking at the site right now the page already shows it. Apple's browsers insist on a notification every time.
    if (!APPLE && cl.some((c) => c.focused && c.visibilityState === "visible")) return;
    await self.registration.showNotification(title, opts);
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = String((e.notification.data && e.notification.data.url) || "#/");
  e.waitUntil((async () => {
    const scope = self.registration.scope, cl = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of cl) {
      if (c.url.indexOf(scope) === 0) { try { await c.focus(); } catch (_) {} c.postMessage({ t: "open", url }); return; }
    }
    await self.clients.openWindow(url.charAt(0) === "#" ? scope + url : scope + url);
  })());
});
