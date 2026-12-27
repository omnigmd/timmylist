/* The Timmylist no longer uses a service worker (AREDL has none). This removes the old one, its saved files and its push alerts. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  try { const s = await self.registration.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (_) { /* none */ }
  await self.registration.unregister();
})()));
