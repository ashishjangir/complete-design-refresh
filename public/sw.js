// SipTrack service worker — cache-buster + transparent passthrough.
//
// History: an earlier deploy installed a workbox-based service worker that
// aggressively cached the JS/CSS bundle. A subsequent build pipeline change
// stopped emitting a fresh sw.js, so installed PWAs got stuck on the old
// service worker (and therefore on the old broken CSS) forever — redeploys
// and CDN purges had no effect because the assets were being served from
// inside the device.
//
// This file replaces that broken SW. On install it skips the waiting phase,
// on activate it claims every existing client and deletes every cache the
// old SW left behind, and on every fetch it just defers to the network
// (so users always get the freshest assets straight from the CDN). The SW
// itself stays installed but does nothing else — that's what guarantees
// future deploys reach every device immediately.

self.addEventListener("install", (event) => {
  // Take over from the old SW as soon as we're installed instead of waiting
  // for every tab/PWA window to be closed.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Wipe every cache the previous workbox SW created. After this, the
      // browser falls back to the network for the next request, which
      // returns the freshly-deployed JS/CSS.
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      } catch (_) {
        // Caches API can be unavailable in some private contexts — ignore.
      }
      // Take control of any pages already open under our scope so they
      // start using this SW (and therefore the network) immediately,
      // without needing a manual reload.
      await self.clients.claim();
    })(),
  );
});

// Transparent passthrough — never serve from cache. Letting fetch fall
// through to the browser's default handling is intentional: it keeps the
// SW present (so it can be replaced again in the future) while behaving
// as if no SW were registered at all.
self.addEventListener("fetch", () => {});
