const CACHE = 'cek-daun-six-v2';
const ROOT = new URL('./', self.location);
const SHELL = [
  'index.html', 'style.css?v=trained-v3', 'checker.js?v=labels-20261214-1',
  'trained-heads.json', 'trained-score.js',
  'manifest.webmanifest', '../trained/coffee.jpg', '../trained/tomato.jpg', '../trained/chili.jpg',
  './vision.js', 'vectors.json', '../src/siglip.js', '../src/verdict.js',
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
      if (key.startsWith('cek-daun-six-') && key !== CACHE) await caches.delete(key);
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
    // The tokenizer loader probes main even when a revision is provided.
    // Answer that probe using the same pinned config as the selected model.
    if (url.hostname === 'huggingface.co' && url.pathname.endsWith('/resolve/main/tokenizer_config.json')) {
      const config = await (await shell.match(new URL('./prompts.json', ROOT))).json();
      const models = [config.model, ...Object.values(config.compareModels).filter(m => m?.id)];
      const model = models.find(m => url.pathname.startsWith('/' + m.id + '/'));
      if (model) {
        const pinned = await caches.match(req.url.replace('/resolve/main/', '/resolve/' + model.revision + '/'));
        if (pinned) return pinned;
      }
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


