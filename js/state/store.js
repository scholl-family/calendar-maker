import { FREE } from '../core/util.js';
import { PALS } from '../core/palettes.js';
import { SAMPLE } from '../core/sample.js';
import { EXAMPLES } from './example.js';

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
    renderHome: () => {},
    goHome: () => {},
    enterEditor: () => {},
    quietCovers: async () => {},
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
  const letter = ded ? [14, ...(state.months[15] ? [15] : [])] : [];
  if (ded && state.dedAt === 'front') return [12, ...letter, ...Array(12).keys(), 13];
  return [12, ...Array(12).keys(), ...letter, 13];
};
export const curText = () => (app.sel && app.sel.k === 'text' ? M().texts.find((t) => t.id === app.sel.id) : null);
export const shp = (s) => s.shape || (s.round ? 'oval' : 'rect');
export const lay = (s) => s.on || 'coll';
export const calName = (state = app.S) => {
  if (!state) return 'My calendars';
  if (state === app.S) {
    const e = app.CALS.find((c) => c.id === app.CID);
    if (e && e.name) return e.name;
  }
  return state.demo ? exampleTitle(state.demo) : state.year + ' calendar';
};
const exampleTitle = (demo) => {
  const ex = EXAMPLES.find((x) => x.id === demo);
  if (ex) return ex.title;
  const old = EXAMPLES.find((x) => x.previous.includes(demo));
  return old ? old.previousLabel : 'Example calendar';
};
export const shelfName = (e) => e.name || (e.demo ? exampleTitle(e.demo) : e.year + ' calendar');

const picIds = (state) => [...new Set([...JSON.stringify(state).matchAll(/"(img_[A-Za-z0-9_\-]+)"/g)].map((m) => m[1]))];

// What My calendars needs to know about a calendar without opening it.
export function summarize(state) {
  const order = PAGES(state);
  const cov = state.months[12];
  const title = cov ? cov.texts.filter((t) => t.on === 'top' && !t.yearTok && (t.text || '').trim() && (t.text || '').trim() !== String(state.year)).map((t) => t.text.trim())[0] || '' : '';
  return {
    done: order.filter((i) => pageState(i, state) === 'done').length,
    total: order.length,
    cur: state.cur,
    next: order.find((i) => pageState(i, state) !== 'done') ?? null,
    pics: picIds(state),
    title: title.replace(/\s+/g, ' ').slice(0, 60),
    color: cov ? pal(cov).fr : '#17514d'
  };
}

// Whether a calendar's latest changes are in a file she chose to keep.
export function fileState(e) {
  if (e.demo) return { k: 'demo' };
  const picAt = Math.max(0, ...(e.pics || []).map((id) => (app.LIB.find((x) => x.id === id) || {}).editedAt || 0));
  const changed = Math.max(e.changedAt || 0, picAt);
  if (e.fileAt && changed <= e.fileAt) return { k: 'saved', at: e.fileSavedAt || e.fileAt };
  if (!changed) return { k: 'none' };
  return { k: 'changed', at: changed };
}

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

// What a page still has nothing in: its big picture, and how many photo spots.
export function gapsOf(i, state = app.S) {
  const m = state.months[i];
  return { big: i < 12 && !m.top && !m.tlay, spots: m.slots.filter((x) => !x.img).length };
}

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
