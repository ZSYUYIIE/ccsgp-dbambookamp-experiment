import { GROUPS } from './verdict.js';
import { measureQuality, checkQuality } from './quality.js';
import { REASON_TEXT_ID } from './texts-id.js';
import { trainedScores } from './trained-score.js';

const $ = id => document.getElementById(id);
const asset = file => new URL(file,import.meta.url).href;
const plants = [...document.querySelectorAll('[name=plant]')];
const rows = [];
let id = navigator.language.startsWith('id');
const t = (en, indo) => id ? indo : en;
const labels = {
  healthy: ['Healthy', 'Sehat'],
  stressed: ['Stressed or damaged', 'Stres atau rusak'],
  not_leaf: ['Not a leaf', 'Bukan daun'],
};
const advice = {
  too_small: 'Take a higher resolution photo with your camera.',
  too_dark: 'Move to a brighter spot and try again.',
  too_bright: 'Move out of direct sunlight and try again.',
  blurry: 'Hold the camera steady and tap the leaf to focus.',
};

function showPlant() {
  const index = plants.findIndex(p => p.checked);
  const other = plants[index].value === 'other';
  $('otherNote').hidden = !other;
  $('mode').querySelector('[value=mobile]').disabled = other;
  const species = plants[index].value;
  const extension = ['mango', 'guava', 'citrus'].includes(species) ? '.webp' : '.jpg';
  $('plant').src = asset(other ? 'icon-192.png' : species + extension);
  $('number').textContent = t('Fig. ', 'Gbr. ') + String(index + 1).padStart(2, '0');
  $('caption').textContent = plants[index].nextElementSibling.textContent;
}
function translate() {
  document.documentElement.lang = t('en', 'id');
  $('lang').innerHTML = t('<b>EN</b> / ID', 'EN / <b>ID</b>');
  for (const el of document.querySelectorAll('[data-id]')) {
    el.dataset.en ??= el.textContent;
    el.textContent = t(el.dataset.en, el.dataset.id);
  }
  showPlant();
  render();
}
$('lang').onclick = () => { id = !id; translate(); showState(state); };
$('tips').onclick = () => $('tipsDialog').showModal();
plants.forEach(p => p.onchange = () => {
  showPlant();
  if (p.value === 'other' && $('mode').value !== 'siglip') {
    $('mode').value = 'siglip';
    setup();
  }
});
translate();

let active, config, RawImage, state, trained;
const offlineShell = (async () => {
  if (!('serviceWorker' in navigator)) return;
  await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
  }
})();
// Attach a handler immediately while setup awaits the same promise.
offlineShell.catch(console.error);
let installPrompt;
addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  $('install').hidden = false;
});
$('install').onclick = async () => {
  await installPrompt?.prompt();
  installPrompt = null;
  $('install').hidden = true;
};
addEventListener('appinstalled', () => { $('install').hidden = true; });
const size = { mobile: 2.6, siglip: 100 };
const settingsFor = key => key === 'mobile' ? config.model : config.compareModels[key];

function showState(next) {
  state = next;
  const busy = state === 'opening' || state === 'loading';
  $('choices').disabled = $('lang').disabled = busy;
  $('photos').disabled = state !== 'ready';
  $('setup').hidden = busy || state === 'ready';
  $('setup').textContent = state === 'failed' ? t('Try again', 'Coba lagi')
    : t('Download', 'Unduh') + ' · ' + size[$('mode').value] + ' MB';
  $('progress').hidden = state !== 'loading';
  $('progress').removeAttribute('value');
  $('status').classList.toggle('ready', state === 'ready');
  $('status').textContent = {
    opening: t('Preparing…', 'Menyiapkan…'),
    loading: t('Preparing…', 'Menyiapkan…'),
    download: t('Use Wi-Fi for this first download.', 'Gunakan Wi-Fi untuk unduhan pertama.'),
    failed: t('Setup failed. Check your connection.', 'Periksa koneksi dan coba lagi.'),
    ready: t('Ready to check', 'Siap memeriksa'),
  }[state];
}

// Only auto-open a complete download for this exact revision and precision.
async function cached(cfg) {
  if (!window.caches || cfg.dtype !== 'q8') return false;
  if (cfg.url) {
    const cache = await caches.open('cek-daun-mobile-model-v1');
    const url = asset(cfg.url);
    if (await cache.match(url)) return true;
    const old = await cache.match(new URL('../../mobile-test/models/mobilenet-v2.onnx',import.meta.url));
    if (!old) return false;
    const digest = await crypto.subtle.digest('SHA-256',await old.clone().arrayBuffer());
    if (Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('') !== cfg.sha256) return false;
    await cache.put(url,old);
    return true;
  }
  const cache = await caches.open('transformers-cache');
  const urls = new Set((await cache.keys()).map(r => r.url));
  const base = 'https://huggingface.co/' + cfg.id + '/resolve/' + cfg.revision + '/';
  return ['config.json','preprocessor_config.json','onnx/vision_model_quantized.onnx'].every(file => urls.has(base + file));
}

async function setup(download = false) {
  const key = $('mode').value;
  if (active?.key === key) return showState('ready');
  showState('opening');
  try {
    await offlineShell;
    if (download) await navigator.storage?.persist?.().catch(() => false);
    config ??= await (await fetch(asset('prompts.json'))).json();
    trained ??= await (await fetch(asset('trained-heads.json'))).json();
    const cfg = settingsFor(key);
    const weights = trained[key];
    if (weights.model.id !== cfg.id || weights.model.revision !== cfg.revision || weights.model.dtype !== cfg.dtype) {
      throw new Error('Trained weights do not match the configured model');
    }
    if (!download && !await cached(cfg).catch(() => false)) return showState('download');
    showState('loading');
    const library = await import('@huggingface/transformers');
    library.env.allowLocalModels = false;
    library.env.useBrowserCache = true;
    RawImage = library.RawImage;
    if (active) await active.model.dispose();
    active = null;
    const { loadVision } = await import('./vision.js');
    const files = new Map();
    function onProgress(p) {
      if (!download || state !== 'loading' || p.status !== 'progress' || !p.loaded) return;
      files.set(p.file, p.loaded);
      const mb = Math.floor([...files.values()].reduce((sum, bytes) => sum + bytes, 0) / 1e6);
      $('progress').max = size[key];
      $('progress').value = mb;
      $('status').textContent = t('Downloading', 'Mengunduh') + '… ' + mb + ' / ' + size[key] + ' MB';
    }
    const model = await loadVision({ key, url:cfg.url, sha256:cfg.sha256, modelId: cfg.id, revision: cfg.revision, dtype: cfg.dtype, device: 'wasm', onProgress });
    active = { key, model, weights };
    showState('ready');
  } catch (error) {
    console.error(error);
    showState('failed');
  }
}

$('mode').onchange = () => setup();
$('setup').onclick = () => setup(true);
setup();

async function check(files, key, species) {
  if (species === 'other' && key !== 'siglip') throw new Error('Other plants requires Detailed check');
  $('choices').disabled = $('lang').disabled = true;
  $('status').classList.remove('ready');
  let unreadable = 0;
  try {
    for (const [i,file] of files.entries()) {
      const progress = t('Checking photo ', 'Memeriksa foto ') + (i+1) + ' / ' + files.length + '…';
      $('status').textContent = progress;
      let image;
      try {
        image = await RawImage.fromBlob(file);
      } catch {
        unreadable++;
        continue;
      }
      const q = checkQuality(measureQuality(image), config.quality);
      let scores = null;
      if (q.ok) {
        $('status').textContent = progress;
        const { emb } = await active.model.embedImage(image);
        const condition = trainedScores(emb, active.weights.heads[species]);
        const leaf = trainedScores(emb, active.weights.leaf).healthy;
        scores = { ...condition, not_leaf: 1 - leaf };
      }
      rows.unshift({ name:file.name, url:URL.createObjectURL(file), species, key, scores, reason: q.reason, scoring:document.documentElement.dataset.release + '-' + key });
    }
    $('status').textContent = unreadable ? t('Unreadable photos', 'Foto tidak terbaca') + ' (' + unreadable + ')' : '';
  } catch (error) {
    console.error(error);
    $('status').textContent = t('Check interrupted. Check your connection and try again.', 'Pemeriksaan terhenti. Periksa koneksi dan coba lagi.');
  } finally {
    $('choices').disabled = $('lang').disabled = false;
    render();
    if (!$('status').textContent) {
      showState('ready');
      $('results').scrollIntoView({ block: 'start' });
    }
  }
}

let cameraStream;
const cameraDialog = $('cameraDialog');
function stopCamera() {
  cameraStream?.getTracks().forEach(track => track.stop());
  cameraStream = null;
  $('cameraVideo').srcObject = null;
  $('captureFrame').disabled = true;
}
cameraDialog.addEventListener('close', stopCamera);
$('closeCamera').onclick = () => cameraDialog.close();
$('camera').onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia) return $('capture').click();
  cameraDialog.showModal();
  $('cameraStatus').textContent = t('Opening camera…', 'Membuka kamera…');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (!cameraDialog.open) { stream.getTracks().forEach(track => track.stop()); return; }
    cameraStream = stream;
    const video = $('cameraVideo');
    video.srcObject = stream;
    await video.play();
    if (!cameraDialog.open) return stopCamera();
    $('captureFrame').disabled = false;
    $('cameraStatus').textContent = '';
  } catch (error) {
    stopCamera();
    $('cameraStatus').textContent = t('Camera unavailable. Allow camera access, or use Choose photo.', 'Kamera tidak tersedia. Izinkan akses kamera, atau pilih foto.');
  }
};
$('captureFrame').onclick = async () => {
  $('captureFrame').disabled = true;
  const video = $('cameraVideo');
  if (!video.videoWidth || !video.videoHeight) {
    $('captureFrame').disabled = false;
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .95));
  cameraDialog.close();
  if (blob) check([new File([blob], 'camera-' + Date.now() + '.jpg', { type: 'image/jpeg' })], $('mode').value, plants.find(p => p.checked).value);
};

for (const [button, input] of [['gallery','files'], ['batch','multiple']]) {
  $(button).onclick = () => $(input).click();
  $(input).onchange = e => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.length) check(files, $('mode').value, plants.find(p => p.checked).value);
  };
}
$('capture').onchange = e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) check([file], $('mode').value, plants.find(p => p.checked).value);
};

function render() {
  $('results').hidden = !rows.length;
  $('list').replaceChildren(...rows.map(r => {
    const article = document.createElement('article');
    const img = new Image();
    img.loading = 'lazy';
    img.src = r.url;
    img.alt = r.name;
    const text = document.createElement('div');
    const meta = document.createElement('span');
    const plant = plants.find(p => p.value === r.species).nextElementSibling.textContent;
    const mode = [...$('mode').options].find(o => o.value === r.key).textContent;
    meta.textContent = [plant, mode, t('Trained', 'Terlatih'), r.name].filter(Boolean).join(' · ');
    text.append(meta);
    if (r.scores) {
      const format = new Intl.NumberFormat(t('en', 'id'), { style: 'percent', maximumFractionDigits: 1 });
      for (const group of GROUPS) {
        if (group === 'healthy' || group === 'not_leaf') {
          const heading = document.createElement('p');
          heading.className = 'score-heading';
          heading.textContent = group === 'healthy' ? t('Leaf condition', 'Kondisi daun') : t('Photo match', 'Kecocokan foto');
          text.append(heading);
        }
        const line = document.createElement('div');
        line.className = 'score';
        const value = document.createElement('b');
        const score = r.scores[group];
        value.textContent = score > 0 && score < .001 ? '<' + format.format(.001)
          : score < 1 && score > .999 ? '>' + format.format(.999) : format.format(score);
        const bar = document.createElement('div');
        bar.className = 'track';
        const fill = document.createElement('div');
        fill.style.width = (score * 100) + '%';
        bar.append(fill);
        line.append(t(...labels[group]), value, bar);
        text.append(line);
      }
    } else {
      text.append(document.createElement('br'), t(advice[r.reason], REASON_TEXT_ID[r.reason]));
    }
    article.append(img, text);
    return article;
  }));
}

$('export').onclick = () => {
  const quote = v => '"' + String(v ?? '').replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"','""') + '"';
  const lines = rows.map(r => [r.name,r.species,r.key,r.scoring,...GROUPS.map(group => r.scores?.[group]),r.reason,'healthy/stressed conditional on leaf; not_leaf separate'].map(quote).join(','));
  const blob = new Blob([['file,species,model,scoring,healthy,stressed,not_leaf,photo_issue,score_scope', ...lines].join('\r\n')], { type:'text/csv' });
  const link = Object.assign(document.createElement('a'), { href:URL.createObjectURL(blob), download:'cek-daun.csv' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};


