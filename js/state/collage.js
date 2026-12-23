import { fitLayout } from '../core/arrange.js';
import { lay } from './store.js';

export const isCollage = s => lay(s) === 'coll';

// Split a free rectangle around a lock into non-overlapping bands. Keep
// full-width bands above and below so a locked portrait leaves a regular grid.
function carve([x, y, w, h], s, gap) {
  const l = Math.max(x, s.x - gap), r = Math.min(x + w, s.x + s.w + gap);
  const t = Math.max(y, s.y - gap), b = Math.min(y + h, s.y + s.h + gap);
  if (l >= r || t >= b) return [[x, y, w, h]];
  return [[x, y, w, t - y], [x, b, w, y + h - b], [x, t, l - x, b - t], [r, t, x + w - r, b - t]]
    .filter(a => a[2] >= 40 && a[3] >= 40);
}

// Prefer a generous spot over packing small slivers beside a locked frame.
function fitAroundLocks(n, areas, gap) {
  const groups = areas.map(([x, y, w, h]) => ({ x, y, w, h, frames: [] }));
  for (let i = 0; i < n; i++) {
    let best, next, high = 0;
    for (const a of groups) {
      const frames = fitLayout(a.frames.length + 1, a.w, a.h, '', gap);
      if (frames.some(f => f[2] < 40 || f[3] < 40)) continue;
      const score = a.w * a.h / frames.length;
      if (score > high) { best = a; next = frames; high = score; }
    }
    if (!best) return null;
    best.frames = next;
  }
  return groups.flatMap(a => a.frames.map(([x, y, w, h]) => [x + a.x, y + a.y, w, h]));
}

// Text uses sheet coordinates, while collage slots start inside the margin.
// Link only the words the user saw on this picture, by stable text id.
export function wordsOn(m, s) {
  return m.texts.filter(t => t.on === 'bot' && !t.lock && t.text.trim() &&
    t.x >= s.x + 34 && t.x < s.x + 34 + s.w && t.y >= s.y + 34 && t.y < s.y + 34 + s.h);
}

export function linkWords(m, s, ids) {
  for (const other of m.slots) {
    if (!other.labels) continue;
    other.labels = other.labels.filter(id => !ids.includes(id));
    if (!other.labels.length) delete other.labels;
  }
  if (ids.length) s.labels = ids;
  else delete s.labels;
}

export function moveWords(texts, old, frame) {
  if (!old.labels?.length) return;
  for (const t of texts) {
    if (t.lock || !old.labels.includes(t.id)) continue;
    t.x += frame.x - old.x;
    t.y += frame.y - old.y;
  }
}

export function collageOptions(m) {
  if (m.arrangement) return { ...m.arrangement };
  const pics = m.slots.filter(s => isCollage(s) && s.img);
  return { gap: 9, room: '', band: 170, position: 'top', borders: pics.length && pics.every(s => s.nob) ? 'off' : 'keep' };
}

// Plan against copies. Cancel, a failed fit and previewing have no side effects.
// Existing photo objects carry their crops, captions, shapes and linked words.
export function planCollage(m, width, options, main = m.slots.find(s => s.featured), preset = null) {
  const { gap, room, band, position, borders } = options;
  const coll = m.slots.filter(isCollage);
  const locks = coll.filter(s => s.lock);
  const photos = coll.filter(s => s.img && !s.lock);
  const movable = photos.length || locks.some(s => s.img) ? photos : coll.filter(s => !s.lock);
  const featured = main && movable.includes(main) && main.img ? main : null;
  const others = movable.filter(s => s !== featured);
  const texts = m.texts.map(t => ({ ...t }));
  const placed = [];
  const put = (s, [x, y, w, h, round]) => {
    const next = { cap: '', img: null, ...s, x, y, w, h };
    if (s) moveWords(texts, s, next);
    if (featured && s === featured && !preset) next.featured = true;
    else delete next.featured;
    if (preset) { delete next.shape; next.round = !!round; }
    if (borders !== 'keep') next.nob = borders === 'off';
    placed.push(next);
  };

  if (preset) {
    if (locks.length || photos.length > preset.length) return null;
    preset.forEach(([x, y, w, h, round], i) => put(photos[i], [Math.round(x * width / 450), y, Math.round(w * width / 450), h, round]));
  } else {
    const n = others.length || (!coll.length ? 6 : 0);
    if (n > 30) return null;
    const margin = room ? band : 0;
    const top = room === 'top' ? margin : 0;
    let areas = [[0, top, width, 782 - margin]];
    for (const lock of locks) areas = areas.flatMap(a => carve(a, lock, gap));
    if (featured) {
      const a = areas.sort((a, b) => b[2] * b[3] - a[2] * a[3])[0];
      if (!a) return null;
      const h = n ? Math.min(282, Math.floor(a[3] * .55)) : a[3];
      if (h < 40) return null;
      const y = position === 'bottom' ? a[1] + a[3] - h : a[1];
      put(featured, [a[0], y, a[2], h]);
      if (position !== 'bottom') a[1] += h + gap;
      a[3] -= h + gap;
    }
    const rects = fitAroundLocks(n, areas, gap);
    if (!rects) return null;
    rects.forEach((r, i) => put(others[i], r));
  }
  const fixed = locks.map(s => {
    if (!featured || !s.featured) return s;
    const copy = { ...s };
    delete copy.featured;
    return copy;
  });
  const slots = [...placed, ...fixed, ...m.slots.filter(s => !isCollage(s))];
  return { slots, texts, arrangement: preset ? undefined : { ...options } };
}

export function removeSlot(m, i, width) {
  const [removed] = m.slots.splice(i, 1);
  if (!removed?.img || !m.arrangement || !isCollage(removed)) return;
  const remaining = m.slots.filter(isCollage);
  if (!remaining.length || remaining.some(s => !s.img)) return;
  const next = planCollage(m, width, m.arrangement);
  if (next) Object.assign(m, next);
}

// Keep the two frames, their borders and their roles in the layout. The
// picture takes its own crop, captions and explicitly linked words with it.
export function swapPictures(m, a, b) {
  if (!a || !b || a.lock || b.lock || !isCollage(a) || !isCollage(b)) return;
  moveWords(m.texts, a, b);
  moveWords(m.texts, b, a);
  for (const key of ['img', 'contain', 'zoom', 'px', 'py', 'cap', 'capPos', 'capBg', 'capSize', 'capCol', 'capAl', 'labels']) {
    const left = a[key], right = b[key];
    if (left === undefined) delete b[key];
    else b[key] = left;
    if (right === undefined) delete a[key];
    else a[key] = right;
  }
}

export function removeWords(m, id) {
  m.texts = m.texts.filter((t) => t.id !== id);
  for (const slot of m.slots) {
    if (slot.labels) slot.labels = slot.labels.filter((x) => x !== id);
    if (!slot.labels?.length) delete slot.labels;
  }
}
