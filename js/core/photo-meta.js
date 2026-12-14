// Reads the date taken and camera from a photo's EXIF block (JPEG, HEIC, or any file carrying "Exif\0\0").

const TAG = { make: 0x010f, model: 0x0110, dateTime: 0x0132, exifIfd: 0x8769, original: 0x9003, digitized: 0x9004 };

function parseTiff(b, t) {
  const le = b[t] === 0x49 && b[t + 1] === 0x49;
  if (!le && !(b[t] === 0x4d && b[t + 1] === 0x4d)) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const u16 = (o) => dv.getUint16(o, le);
  const u32 = (o) => dv.getUint32(o, le);
  if (u16(t + 2) !== 42) return null;
  const str = (o, n) => {
    let s = '';
    for (let k = 0; k < n && o + k < b.length; k++) {
      if (!b[o + k]) break;
      s += String.fromCharCode(b[o + k]);
    }
    return s.trim();
  };
  const ifd = (o, want) => {
    const tags = {};
    if (o + 2 > b.length) return tags;
    const n = u16(o);
    for (let k = 0; k < n; k++) {
      const e = o + 2 + k * 12;
      if (e + 12 > b.length) break;
      const tag = u16(e);
      if (!want.includes(tag)) continue;
      const type = u16(e + 2);
      const cnt = u32(e + 4);
      if (type === 2) tags[tag] = str(cnt > 4 ? t + u32(e + 8) : e + 8, cnt);
      else if (type === 4) tags[tag] = u32(e + 8);
    }
    return tags;
  };
  const main = ifd(t + u32(t + 4), [TAG.make, TAG.model, TAG.dateTime, TAG.exifIfd]);
  const ex = main[TAG.exifIfd] ? ifd(t + main[TAG.exifIfd], [TAG.original, TAG.digitized]) : {};
  const out = {};
  const d = /^(\d{4}):(\d\d):(\d\d)/.exec(ex[TAG.original] || ex[TAG.digitized] || main[TAG.dateTime] || '');
  if (d && +d[1] > 1900 && +d[2] >= 1 && +d[2] <= 12 && +d[3] >= 1 && +d[3] <= 31) out.taken = `${d[1]}-${d[2]}-${d[3]}`;
  const make = main[TAG.make] || '';
  const model = main[TAG.model] || '';
  const camera = model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`.trim();
  if (camera) out.camera = camera;
  return out;
}

export function readExif(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i + 14 < b.length; i++) {
    if (b[i] !== 0x45 || b[i + 1] !== 0x78 || b[i + 2] !== 0x69 || b[i + 3] !== 0x66 || b[i + 4] || b[i + 5]) continue;
    try {
      const r = parseTiff(b, i + 6);
      if (r) return r;
    } catch (e) {}
  }
  return {};
}

// takenMonth/takenYear drive the "Jun photos" filter; taken (YYYY-MM-DD) is shown and editable.
export function datedFields(taken) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(taken || '');
  return m ? { taken, takenYear: +m[1], takenMonth: +m[2] - 1 } : {};
}

export function takenText(taken) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(taken || '');
  if (!m) return '';
  return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

// A file the iPad photo picker hands over is stamped with the moment it was picked, so a fresh date says nothing.
export async function readPhotoMeta(f, now = Date.now()) {
  try {
    if (f && f.slice) {
      const r = readExif(new Uint8Array(await f.slice(0, 524288).arrayBuffer()));
      if (r.taken) return { ...r, ...datedFields(r.taken) };
      if (f.lastModified && now - f.lastModified > 10 * 60 * 1000) {
        const d = new Date(f.lastModified);
        if (!Number.isNaN(d.getTime())) return { ...r, takenMonth: d.getMonth(), takenYear: d.getFullYear() };
      }
      return r;
    }
  } catch (e) {}
  return {};
}
