// Collage arrangements that fit any number of photos, and open-space finding for new ones.

// Photos per row, chosen to look hand-made rather than a plain grid.
const ROWS = {
  1: [1], 2: [1, 1], 3: [1, 2], 4: [1, 2, 1], 5: [2, 1, 2], 6: [2, 2, 2],
  7: [2, 2, 3], 8: [2, 3, 3], 9: [3, 3, 3], 10: [2, 3, 2, 3], 11: [3, 2, 3, 3], 12: [3, 3, 3, 3]
};

export function rowPlan(n) {
  if (ROWS[n]) return ROWS[n].slice();
  const r = Math.ceil(n / 3);
  const out = Array(r).fill(Math.floor(n / r));
  for (let i = 0; i < n % r; i++) out[r - 1 - i]++;
  return out;
}

// Rects [x, y, w, h] for n photos inside a W x H area, leaving a band for words when asked.
export function fitLayout(n, W, H, words = '', gap = 10) {
  n = Math.max(1, Math.min(30, Math.round(n) || 1));
  const band = words ? Math.round(Math.min(170, H * 0.22)) : 0;
  const top = words === 'top' ? band + gap : 0;
  const avail = H - band - (words ? gap : 0);
  const plan = rowPlan(n);
  const wt = plan.map((c) => 1 / Math.pow(c, 0.6));
  const sum = wt.reduce((a, b) => a + b, 0);
  const free = avail - gap * (plan.length - 1);
  const hs = wt.map((v) => Math.round(free * v / sum));
  hs[hs.length - 1] += free - hs.reduce((a, b) => a + b, 0);
  const out = [];
  let y = top;
  plan.forEach((c, r) => {
    const fw = W - gap * (c - 1);
    let ws;
    if (c === 2) {
      const a = Math.round(fw * (r % 2 ? 0.44 : 0.56));
      ws = [a, fw - a];
    } else {
      ws = Array(c).fill(Math.floor(fw / c));
      ws[c - 1] += fw - ws.reduce((a, b) => a + b, 0);
    }
    let x = 0;
    ws.forEach((w) => {
      out.push([x, y, w, hs[r]]);
      x += w + gap;
    });
    y += hs[r] + gap;
  });
  return out;
}

const overlap = (a, b) =>
  Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) *
  Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));

// The spot for a w x h photo inside area [ax, ay, aw, ah] that covers the least of what's already there.
// Anything in `clear` is only covered when there is no way around it.
export function freeSpot(rects, w, h, area, clear = []) {
  const [ax, ay, aw, ah] = area;
  w = Math.min(w, aw);
  h = Math.min(h, ah);
  const cx = ax + (aw - w) / 2;
  const cy = ay + (ah - h) / 2;
  let best = null;
  const step = Math.max(10, Math.round(Math.min(aw, ah) / 24));
  for (let y = ay; y <= ay + ah - h; y += step) {
    for (let x = ax; x <= ax + aw - w; x += step) {
      const r = [x, y, w, h];
      const cover = rects.reduce((a, o) => a + overlap(r, o), 0);
      const dist = Math.hypot(x - cx, y - cy);
      const score = cover * 10 + dist + clear.reduce((a, o) => a + overlap(r, o), 0) * 1e4;
      if (!best || score < best.score) best = { x: Math.round(x), y: Math.round(y), score, cover };
    }
  }
  return best ? { x: best.x, y: best.y, w, h, clear: best.cover === 0 } : { x: ax, y: ay, w, h, clear: false };
}
