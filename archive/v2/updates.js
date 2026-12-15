const current = document.documentElement.dataset.release;
const button = document.querySelector('#updates');
const notice = document.querySelector('#notice');
const message = document.querySelector('#updateMessage');
const apply = document.querySelector('#apply');
const lang = (en, id) => document.documentElement.lang === 'id' ? id : en;
let running = false;
let ready = false;
function display() {
  notice.hidden = false;
  message.textContent = lang('Update ready. Reloading clears open results.', 'Pembaruan siap. Memuat ulang akan menghapus hasil terbuka.');
  apply.hidden = false;
  ready = true;
}
function inspect() {
  navigator.serviceWorker.controller?.postMessage('version');
}
async function check(manual) {
  if (running || ready) return;
  running = true;
  button.disabled = true;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) throw Error();
    await reg.update();
    inspect();
    const response = await fetch('./release.json?check=' + Date.now(), {cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw Error();
    const next = await response.json();
    if (ready) return;
    if (next.release !== current) {
      notice.hidden = false;
      message.textContent = lang('Update found. Preparing files…', 'Pembaruan tersedia. Menyiapkan berkas…');
      setTimeout(() => {
        if (!ready) message.textContent = lang('Update pending. Check again when online.', 'Pembaruan tertunda. Periksa lagi saat online.');
      }, 30000);
    } else if (manual || !notice.hidden) {
      notice.hidden = false;
      message.textContent = lang('Up to date', 'Versi terbaru');
    }
  } catch {
    if (manual && !ready) {
      notice.hidden = false;
      message.textContent = lang('Cannot check for updates. Try again online.', 'Tidak dapat memeriksa pembaruan. Coba lagi saat online.');
    }
  } finally {
    button.disabled = false;
    running = false;
  }
}
apply.onclick = () => {
  if (document.querySelector('#choices').disabled || document.querySelector('dialog[open]')) {
    message.textContent = lang('Finish your check first.', 'Selesaikan pemeriksaan dulu.');
    return;
  }
  location.reload();
};
button.onclick = () => check(true);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', inspect);
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.source === navigator.serviceWorker.controller && e.data?.release && e.data.release !== current) display();
  });
  navigator.serviceWorker.ready.then(() => { inspect(); check(false); });
  addEventListener('online', () => check(false));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(false); });
} else button.hidden = true;
