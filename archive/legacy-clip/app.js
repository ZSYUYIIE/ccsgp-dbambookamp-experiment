import { AutoImageProcessor, CLIPVisionModelWithProjection, RawImage, env } from './vendor/transformers.min.js';
import { scoreImage, decide, normalize } from './lib/verdict.js';
import { measureQuality, checkQuality } from './lib/quality.js';
import { VERDICT_TEXT_ID, NEXT_STEP_ID, REASON_TEXT_ID, DISCLAIMER_ID, UI_ID as T, fill } from './lib/texts-id.js';

const $ = (id) => document.getElementById(id);
const data = await (await fetch('model-data.json')).json();
const { model, runtime } = data;
const WASM_URL = new URL('vendor/ort-wasm-simd-threaded.asyncify.wasm', location.href).href;
const WASM_CACHE = `phc-wasm-${runtime.ortVersion}`;

// Everything runs on this phone. No CDN: the runtime files come from this site.
env.allowLocalModels = false;
env.useWasmCache = false; // we cache the .wasm ourselves (see downloadWasm)
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('vendor/ort-wasm-simd-threaded.asyncify.mjs', location.href).href,
  wasm: WASM_URL,
};

let processor = null;
let vision = null;
let species = null;
const prompts = Object.fromEntries(
  Object.entries(data.species).map(([k, sp]) => [k, sp.prompts.map((p) => ({ ...p, emb: normalize(p.emb) }))]),
);

// ---------- text ----------
const setText = (id, text) => ($(id).textContent = text);
setText('title', T.appTitle);
setText('subtitle', T.appSubtitle);
setText('setupTitle', T.setupTitle);
setText('setupBody', fill(T.setupBody, { mb: runtime.downloadMB }));
setText('downloadBtn', T.setupButton);
setText('chooseSpecies', T.chooseSpecies);
setText('photoTitle', T.photoTitle);
$('photoTips').innerHTML = T.photoTips.map((t) => `<li>${t}</li>`).join('');
setText('takePhoto', T.takePhoto);
setText('pickPhoto', T.pickPhoto);
setText('backToSpecies', T.back);
setText('checkingText', T.checking);
setText('checkAgain', T.checkAgain);
setText('againGallery', T.pickPhoto);
setText('changeSpecies', T.changeSpecies);
setText('disclaimer', DISCLAIMER_ID);
setText('detailsLabel', T.details);
setText('loadingText', T.preparing);

$('speciesList').innerHTML = Object.entries(data.species)
  .map(([k, sp]) => `<button data-species="${k}">${sp.labelId}</button>`)
  .join('');

function show(name) {
  document.querySelectorAll('.screen').forEach((s) => (s.hidden = s.id !== `screen-${name}`));
  window.scrollTo(0, 0);
}

function updateStatus() {
  setText('status', !navigator.onLine ? T.offlineNow : vision ? T.offlineReady : '');
}
addEventListener('online', updateStatus);
addEventListener('offline', updateStatus);

// ---------- offline support ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);

async function isDownloaded() {
  if (!('caches' in self)) return false;
  const wasm = await (await caches.open(WASM_CACHE)).match(WASM_URL);
  const modelKey = `${model.id}/resolve/${model.revision}/${model.visionFile}`;
  const tc = await caches.open('transformers-cache');
  const keys = await tc.keys();
  return !!wasm && keys.some((r) => r.url.includes(modelKey));
}

async function deleteOldWasmCaches() {
  for (const name of await caches.keys()) {
    if (name.startsWith('phc-wasm-') && name !== WASM_CACHE) await caches.delete(name);
  }
}

// Download the ONNX Runtime .wasm with progress and keep it in our own cache.
async function downloadWasm(onBytes) {
  const res = await fetch(WASM_URL, { cache: 'no-store' });
  if (!res.ok) throw new Error(`wasm ${res.status}`);
  const reader = res.body.getReader();
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    onBytes(value.length);
  }
  const body = new Blob(chunks, { type: 'application/wasm' });
  await (await caches.open(WASM_CACHE)).put(WASM_URL, new Response(body, { headers: { 'Content-Type': 'application/wasm' } }));
}

async function loadModel(onProgress) {
  const opts = { revision: model.revision, progress_callback: onProgress };
  processor = await AutoImageProcessor.from_pretrained(model.id, opts);
  // WASM only for now: same numbers on every phone, and the margins were tuned on WASM.
  vision = await CLIPVisionModelWithProjection.from_pretrained(model.id, { ...opts, dtype: model.dtype, device: 'wasm' });
}

async function firstDownload() {
  $('downloadBtn').disabled = true;
  $('setupError').hidden = true;
  $('progressWrap').hidden = false;
  let wasmBytes = 0;
  const files = {};
  const render = () => {
    const done = wasmBytes + Object.values(files).reduce((a, b) => a + b, 0);
    const mb = done / 1e6;
    $('progressBar').style.width = `${Math.min(100, (100 * mb) / runtime.downloadMB)}%`;
    setText('progressText', fill(T.downloading, { done: mb.toFixed(0), total: runtime.downloadMB }));
  };
  try {
    await deleteOldWasmCaches();
    await downloadWasm((n) => { wasmBytes += n; render(); });
    await loadModel((p) => {
      if (p.status === 'progress' && p.loaded != null) { files[p.file] = p.loaded; render(); }
    });
    // Ask the browser not to delete the model when storage runs low.
    await navigator.storage?.persist?.().catch(() => {});
    updateStatus();
    show('species');
  } catch (e) {
    console.error(e);
    $('setupError').hidden = false;
    setText('setupError', navigator.onLine ? `${T.downloadFailed} (${e.message})` : T.offlineNoModel);
    $('downloadBtn').disabled = false;
  }
}
$('downloadBtn').onclick = firstDownload;

// ---------- species and photo ----------
$('speciesList').onclick = (e) => {
  const key = e.target.closest('button')?.dataset.species;
  if (!key) return;
  species = key;
  setText('photoSpecies', data.species[key].labelId);
  show('photo');
};
$('backToSpecies').onclick = $('changeSpecies').onclick = () => show('species');

for (const id of ['cameraInput', 'galleryInput', 'againCamera', 'againGalleryInput']) {
  $(id).onchange = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) check(file);
  };
}

let lastUrl = null;
async function check(file) {
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  lastUrl = URL.createObjectURL(file);
  $('checkingImg').src = lastUrl;
  show('checking');
  await new Promise((r) => setTimeout(r, 50)); // let the "checking" screen paint first

  const t0 = performance.now();
  let image, quality, stats, image_embeds;
  try {
    image = await RawImage.fromBlob(file);
    // Photo-quality check first (D5): a bad photo never reaches the model.
    stats = measureQuality(image);
    quality = checkQuality(stats, data.quality);
    if (quality.ok) ({ image_embeds } = await vision(await processor(image)));
  } catch (e) {
    console.error(e);
    showResult({ verdict: 'unsure', reason: T.photoUnreadable, retake: true, details: e.message });
    return;
  }
  const ms = Math.round(performance.now() - t0);
  const r1 = (x) => Math.round(x * 10) / 10;
  const photoLine =
    `foto ${image.width}×${image.height} · gelap 10% ${stats.darkTenth} · terang 10% ${stats.brightTenth} · ` +
    `ketajaman ${r1(stats.sharpness)} · ${ms} ms`;

  if (!quality.ok) {
    showResult({ verdict: 'unsure', reason: REASON_TEXT_ID[quality.reason], retake: true, details: `kualitas foto: ${quality.reason}\n${photoLine}` });
    return;
  }

  const { groupProbs, promptScores } = scoreImage(normalize(image_embeds.data), prompts[species], {
    logitScale: model.logitScale,
    groupMethod: data.verdict.groupMethod,
  });
  const r = decide(groupProbs, data.verdict);
  const pct = (x) => `${Math.round(x * 100)}%`;
  showResult({
    verdict: r.verdict,
    reason: r.reason ? REASON_TEXT_ID[r.reason] : '',
    retake: r.verdict === 'unsure',
    details:
      `sehat ${pct(groupProbs.healthy)} · stres ${pct(groupProbs.stressed)} · bukan daun ${pct(groupProbs.not_leaf)}\n` +
      `gap ${r.gap.toFixed(2)} · ${photoLine}\n` +
      `paling mirip: "${promptScores[0].text}"\n` +
      `${model.id}@${model.revision.slice(0, 7)} ${model.dtype}`,
  });
}

function showResult({ verdict, reason, retake, details }) {
  $('resultImg').src = lastUrl;
  $('verdict').className = `verdict ${verdict}`;
  setText('verdict', VERDICT_TEXT_ID[verdict]);
  setText('reason', reason);
  setText('nextStep', NEXT_STEP_ID[verdict]);
  setText('checkAgain', retake ? T.retake : T.checkAgain);
  setText('detailsText', details);
  show('result');
}

// ---------- start ----------
updateStatus();
if (await isDownloaded()) {
  show('loading');
  try {
    await loadModel();
    updateStatus();
    show('species');
  } catch (e) {
    // Most likely the browser deleted part of the cached model: offer to download again.
    console.error(e);
    show('setup');
    $('setupError').hidden = false;
    setText('setupError', navigator.onLine ? fill(T.loadFailed, { msg: e.message }) : T.offlineNoModel);
  }
} else {
  show('setup');
  if (!navigator.onLine) {
    $('setupError').hidden = false;
    setText('setupError', T.offlineNoModel);
  }
}
