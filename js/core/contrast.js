// Color math for readability checks (WCAG relative luminance).

export function parseColor(c) {
  if (!c) return null;
  if (Array.isArray(c)) return c.length > 3 ? c : [...c, 1];
  const s = String(c).trim().toLowerCase();
  if (s === 'transparent') return [0, 0, 0, 0];
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((x) => x + x).join('');
    const v = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
    return [...v, h.length === 8 ? parseInt(h.substr(6, 2), 16) / 255 : 1];
  }
  m = s.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  if (s === 'white') return [255, 255, 255, 1];
  if (s === 'black') return [0, 0, 0, 1];
  return null;
}

// Paint a (possibly see-through) color over a solid one.
export function over(top, under) {
  const a = parseColor(top);
  const b = parseColor(under) || [255, 255, 255, 1];
  if (!a) return b;
  const k = a[3];
  return [0, 1, 2].map((i) => Math.round(a[i] * k + b[i] * (1 - k))).concat(1);
}

export function luminance(c) {
  const v = Array.isArray(c) ? c : parseColor(c);
  if (!v) return 1;
  const [r, g, b] = v.slice(0, 3).map((x) => {
    const y = x / 255;
    return y <= 0.03928 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// Big calendar words stay readable well below body-text rules; a shadow lifts light letters off a light ground.
export function readableOn(t, bg) {
  const fill = t.bubble ? [255, 255, 255, 1] : t.bg ? over(t.bg, bg) : parseColor(bg);
  let c = contrast(t.color || '#ffffff', fill);
  if (t.outline && !t.bubble) c = Math.max(c, contrast(t.outline, fill));
  const light = luminance(t.color || '#ffffff') > 0.45;
  const need = t.shadow && light && !t.bubble && !t.bg ? 1.5 : 2.2;
  return c >= need;
}
