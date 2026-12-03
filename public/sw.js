/* BMU WATCH Service Worker
 * Offline-first caching strategy.
 *
 * Caching rules:
 *  - Navigations (app shell): network-first with cache fallback -> app opens offline.
 *  - Static assets (JS/CSS/images/fonts): stale-while-revalidate.
 *  - Reference data (/api/categories, /api/locations): stale-while-revalidate.
 *  - Sensitive APIs: NEVER cached (report content, admin endpoints, responses).
 *
 * Every fetch handler must resolve to a valid Response. Returning undefined
 * makes the browser throw "Failed to convert value to 'Response'".
 */

const VERSION = "bmu-watch-v4";
const SHELL_CACHE = `${VERSION}-shell`;
const STATIC_CACHE = `${VERSION}-static`;
const REF_CACHE = `${VERSION}-ref`;

const REFERENCE_API = ["/api/categories", "/api/locations"];
const OFFLINE_URL = "/offline.html";
const PRECACHE = [
  OFFLINE_URL,
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-192.png",
  "/icons/maskable-512.png",
  "/icons/launchericon-48x48.png",
  "/icons/launchericon-72x72.png",
  "/icons/launchericon-96x96.png",
  "/icons/launchericon-144x144.png"
];

const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · BMU WATCH</title></head><body style="font-family:system-ui,sans-serif;text-align:center;padding:48px 20px;background:#faf5fa;color:#1f2937"><h1 style="color:#2a002a;font-size:24px">You&rsquo;re Offline</h1><p>BMU WATCH still works without internet. Reports you create now are saved on this device and sent automatically when your connection returns.</p><p>If you just submitted a report, it was saved successfully.</p><button onclick="location.reload()" style="padding:14px 20px;border:0;border-radius:12px;background:#800080;color:#fff;font-size:16px;font-weight:600">Try Again</button></body></html>`;

function offlineResponse() {
  return caches.match(OFFLINE_URL).then((cached) => {
    if (cached) return cached;
    return new Response(OFFLINE_HTML, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" }
    });
  });
}

function offlineAssetResponse() {
  return new Response("Offline", {
    status: 503,
    statusText: "Offline",
    headers: { "Content-Type": "text/plain; charset=utf-8" }
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => {})))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || "BMU WATCH";
  const options = {
    body: payload.body || "You have a new notification.",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: payload.tag,
    renotify: Boolean(payload.tag),
    data: { url: payload.url || "/" },
    vibrate: [100, 50, 100]
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(
    (event.notification.data && event.notification.data.url) || "/",
    self.location.origin
  ).href;

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true
      });

      for (const client of windowClients) {
        if (client.url === targetUrl) {
          await client.focus();
          return;
        }
      }

      for (const client of windowClients) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.focus();
          if (typeof client.navigate === "function") {
            await client.navigate(targetUrl).catch(() => {});
          }
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});

// Network-first for navigation: serve fresh shell if online, else fall back to
// the cached app shell or a self-contained offline page.
async function navigationHandler(request) {
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.status === 200 && fresh.type === "basic") {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(request, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    return offlineResponse();
  }
}

// Stale-while-revalidate that always returns a Response.
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((res) => {
      if (res && res.status === 200) {
        cache.put(request, res.clone()).catch(() => {});
      }
      return res;
    })
    .catch(() => null);

  if (cached) return cached;

  const network = await networkPromise;
  return network || offlineAssetResponse();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin GET requests.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  const path = url.pathname;

  // Navigations -> network first with shell/offline fallback.
  if (request.mode === "navigate") {
    event.respondWith(navigationHandler(request));
    return;
  }

  // Reference data (categories/locations) -> stale-while-revalidate.
  if (REFERENCE_API.includes(path)) {
    event.respondWith(staleWhileRevalidate(request, REF_CACHE));
    return;
  }

  // Static assets -> stale-while-revalidate.
  if (/\.(?:js|css|png|jpg|jpeg|svg|gif|webp|ico|woff2?|ttf|eot|json)$/.test(path)) {
    event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
    return;
  }

  // Let API calls and Next.js RSC navigation fetches fail naturally when
  // offline. Substituting a synthetic 503 here can break Next's navigation
  // fallback and surface as a client-side exception.
  if (
    path.startsWith("/api/") ||
    url.searchParams.has("_rsc") ||
    request.headers.get("RSC") === "1"
  ) {
    return;
  }

  // Other same-origin GETs: try network, fall back to cache.
  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(request);
      return cached || offlineAssetResponse();
    })
  );
});
