import { FREE } from '../core/util.js';
import { readableOn } from '../core/contrast.js';
import { JOIN, joinColor, squarePaper } from '../core/palettes.js';
import { CW, GS, lay, pal } from '../state/store.js';
import { pbox } from '../state/model.js';

const inside = (x, y, r) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];

// The solid color behind a point on a page, or null where it's a photo or pattern (no fair answer there).
export function bgAt(state, i, which, x, y) {
  const m = state.months[i];
  const p = pal(m);
  const paper = p.paper || '#ffffff';
  const free = FREE(i);

  for (const s of m.slots) {
    if (!s.img) continue;
    const L = lay(s);
    if (!free && (which === 'top') !== (L === 'top')) continue;
    const off = !free && L === 'coll' ? 34 : 0;
    if (inside(x, y, [s.x + off, s.y + off, s.w, s.h])) return null;
  }

  if (free) return (m.bg || 'none') === 'full' ? p.fr : paper;

  if (which === 'top') {
    if (!inside(x, y, [40, 34, 1020, 782])) return paper;
    if ((m.top || m.tlay) && inside(x, y, pbox(m))) return null;
    if (!m.top && !m.tlay && inside(x, y, pbox(m))) return null;
    return m.frame === 'stripes' ? null : p.fr;
  }

  const cw = CW(state);
  if (inside(x, y, [34, 34, cw, 782])) return p.soft;
  const gl = 34 + cw + 16;
  if (inside(x, y, [gl, 34, 1066 - gl, 96])) return p.fr;
  if (inside(x, y, [gl, 130, 1066 - gl, 37])) return '#ffffff';
  if (inside(x, y, [gl, 167, 1066 - gl, 649])) {
    return squarePaper(GS(state).paper, p);
  }
  if (GS(state).sides === 'joined' && inside(x, y, [JOIN.x, JOIN.y, JOIN.w, JOIN.h])) return joinColor(p);
  return paper;
}

// Sample across the words; two or more spots that blend into what's behind them means hard to read.
export function hardToRead(state, i, t, w, h) {
  if (!(t.text || '').trim()) return false;
  const which = t.on === 'bot' ? 'bot' : 'top';
  let bad = 0;
  for (const fy of [0.3, 0.5, 0.7]) {
    for (let k = 0; k < 9; k++) {
      const x = t.x + 8 + (w - 16) * (k / 8);
      const y = t.y + h * fy;
      const bg = bgAt(state, i, which, x, y);
      if (bg && !readableOn(t, bg)) bad++;
    }
  }
  return bad >= 2;
}

export function hardToReadEl(state, i, t) {
  const el = document.querySelector(`.tbox[data-t="${t.id}"]`);
  if (!el) return false;
  return hardToRead(state, i, t, el.offsetWidth, el.offsetHeight);
}
