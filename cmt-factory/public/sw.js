/*
 * KSG Factory service worker. Deliberately small:
 *
 * - Pages, server actions, API and auth requests always go to the network. Nothing with
 *   business data (orders, wages, finance) is ever stored on the device, and every screen
 *   shows live data.
 * - Build assets under /_next/static/ and the app icons are cached: their file names change
 *   with every build, so a cached copy is never stale. This makes the installed app open fast.
 * - If the network is down when a page is opened, a simple "You are offline" page is shown
 *   (in the language of the cmt_locale cookie). Raise VERSION when that page changes.
 */
const VERSION = "ksg-v2";
const STATIC_CACHE = `${VERSION}-static`;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png"])),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Page navigations: always the network; offline page only when the network fails.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // Immutable build assets and icons: cache first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
  // Everything else (data, API, auth): not handled here, so the browser fetches it normally.
});
