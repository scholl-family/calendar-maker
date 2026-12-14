// Strip pictures live in the regular calendar grid. Their order and crops are
// saved, but their frames are measured afresh each time the dates change.
import { app, src } from '../state/store.js';
import { compose } from './compose.js';

export const STRIP_LIMIT = 6;

function overlaps(a, b, tolerance = 0) {
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > tolerance &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > tolerance;
}

// Check actual characters, not the empty space in a multi-column list.
// A transparent corner can still trigger this advisory.
export function gridOverlap(grid) {
  const overlays = [...grid.closest('.sheet').querySelectorAll('.layer .slot.full,.flist')]
    .map(el => ({ rect: el.getBoundingClientRect(), index: el.dataset.s == null ? null : +el.dataset.s }));
  if (!overlays.length) return null;
  const range = document.createRange();
  const tolerance = 2 * grid.getBoundingClientRect().width / grid.offsetWidth;
  for (const el of grid.querySelectorAll('.n,.nt,.hol,.lists p,.lists h4')) {
    range.selectNodeContents(el);
    for (const r of range.getClientRects()) {
      const hit = overlays.find(p => overlaps(p.rect, r, tolerance));
      if (hit) return { el, index: hit.index };
    }
  }
  return null;
}

// Offer to bring loose, uncaptioned snapshots into a strip. Never silently
// take over an existing composition, a caption, locked art or a cutout.
export function loosePhotos(m, sheet) {
  const runs = [...sheet.querySelectorAll('[data-run]')].map(el => el.getBoundingClientRect());
  return [...sheet.querySelectorAll('.layer .slot.full')].filter(el => {
    const s = m.slots[el.dataset.s];
    if (s.lock || s.cap || s.round || (s.shape && s.shape !== 'rect') || src(s.img)?.startsWith('data:image/png')) return false;
    const r = el.getBoundingClientRect();
    const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
    return runs.some(b => x > b.left && x < b.right && y > b.top && y < b.bottom);
  }).map(el => m.slots[el.dataset.s]).sort((a, b) => Math.abs(a.y - b.y) < 20 ? a.x - b.x : a.y - b.y);
}

export function drawStrip(m, sheet) {
  const photos = m.strip || [];
  if (!photos.length) return;
  const obstacles = [...sheet.querySelectorAll('.layer .slot.full,.flist,.tbox')].map(el => el.getBoundingClientRect());
  const runs = [...sheet.querySelectorAll('[data-run]')].filter(el =>
    (el.dataset.run === 'row') === (m.stripAt === 'row') && !el.textContent.trim() && !obstacles.some(b => overlaps(el.getBoundingClientRect(), b)));
  if (m.stripAt === 'end') runs.reverse();
  // Use the preferred end when possible. Keep one continuous strip, with
  // at least a square per picture. Excess pictures stay in the editor.
  const capacity = el => +el.dataset.room;
  const target = runs.find(el => capacity(el) >= photos.length) ||
    runs.sort((a, b) => capacity(b) - capacity(a))[0];
  if (!target?.clientWidth) return;
  const visible = photos.slice(0, capacity(target));
  target.classList.add('photo-strip');
  for (let i = 0; i < visible.length; i++) {
    const frame = document.createElement('span');
    frame.className = 'strip-frame';
    frame.dataset.pic = i;
    if (!app.readonlyRender) {
      frame.tabIndex = 0;
      frame.setAttribute('role', 'button');
      frame.setAttribute('aria-label', 'Edit strip picture ' + (i + 1));
      frame.classList.toggle('sel', app.sel?.k === 'strip' && app.sel.i === i);
    }
    target.append(frame);
  }
  // A single portrait in six blank squares should not become a panorama.
  target.style.setProperty('--max-frame', Math.round((target.clientHeight - 12) * 1.6) + 'px');
  for (const el of target.children) {
    const url = compose({ ...photos[el.dataset.pic], w: el.clientWidth, h: el.clientHeight, nob: true });
    if (url) el.style.backgroundImage = `url('${url}')`;
  }
}

// A birthday list can move into a row already decorated with artwork.
// Use the widest clear part of that row before measuring the type.
export function reserveListSpace(sheet) {
  const art = [...sheet.querySelectorAll('.layer .slot.full,.tbox')].map(el => el.getBoundingClientRect());
  if (!art.length) return;
  for (const list of sheet.querySelectorAll('.days .lists')) {
    if (!list.textContent.trim() || !list.offsetWidth) continue;
    const r = list.getBoundingClientRect();
    const scale = r.width / list.offsetWidth;
    const blocked = art.filter(b => overlaps(r, b)).sort((a, b) => a.left - b.left);
    if (!blocked.length) continue;
    let left = r.left, start = left, width = 0;
    for (const b of [...blocked, { left: r.right, right: r.right }]) {
      if (b.left - left > width) { start = left; width = b.left - left; }
      left = Math.max(left, b.right);
    }
    if (width < 140 * scale) continue;
    list.style.paddingLeft = (start - r.left) / scale + 5 + 'px';
    list.style.paddingRight = (r.right - start - width) / scale + 5 + 'px';
    list.classList.add('compact');
  }
}
