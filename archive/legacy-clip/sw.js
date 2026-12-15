// Service worker: keeps the app working without internet.
//
// - SHELL files (small, ~1 MB) are cached when the app is first opened.
// - The 27 MB ONNX Runtime .wasm is NOT cached here. app.js downloads it only
//   when the user taps "Unduh sekarang" and keeps it in its own cache
//   (phc-wasm-<version>), so opening the app on mobile data costs little.
// - The CLIP model files come from Hugging Face. Transformers.js keeps them in
//   its own cache ("transformers-cache"). This worker never deletes either.
//
// VERSION is rewritten by scripts/build-app.mjs whenever a cached file changes.
const VERSION = 'a07d8b0490d0';
const CACHE = `legacy-clip-shell-${VERSION}`;

const SHELL = [
  './',
  'index.html',
  'app.js',
  'style.css',
  'manifest.webmanifest',
  'model-data.json',
  'lib/verdict.js',
  'lib/quality.js',
  'lib/texts-id.js',
  'vendor/transformers.min.js',
  'vendor/ort-wasm-simd-threaded.asyncify.mjs',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('legacy-clip-shell-') && name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return; // Hugging Face goes straight through

  event.respondWith(
    (async () => {
      // Looks in every cache: the shell cache and the app's .wasm cache.
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await fetch(req);
      } catch (err) {
        if (req.mode === 'navigate') return (await caches.match('index.html')) ?? Response.error();
        throw err;
      }
    })(),
  );
});
