import { RawImage } from '@huggingface/transformers';
import { loadClip } from '../src/clip.js';
import { loadSiglip } from '../src/siglip.js';
import { buildPrompts, scoreImage, decide } from '../src/verdict.js';
import { measureQuality, checkQuality } from '../src/quality.js';
import { VERDICT_TEXT_ID, REASON_TEXT_ID, DISCLAIMER_ID } from '../src/texts-id.js';

const $ = (id) => document.getElementById(id);
const config = await (await fetch('../config/prompts.json')).json();

// The app's model plus the comparison models (D2), all from config/prompts.json.
const MODELS = {
  clip: { ...config.model, load: loadClip },
  ...Object.fromEntries(
    Object.entries(config.compareModels)
      .filter(([k]) => !k.startsWith('_'))
      .map(([k, m]) => [k, { ...m, load: m.scoring === 'sigmoid' ? loadSiglip : loadClip }]),
  ),
};
let clip = null; // the loaded model (CLIP or SigLIP)
let modelCfg = null;
const promptCache = {}; // species -> prompts with embeddings
let rows = []; // checked photos: { name, species, label, emb, ms, quality, objectUrl }
let lastSingle = null;
const run = { device: '', dtype: '' };

// ---------- setup ----------
const hasWebGPU = !!navigator.gpu && !!(await navigator.gpu.requestAdapter().catch(() => null));
$('device').innerHTML =
  `<option value="wasm">WASM (CPU)</option>` + (hasWebGPU ? `<option value="webgpu">WebGPU</option>` : '');
$('deviceInfo').textContent =
  `WebGPU: ${hasWebGPU ? 'yes' : 'no'} · CPU cores: ${navigator.hardwareConcurrency ?? '?'} · ` +
  `RAM: ${navigator.deviceMemory ? navigator.deviceMemory + ' GB (approx.)' : '?'}`;
$('model').innerHTML = Object.entries(MODELS)
  .map(([k, m]) => `<option value="${k}">${m.id}${k === 'clip' ? ' (app model)' : ''}</option>`)
  .join('');
$('species').innerHTML = Object.entries(config.species)
  .map(([k, v]) => `<option value="${k}">${v.labelId} (${k})</option>`)
  .join('');
for (const k of ['groupMethod', 'healthyMargin', 'stressedMargin', 'notLeafMax']) {
  $(k).value = config.verdict[k];
  $(k).addEventListener('change', rerender);
}
$('qualityOn').addEventListener('change', rerender);
const verdictCfg = () => ({
  groupMethod: $('groupMethod').value,
  healthyMargin: +$('healthyMargin').value,
  stressedMargin: +$('stressedMargin').value,
  notLeafMax: +$('notLeafMax').value,
});

// ---------- model ----------
$('load').onclick = async () => {
  $('load').disabled = true;
  $('model').disabled = true;
  modelCfg = MODELS[$('model').value];
  run.device = $('device').value;
  run.dtype = $('dtype').value;
  for (const [k, v] of Object.entries(modelCfg.verdict ?? {})) $(k).value = v;
  // Transformers.js also reports progress while it reads files from this
  // device's cache, so check first which files are already stored here.
  // Otherwise a cached load looks like a second download.
  const prefix = `/${modelCfg.id}/resolve/${modelCfg.revision}/`;
  const stored = new Set(
    'caches' in self
      ? (await (await caches.open('transformers-cache')).keys()).map((r) => r.url).filter((u) => u.includes(prefix)).map((u) => u.split(prefix)[1])
      : [],
  );
  const files = {};
  const onProgress = (p) => {
    if (p.status === 'progress' && p.total) {
      files[p.file] = [p.loaded, p.total];
      const sum = (pick) => Object.entries(files).filter(([f]) => pick(stored.has(f))).reduce((a, [, [x, y]]) => [a[0] + x, a[1] + y], [0, 0]);
      const [dl, dt] = sum((s) => !s);
      const [cl, ct] = sum((s) => s);
      const mb = (x) => (x / 1e6).toFixed(0);
      $('loadStatus').textContent = dt
        ? `Downloading… ${mb(dl)} / ${mb(dt)} MB` + (ct ? ` (another ${mb(ct)} MB from this device)` : '')
        : `Loading from this device (no download)… ${mb(cl)} / ${mb(ct)} MB`;
    }
  };
  try {
    clip = await modelCfg.load({ modelId: modelCfg.id, revision: modelCfg.revision, device: run.device, dtype: run.dtype, onProgress });
    const downloadedMB = Object.entries(files).filter(([f]) => !stored.has(f)).reduce((a, [, [, t]]) => a + t, 0) / 1e6;
    $('loadStatus').textContent =
      `Loaded ${modelCfg.id} on ${run.device}/${run.dtype} in ${(clip.loadMs / 1000).toFixed(1)} s, ` +
      (downloadedMB >= 1 ? `downloaded ${downloadedMB.toFixed(0)} MB. Next time it loads from this device.` : 'from this device (nothing downloaded).') +
      ' Reload the page to switch models.';
    for (const id of ['single', 'singleGallery', 'batch', 'sample']) $(id).disabled = false;
    document.querySelectorAll('.filebtn.off').forEach((el) => el.classList.remove('off'));
    document.querySelectorAll('.needs-model').forEach((el) => el.remove());
  } catch (e) {
    $('loadStatus').textContent = `Failed: ${e.message}`;
    $('load').disabled = false;
    $('model').disabled = false;
    console.error(e);
  }
};

async function promptsFor(species) {
  if (!promptCache[species]) {
    const prompts = buildPrompts(config, species);
    const embs = await clip.embedTexts(prompts.map((p) => p.text));
    promptCache[species] = prompts.map((p, i) => ({ ...p, emb: embs[i] }));
  }
  return promptCache[species];
}

async function check(input, name, species, label = '') {
  await promptsFor(species);
  const image = input instanceof Blob ? await RawImage.fromBlob(input) : await RawImage.read(input);
  const quality = measureQuality(image);
  const { emb, ms } = await clip.embedImage(image);
  return { name, species, label, emb, ms, quality };
}

// Same order as the app: photo-quality check first, then the model's verdict.
// The model scores are still shown for rejected photos, to help set thresholds.
function evaluate(row) {
  const cfg = verdictCfg();
  const { groupProbs, promptScores } = scoreImage(row.emb, promptCache[row.species], {
    logitScale: modelCfg.logitScale,
    logitBias: modelCfg.logitBias,
    scoring: modelCfg.scoring,
    groupMethod: cfg.groupMethod,
  });
  const q = checkQuality(row.quality, $('qualityOn').checked ? config.quality : { enabled: false });
  const d = decide(groupProbs, cfg);
  return { ...groupProbs, ...(q.ok ? d : { verdict: 'unsure', reason: q.reason, gap: d.gap }), promptScores };
}

const r1 = (x) => Math.round(x * 10) / 10;
const qualityText = (q) => `${q.width}×${q.height}, dark 10% ${q.darkTenth}, bright 10% ${q.brightTenth}, sharpness ${r1(q.sharpness)}`;

// ---------- single photo ----------
// "Take a photo" opens the camera directly (capture attribute); "Pick from
// gallery" has no capture attribute, because Android then skips the gallery.
$('single').onchange = $('singleGallery').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  $('singleOut').innerHTML = '<p class="muted">Checking…</p>';
  const row = await check(file, file.name, $('species').value);
  row.objectUrl = URL.createObjectURL(file);
  lastSingle = row;
  rows.push(row);
  rerender();
  e.target.value = '';
};

function renderSingle() {
  if (!lastSingle) return;
  const r = evaluate(lastSingle);
  const pct = (x) => `${Math.round(x * 100)}%`;
  const bar = (x) => `<div class="bar" style="width:${Math.round(x * 100)}%"></div>`;
  $('singleOut').innerHTML = `
    <img class="preview" src="${lastSingle.objectUrl}" alt="">
    <div class="verdict ${r.verdict}">${VERDICT_TEXT_ID[r.verdict]}</div>
    ${r.reason ? `<div>${REASON_TEXT_ID[r.reason]}</div>` : ''}
    <div class="muted">${DISCLAIMER_ID}</div>
    <table>
      <tr><th>healthy</th><td>${pct(r.healthy)}</td><td style="width:50%">${bar(r.healthy)}</td></tr>
      <tr><th>stressed</th><td>${pct(r.stressed)}</td><td>${bar(r.stressed)}</td></tr>
      <tr><th>not a leaf</th><td>${pct(r.not_leaf)}</td><td>${bar(r.not_leaf)}</td></tr>
      <tr><th>gap</th><td colspan="2">${r.gap.toFixed(2)} (healthy if gap >= ${$('healthyMargin').value}, stressed if gap <= -${$('stressedMargin').value})</td></tr>
      <tr><th>photo</th><td colspan="2">${qualityText(lastSingle.quality)}</td></tr>
      <tr><th>time</th><td colspan="2">${Math.round(lastSingle.ms)} ms (${modelCfg.id})</td></tr>
    </table>
    <p class="muted">Best-matching prompts:</p>
    <table>${r.promptScores.slice(0, 5).map((p) => `<tr><td>${p.group}</td><td>${p.text}</td><td>${p.logit.toFixed(1)}</td></tr>`).join('')}</table>`;
}

// ---------- batch ----------
$('batch').onchange = async (e) => {
  const files = [...e.target.files];
  const species = $('species').value;
  for (const [i, f] of files.entries()) {
    $('batchStatus').textContent = `Checking ${i + 1} / ${files.length}…`;
    rows.push(await check(f, f.name, species));
  }
  $('batchStatus').textContent = `Done: ${files.length} photos.`;
  $('csv').disabled = false;
  e.target.value = '';
  rerender();
};

$('sample').onclick = async () => {
  const res = await fetch('../data/labels.csv');
  if (!res.ok) {
    $('batchStatus').textContent = 'No sample set on this server (data/labels.csv not found).';
    return;
  }
  const lines = (await res.text()).trim().split('\n').slice(1);
  $('sample').disabled = true;
  let missing = 0;
  for (const [i, line] of lines.entries()) {
    const [file, species, label] = line.split(',');
    $('batchStatus').textContent = `Checking ${i + 1} / ${lines.length}…`;
    try {
      rows.push(await check(new URL(`../data/photos/${file}`, location.href).href, file, species, label));
    } catch {
      missing++;
    }
  }
  $('batchStatus').textContent = `Done: ${lines.length - missing} sample photos` +
    (missing ? ` (${missing} not found on this server; photos are not published, see data/ATTRIBUTION.md).` : '.');
  $('csv').disabled = false;
  $('sample').disabled = false;
  rerender();
};

function renderBatch() {
  const evaluated = rows.map((r) => ({ ...r, ...evaluate(r) }));
  const labelled = evaluated.filter((r) => r.label === 'healthy' || r.label === 'stressed');
  if (labelled.length) {
    const groups = { all: labelled };
    for (const r of labelled) (groups[r.species] ??= []).push(r);
    const line = ([k, rs]) => {
      const dmg = rs.filter((r) => r.label === 'stressed');
      const ok = rs.filter((r) => r.label === 'healthy');
      const ans = rs.filter((r) => r.verdict !== 'unsure');
      return `<tr><td>${k}</td><td>${rs.length}</td>
        <td>${ans.length ? Math.round((100 * ans.filter((r) => r.verdict === r.label).length) / ans.length) + '%' : '-'}</td>
        <td>${dmg.filter((r) => r.verdict === 'healthy').length}/${dmg.length}</td>
        <td>${ok.filter((r) => r.verdict === 'stressed').length}/${ok.length}</td>
        <td>${Math.round((100 * rs.filter((r) => r.verdict === 'unsure').length) / rs.length)}%</td></tr>`;
    };
    $('summary').innerHTML = `<table><tr><th></th><th>photos</th><th>agreement</th><th>false healthy</th><th>false stressed</th><th>can't tell</th></tr>
      ${Object.entries(groups).map(line).join('')}</table>`;
  }
  const times = rows.map((r) => r.ms).sort((a, b) => a - b);
  $('timing').textContent = times.length ? `Median time per photo: ${Math.round(times[times.length >> 1])} ms (${times.length} photos)` : '';
  $('batchOut').innerHTML = `<table><tr><th>photo</th><th>species</th><th>label</th><th>verdict</th><th>gap</th><th>ms</th><th>photo quality</th></tr>
    ${evaluated.map((r) => `<tr><td>${r.name}</td><td>${r.species}</td><td>${r.label}</td>
      <td class="${r.verdict}">${r.verdict}${r.reason ? ` (${r.reason})` : ''}</td><td>${r.gap.toFixed(2)}</td><td>${Math.round(r.ms)}</td>
      <td>${qualityText(r.quality)}</td></tr>`).join('')}</table>`;
}

function rerender() {
  if (!clip) return;
  renderSingle();
  renderBatch();
}

// ---------- CSV ----------
$('csv').onclick = () => {
  const cfg = verdictCfg();
  const device = `${run.device}/${run.dtype}; webgpu=${hasWebGPU}; cores=${navigator.hardwareConcurrency}; ram=${navigator.deviceMemory ?? '?'}; ${navigator.userAgent}`;
  const head = ['file', 'species', 'label', 'verdict', 'reason', 'gap', 'healthy', 'stressed', 'not_leaf', 'top_prompt', 'ms',
    'width', 'height', 'dark_tenth', 'bright_tenth', 'sharpness', 'model', 'settings', 'device'];
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const body = rows.map((r) => {
    const e = evaluate(r);
    return [r.name, r.species, r.label, e.verdict, e.reason ?? '', e.gap.toFixed(3), e.healthy.toFixed(3), e.stressed.toFixed(3),
      e.not_leaf.toFixed(3), e.promptScores[0].text, Math.round(r.ms), r.quality.width, r.quality.height, r.quality.darkTenth,
      r.quality.brightTenth, r1(r.quality.sharpness), modelCfg.id, JSON.stringify({ ...cfg, quality: $('qualityOn').checked }), device].map(q).join(',');
  });
  const blob = new Blob([[head.join(','), ...body].join('\n')], { type: 'text/csv' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${$('model').value}-test-${Date.now()}.csv` });
  a.click();
};
