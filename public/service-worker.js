// service-worker.js
// Zajišťuje offline chod: při instalaci uloží statické soubory do cache
// a pak je servíruje i bez internetu.
//
// DŮLEŽITÉ: když někdy změníš soubory appky, zvyš číslo verze níže
// (např. ripezo-v1 -> ripezo-v2). Tím se stará cache zahodí a nahraje nová.
const CACHE = 'ripezo-v2';

// Soubory tvořící „kostru" appky (vše, co je potřeba pro offline běh).
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/dexie.min.js',
  './js/app.js',
  './js/db.js',
  './js/logic.js',
  './js/router.js',
  './js/theme.js',
  './js/ui.js',
  './js/pwa.js',
  './js/info.js',
  './js/exercise-meta.js',
  './js/screens/workout.js',
  './js/screens/exercises.js',
  './js/screens/sequences.js',
  './js/screens/history.js',
  './js/screens/settings.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/icon.svg',
];

// Instalace: nahraj kostru do cache.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// Aktivace: smaž staré verze cache.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Načítání: „stale-while-revalidate" – vrať hned verzi z cache (rychlé + offline)
// a na pozadí si stáhni čerstvou pro příště. Díky tomu se případné budoucí
// aktualizace appky dostanou k uživateli samy (na druhé načtení), aniž by bylo
// nutné ručně zvyšovat verzi cache. Cizí požadavky (YouTube) necháme být.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const fromNetwork = fetch(request)
        .then((response) => {
          // Do cache ukládáme jen platné odpovědi z našeho serveru.
          if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => cached); // offline -> spolehni se na cache
      return cached || fromNetwork;
    })
  );
});
