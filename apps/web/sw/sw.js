// The build prepends self.__YUHD__ = { VERSION, PRECACHE, KEEP } (scripts/postbuild.ts).
const { VERSION, PRECACHE, KEEP } = self.__YUHD__ ?? { VERSION: 'dev', PRECACHE: [], KEEP: [] };
const SHELL = `yuhd-shell-${VERSION}`;
const RUNTIME = 'yuhd-runtime';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

async function pruneRuntime() {
  const keep = new Set(KEEP);
  const cache = await caches.open(RUNTIME);
  const requests = await cache.keys();
  await Promise.all(
    requests.filter((request) => !keep.has(new URL(request.url).pathname)).map((request) => cache.delete(request)),
  );
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith('yuhd-shell-') && key !== SHELL).map((key) => caches.delete(key)),
        ),
      )
      .then(pruneRuntime)
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(SHELL);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const home = await caches.match('/');
    if (home) return home;
    throw error;
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(RUNTIME);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else if (/^\/(_astro|engine|icons)\//.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});
