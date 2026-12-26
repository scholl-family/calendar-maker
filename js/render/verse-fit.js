// Sizing and placing a Bible verse so it lands on the page whole and readable.
import { FREE } from '../core/util.js';
import { luminance } from '../core/contrast.js';
import { FONTS } from '../core/palettes.js';
import { CW, lay, pal } from '../state/store.js';
import { pbox } from '../state/model.js';
import { bgAt, hardToRead } from './readable.js';
import { tboxHTML } from './sheet.js';

export const VERSE_FONT = 'friendly';
const MIN = 24, EASY = 28, BIG = 40, COMFORT = 660;

export const loadVerseFont = () =>
  document.fonts.load(`700 ${BIG}px ${FONTS[VERSE_FONT][1]}`, 'Aa“”‘’—–').catch(() => {});

// Where new words go on the page she is looking at: the same page as "Add words".
export function verseSpot(state, i, view) {
  // Inside the page's printed border.
  if (FREE(i)) return { on: 'top', which: 'top', area: [60, 60, 980, 730], off: 0 };
  if (view !== 'bot') {
    const [x, y, w, h] = pbox(state.months[i]);
    return { on: 'top', which: 'top', area: [x + 16, y + 16, w - 32, h - 32], off: 0 };
  }
  // The picture column, in its own coordinates; text is measured from the sheet, 34px further in.
  return { on: 'bot', which: 'coll', area: [10, 10, CW(state) - 20, 762], off: 34 };
}

// Draws the words off screen exactly as the page will, so the measurement matches.
function measure(t, then) {
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-20000px;top:0;width:1100px;height:850px;visibility:hidden;font-family:"Atkinson Hyperlegible",sans-serif';
  document.body.append(host);
  try {
    return then((props) => {
      host.innerHTML = tboxHTML({ ...t, ...props, id: 'measure', x: 0, y: 0, rot: 0 });
      return host.firstElementChild;
    });
  } finally {
    host.remove();
  }
}

// Letters as big as leave half the page to the picture; only a long passage may fill it.
// Null when even the smallest letters don't fit.
function fit(text, [, , aw, ah]) {
  const widths = [...new Set([Math.min(COMFORT, aw), Math.min(1000, aw)])];
  const tries = [];
  for (const widest of widths) for (let size = BIG; size >= EASY; size -= 2) tries.push([size, widest, ah / 2]);
  for (let size = EASY; size >= MIN; size -= 2) for (const widest of widths) tries.push([size, widest, ah]);
  return measure({ text, font: VERSE_FONT, color: '#222222' }, (draw) => {
    const natural = {};
    for (const [size, widest, tallest] of tries) {
      natural[size] ??= draw({ size, w: undefined }).offsetWidth;
      const w = Math.max(80, Math.min(widest, natural[size] + 2));
      const el = draw({ size, w });
      if (el.offsetHeight <= tallest && el.offsetWidth <= aw && el.scrollWidth <= el.clientWidth + 1) {
        // Narrow the box while the lines stay as many, so the last one isn't a single word.
        const h = el.offsetHeight;
        let low = Math.max(80, w >> 1), tidy = w;
        while (tidy - low > 6) {
          const mid = (low + tidy) >> 1;
          const at = draw({ size, w: mid });
          if (at.offsetHeight <= h && at.scrollWidth <= at.clientWidth + 1) tidy = mid;
          else low = mid;
        }
        return { size, w: Math.min(w, tidy + 4), h };
      }
    }
    return null;
  });
}

let last = {};
export function fitVerse(text, area) {
  const key = `${area}|${document.fonts.check(`700 ${BIG}px ${FONTS[VERSE_FONT][1]}`)}|${text}`;
  if (last.key !== key) last = { key, fit: fit(text, area) };
  return last.fit;
}

// A picture page still missing a photo prints its frame color there. If that's pale, the words
// must read on it now and on the photo later.
function paleGap(m, i, on) {
  if (on !== 'top' || FREE(i) || m.top) return false;
  if (m.tlay && m.slots.every((s) => s.img || lay(s) !== 'top')) return false;
  return m.frame === 'stripes' || luminance(pal(m).fr) >= 0.4;
}

// White with a shadow over a photo or a dark color, dark letters on light paper.
// Across both, neither can be read everywhere, so a soft white box goes behind dark letters.
export function verseLook(state, i, t, h) {
  let other = 0, all = 0;
  for (const fy of [0.05, 0.25, 0.5, 0.75, 0.95]) {
    for (const fx of [0.03, 0.2, 0.4, 0.6, 0.8, 0.97]) {
      const bg = bgAt(state, i, t.on, t.x + t.w * fx, t.y + h * fy);
      all++;
      if (!bg || luminance(bg) < 0.4) other++;
    }
  }
  const white = { color: '#ffffff', shadow: 1 }, dark = { color: '#333333', shadow: 0 };
  // The box pads 10px more each side and 6px above and below, so the lines still break in the same places.
  const box = { ...dark, bg: 'rgba(255,255,255,.85)', x: t.x - 10, y: t.y - 6, w: t.w + 20 };
  if (paleGap(state.months[i], i, t.on)) return box;
  const reads = (look) => !hardToRead(state, i, { ...t, ...look }, t.w, h);
  if (other >= all * 0.9 && reads(white)) return white;
  if (other <= all * 0.1 && reads(dark)) return dark;
  return box;
}
