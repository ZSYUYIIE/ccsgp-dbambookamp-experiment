// Camera and capture time from a JPEG's EXIF block (the buffer sharp returns as
// metadata().exif). Reads Make (0x010f), Model (0x0110), DateTimeOriginal (0x9003)
// and DateTime (0x0132). Enough for the banana confirmation photos, which came
// from one phone (Xiaomi M2006C3MG).
export function exifInfo(exif) {
  const info = {make: null, model: null, time: null};
  if (!exif || exif.length < 14) return info;
  const t = exif.indexOf('Exif\0\0') === 0 ? 6 : 0;
  const le = exif.toString('latin1', t, t + 2) === 'II';
  const u16 = o => le ? exif.readUInt16LE(t + o) : exif.readUInt16BE(t + o);
  const u32 = o => le ? exif.readUInt32LE(t + o) : exif.readUInt32BE(t + o);
  const ascii = (e) => { const n = u32(e + 4), at = n <= 4 ? e + 8 : u32(e + 8); return exif.toString('latin1', t + at, t + at + n).replace(/\0.*$/s, '').trim(); };
  const found = {};
  const walk = (ifd, depth) => {
    if (ifd <= 0 || t + ifd + 2 > exif.length || depth > 2) return;
    const n = u16(ifd);
    for (let k = 0; k < n; k++) {
      const e = ifd + 2 + 12 * k;
      if (t + e + 12 > exif.length) return;
      const tag = u16(e);
      if (tag === 0x8769) walk(u32(e + 8), depth + 1);
      else if ([0x010f, 0x0110, 0x9003, 0x0132].includes(tag)) found[tag] = ascii(e);
    }
  };
  walk(u32(4), 0);
  info.make = found[0x010f] || null;
  info.model = found[0x0110] || null;
  const s = found[0x9003] ?? found[0x0132];
  if (s && /^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/.test(s)) info.time = s.slice(0, 10).replace(/:/g, '-') + s.slice(10);
  return info;
}

/** 'YYYY-MM-DD HH:MM:SS' or null. */
export const exifTime = exif => exifInfo(exif).time;
