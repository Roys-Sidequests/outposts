// Keeps a complete copy of the game on the phone, so it works without internet.
// The next two lines are written by `npm run stamp`; run it after changing any file.
const VERSION = 'faf9ce2abb14';
const FILES = ["./","index.html","style.css","manifest.webmanifest","src/ai.js","src/areas.js","src/config.js","src/dailies.js","src/daily.js","src/fog.js","src/history.js","src/input.js","src/ladder.js","src/main.js","src/map.js","src/maps.js","src/match.js","src/progress.js","src/random.js","src/render.js","src/rules.js","src/save.js","src/score.js","src/shapes.js","src/sound.js","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png"];
const CACHE = `outposts-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('outposts-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(event.request, { ignoreSearch: true })) ?? fetch(event.request);
  })());
});
