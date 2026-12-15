const release = "v3", files = ["index.html","manifest.webmanifest","https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js","./checker.js","./chili.jpg","./citrus.webp","./coffee.jpg","./guava.webp","./icon-192.png","./icon-512.png","./mango.webp","./mobile.js","./other.webp","./prompts.json","./quality.js","./style.css","./texts-id.js","./tomato.jpg","./trained-heads.json","./trained-score.js","./updates.js","./verdict.js","./vision.js"];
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
