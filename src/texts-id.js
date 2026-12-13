// All Indonesian text shown to farm staff, in one place so it is easy to edit.
// DRAFT: the farm owner should approve the wording (especially the verdicts).

export const VERDICT_TEXT_ID = {
  healthy: 'Terlihat sehat',
  stressed: 'Ada tanda stres/kerusakan',
  unsure: 'Tidak dapat dipastikan',
};

// What to do next. No treatment advice on purpose: the tool only describes what is visible.
export const NEXT_STEP_ID = {
  healthy: 'Tetap rawat dan pantau tanaman seperti biasa.',
  stressed: 'Tunjukkan daun atau tanaman ini kepada pengawas kebun.',
  unsure: 'Ambil foto ulang. Jika masih tidak jelas, tanyakan kepada pengawas kebun.',
};

export const REASON_TEXT_ID = {
  not_leaf: 'Foto ini sepertinya bukan daun. Ambil foto ulang dari dekat.',
  close: 'Hasilnya kurang jelas. Coba foto ulang dengan cahaya yang lebih terang.',
  // Photo-quality check (src/quality.js): the model is not run for these.
  too_small: 'Foto terlalu kecil. Ambil foto ulang dengan kamera HP, jangan memakai tangkapan layar.',
  too_dark: 'Foto terlalu gelap. Ambil foto ulang di tempat yang lebih terang.',
  too_bright: 'Foto terlalu terang. Hindari sinar matahari langsung, lalu ambil foto ulang.',
  blurry: 'Foto buram. Pegang HP dengan diam, ketuk layar pada daun agar fokus, lalu ambil foto ulang.',
};

export const DISCLAIMER_ID = 'Pemeriksaan awal, bukan diagnosis.';

export const UI_ID = {
  appTitle: 'Cek Daun',
  appSubtitle: 'Pemeriksaan awal kesehatan daun',
  // First-run download
  setupTitle: 'Unduh data pemeriksaan',
  setupBody: 'Aplikasi perlu mengunduh data sekali saja (sekitar {mb} MB). Gunakan Wi-Fi kantor. Setelah itu aplikasi bisa dipakai tanpa internet.',
  setupButton: 'Unduh sekarang',
  downloading: 'Mengunduh… {done} / {total} MB',
  preparing: 'Menyiapkan…',
  offlineNoModel: 'Data pemeriksaan belum ada di HP ini. Sambungkan ke Wi-Fi, lalu tekan "Unduh sekarang".',
  downloadFailed: 'Unduhan gagal. Periksa koneksi Wi-Fi, lalu coba lagi.',
  loadFailed: 'Data pemeriksaan tidak bisa dibuka. Tekan "Unduh sekarang" untuk mengunduh ulang. Pesan teknis: {msg}',
  // Species
  chooseSpecies: 'Pilih tanaman',
  // Photo
  photoTitle: 'Foto satu daun',
  photoTips: [
    'Satu daun memenuhi layar.',
    'Jarak sekitar 15–30 cm.',
    'Cahaya terang, tidak buram.',
    'Foto bagian atas daun.',
  ],
  takePhoto: 'Ambil foto',
  pickPhoto: 'Pilih dari galeri',
  checking: 'Memeriksa…',
  photoUnreadable: 'Foto tidak bisa dibaca. Coba ambil foto lagi.',
  // Result
  checkAgain: 'Foto daun lain',
  retake: 'Ambil foto ulang',
  changeSpecies: 'Ganti tanaman',
  back: 'Kembali',
  details: 'Detail teknis',
  // Footer
  offlineReady: 'Siap dipakai tanpa internet.',
  offlineNow: 'Sedang offline.',
};

export const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
