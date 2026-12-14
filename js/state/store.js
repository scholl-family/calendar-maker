import { FREE } from '../core/util.js';
import { PALS } from '../core/palettes.js';
import { SAMPLE } from '../core/sample.js';

export const STN = {
  done:  'Finished',
  ready: 'Started',
  part:  'Started',
  empty: 'Not yet'
};

export const app = {
  S: null,
  imgs: {},
  thumbs: {},
  CALS: [],
  CID: null,
  LIB: [],
  exampleLib: [],
  OTHER: {},
  hist: [],
  fut: [],
  sel: null,
  cropMode: false,
  skipSide: false,
  readonlyRender: false,
  saveFail: false,
  storeErr: false,
  lastErr: '',
  libUnused: false,
  PV: 'top',
  dayVisit: null,
  ZOOM: null,
  openSec: new Set(),
  hooks: {
    render: () => {},
    renderSide: () => {},
    openOverview: () => {},
    closeOv: () => {},
    inOv: () => false,
    openCals: () => {},
    openDlg: () => {},
    closeDlg: () => {},
    toast: () => {},
    fit: () => {}
  }
};

export const M = (state = app.S) => state.months[state.cur];
export const pal = (m) => m.custom || PALS[m.pal] || PALS.cranberry;
export const GS = (state = app.S) => state.gs || (state.gs = {});
export const CW = (state = app.S) => ({ n: 520, m: 450, w: 390 }[GS(state).wide] || 450);
export const PAGES = (state = app.S) => {
  const ded = state.ded && state.months[14];
  if (ded && state.dedAt === 'front') return [12, 14, ...(state.months[15] ? [15] : []), ...Array(12).keys(), 13];
  return [12, ...Array(12).keys(), ...(ded ? [14] : []), 13];
};
export const curText = () => (app.sel && app.sel.k === 'text' ? M().texts.find((t) => t.id === app.sel.id) : null);
export const shp = (s) => s.shape || (s.round ? 'oval' : 'rect');
export const lay = (s) => s.on || 'coll';
export const calName = (state = app.S) => (state.demo ? 'Example calendar' : state.year + ' calendar');

export const src = (id) => (!id ? null : (SAMPLE[id] || app.imgs[id] || null));
export const tsrc = (id) => app.thumbs[id] || src(id);

export function sig(m, state = app.S) {
  const i = Object.keys(state.months).find((k) => state.months[k] === m);
  const mi = +i;
  const t =
    JSON.stringify(m, (k, v) => (k === 'done' ? undefined : v)) +
    state.year +
    JSON.stringify(state.hol || {}) +
    JSON.stringify(state.gs || {}) +
    (mi >= 0 && mi < 12 ? JSON.stringify(state.family.filter((f) => f.m === mi)) : '');
  let h = 0;
  for (let j = 0; j < t.length; j++) h = (h * 31 + t.charCodeAt(j)) | 0;
  return 'h' + h;
}

const hash = (t) => {
  let h = 0;
  for (let j = 0; j < t.length; j++) h = (h * 31 + t.charCodeAt(j)) | 0;
  return 'p' + h;
};

const EMPTY = (v) => v && typeof v === 'object' && (Array.isArray(v) ? !v.length : !Object.keys(v).length);

// Fingerprint of one page's own content; calendar-wide settings never clear a Finished mark.
export const pageSig = (m) =>
  hash(JSON.stringify(m, (k, v) => (k === 'fin' || k === 'finSig' || k === 'done' || (k && EMPTY(v)) ? undefined : v)));

export const isDone = (m) => !!m && !!m.fin;
export const changedSince = (m) => isDone(m) && m.finSig !== pageSig(m);

export function markFinished(m, on = true) {
  if (on) {
    m.fin = 1;
    m.finSig = pageSig(m);
  } else {
    delete m.fin;
    delete m.finSig;
  }
  delete m.done;
}

const STARTER = new Set(['our family calendar', 'dear family,', 'type your words', 'type here']);
const starterOnly = (m, state) =>
  m.texts.every((t) => {
    const w = (t.text || '').trim().toLowerCase();
    return !w || STARTER.has(w) || w === String(state.year);
  });

export function pageState(i, state = app.S) {
  const m = state.months[i];
  if (!m) return 'empty';
  if (isDone(m)) return 'done';
  const pics = m.slots.filter((x) => x.img).length;
  const words = m.texts.some((t) => (t.text || '').trim());
  if (FREE(i)) return !pics && starterOnly(m, state) ? 'empty' : pics === m.slots.length ? 'ready' : 'part';
  const dayWork = Object.values(m.days || {}).some((a) => a.some((it) => it.t !== 'note' || (it.v || '').trim()));
  if (!m.top && !m.tlay && !m.strip?.length && !pics && !words && !dayWork && !(m.cap || '').trim()) return 'empty';
  return (m.top || m.tlay) && pics === m.slots.length && m.texts.some((t) => t.on === 'top' && (t.text || '').trim())
    ? 'ready'
    : 'part';
}

// The importer keeps PNG only for pictures with transparent pixels.
// Apply these defaults on placement so old calendars retain their crops.
export function slotPicture(img) {
  return src(img)?.startsWith('data:image/png') ? { img, nob: true, contain: true } : { img };
}

export function replacePicture(slot, img) {
  delete slot.contain;
  delete slot.zoom;
  delete slot.px;
  delete slot.py;
  Object.assign(slot, slotPicture(img));
}
