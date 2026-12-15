const release = "v1", files = ["index.html","manifest.webmanifest","https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js","../archive/v1/checker.js","../archive/v1/chili.jpg","../archive/v1/coffee.jpg","../archive/v1/icon-192.png","../archive/v1/icon-512.png","../archive/v1/mobile.js","../archive/v1/prompts.json","../archive/v1/quality.js","../archive/v1/style.css","../archive/v1/texts-id.js","../archive/v1/tomato.jpg","../archive/v1/trained-heads.json","../archive/v1/trained-score.js","../archive/v1/updates.js","../archive/v1/verdict.js","../archive/v1/vision.js"];
const root = new URL('./', self.location);
const prefix = 'cek-field:' + root.pathname + ':';
const cacheName = prefix + release;
const index = new URL('index.html',root).href;
const urls = new Set(files.map(file => new URL(file, root).href));
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll([...urls].map(url => new Request(url,{cache:'reload'})));
  const page = await cache.match(index);
  if (!(await page.text()).includes('data-release="' + release + '"')) throw Error('Release mismatch');
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  await self.clients.claim();
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
  }
})()));
self.addEventListener('message', event => {
  if (event.data === 'version') event.source?.postMessage({release});
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const page = req.mode === 'navigate' && [root.pathname,root.pathname+'index.html'].includes(url.pathname);
  const runtime = url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/npm/') && url.pathname.includes('@');
  if (!page && !runtime && !urls.has(req.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(runtime ? 'cek-pinned-runtime-v1' : cacheName);
    const hit = await cache.match(page ? index : req);
    if (hit) return hit;
    if (runtime) {
      const saved = await caches.match(req);
      if (saved) return saved;
    }
    const response = await fetch(req);
    if (runtime && response.ok) await cache.put(req,response.clone());
    return response;
  })());
});
