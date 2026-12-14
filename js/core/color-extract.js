import { contrast } from './contrast.js';
import { shade } from './util.js';

const toHex = (r, g, b) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Darken a color smoothly until white text on top has comfortable contrast (>= 4.5).
export function ensureBannerContrast(hex) {
  let c = hex;
  for (let i = 0; i < 8 && contrast('#ffffff', c) < 4.5; i++) {
    c = shade(c, -0.14);
  }
  return c;
}

const paletteCache = new Map();

// Extract up to `count` distinct, harmonious print-friendly colors from a loaded HTMLImageElement.
export function extractPhotoColors(img, count = 4) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return [];
  const cacheKey = `${img.src.slice(0, 48)}|${img.src.length}|${img.src.slice(-32)}|${count}`;
  if (paletteCache.has(cacheKey)) return paletteCache.get(cacheKey);
  try {
    const w = 48;
    const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    // Bucket pixels into quantized RGB bins, favoring rich mid-tone colors over pure white/black.
    const bins = new Map();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 180) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const lum = (max + min) / 2;
      if (lum > 240 || lum < 16) continue;
      const sat = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
      const qr = r >> 4, qg = g >> 4, qb = b >> 4;
      const key = (qr << 8) | (qg << 4) | qb;
      const entry = bins.get(key) || { r: 0, g: 0, b: 0, weight: 0 };
      const weight = 1 + sat * 2.8;
      entry.r += r * weight;
      entry.g += g * weight;
      entry.b += b * weight;
      entry.weight += weight;
      bins.set(key, entry);
    }

    const sorted = [...bins.values()]
      .map((e) => ({ rgb: [e.r / e.weight, e.g / e.weight, e.b / e.weight], weight: e.weight }))
      .sort((a, b) => b.weight - a.weight);

    const chosen = [];
    for (const item of sorted) {
      if (chosen.every((c) => dist(c, item.rgb) > 52)) {
        chosen.push(item.rgb);
        if (chosen.length >= count) break;
      }
    }
    const res = chosen.map(([r, g, b]) => ensureBannerContrast(toHex(r, g, b)));
    if (paletteCache.size > 64) paletteCache.delete(paletteCache.keys().next().value);
    paletteCache.set(cacheKey, res);
    return res;
  } catch (e) {
    return [];
  }
}
