// Only cache the app shell. Inventory, photos and pending edits live in IndexedDB.
const CACHE = "baks-shell-v0.9.0";
const pages = ["/", "/inventory", "/boxes/new", "/labels", "/scan", "/offline"];
const assets = ["/icon.svg", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png",
  "/album.svg"];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const files = new Set(assets);
    await Promise.all(pages.map(async path => {
      const response = await fetch(path, { cache: "reload" });
      if (!response.ok) throw new Error("Failed to cache " + path);
      const html = await response.clone().text();
      for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) files.add(match[1]);
      await cache.put(path, response);
    }));
    await cache.addAll([...files]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("baks-shell-") && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  const path = url.pathname;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok && pages.includes(path)) await cache.put(path, response.clone());
        return response;
      } catch {
        return await cache.match(path) || await cache.match("/offline");
      }
    })());
  } else if (path.startsWith("/_next/static/") || assets.includes(path)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })());
  }
});
