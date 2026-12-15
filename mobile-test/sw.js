const CACHE = 'cek-daun-mobile-test-other-1';
const ROOT = new URL('./', self.location);
const SHELL = [
  'index.html', 'style.css?v=other-plants-1', 'checker.js?v=other-plants-1',
  'trained-heads.json?v=other-plants-1', 'trained-score.js',
  'manifest.webmanifest', '../trained/coffee.jpg', '../trained/tomato.jpg', '../trained/chili.jpg',
  './vision.js', './mobile.js', '../src/verdict.js',
  '../src/quality.js', '../src/texts-id.js', './prompts.json',
  '../app/icons/icon-192.png', '../app/icons/icon-512.png',
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('cek-daun-mobile-test-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const allowed = url.origin === ROOT.origin ||
    ['cdn.jsdelivr.net', 'huggingface.co'].includes(url.hostname) ||
    url.hostname.endsWith('.hf.co') || url.hostname.endsWith('.huggingface.co');
  if (!allowed) return;
  event.respondWith((async () => {
    const shell = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      const index = new URL('index.html', ROOT);
      try {
        const response = await fetch(new Request(index, { cache: 'no-cache', signal: AbortSignal.timeout(4000) }));
        if (response.ok) {
          await shell.put(index, response.clone());
          return response;
        }
      } catch { /* Reopen the saved app without a connection. */ }
      return (await shell.match(index)) || Response.error();
    }
    const hit = await shell.match(req) || await caches.match(req);
    if (hit) return hit;
    const response = await fetch(req);
    // Model weights are stored by Transformers.js. Keep runtime dependencies here.
    if (response.ok && (url.origin === ROOT.origin || url.hostname === 'cdn.jsdelivr.net')) {
      await shell.put(req, response.clone());
    }
    return response;
  })());
});


