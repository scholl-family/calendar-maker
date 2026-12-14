import { FREE } from '../core/util.js';
import { PALS } from '../core/palettes.js';
import { SAMPLE } from '../core/sample.js';

export const STN = {
  done:  'Finished',
  ready: 'Looks ready',
  part:  'In progress',
  empty: 'Not started'
};

export const app = {
  S: null,
  imgs: {},
  thumbs: {},
  CALS: [],
  CID: null,
  LIB: [],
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
  PV: 'both',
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
export const PAGES = (state = app.S) => [12, ...Array(12).keys(), ...(state.ded && state.months[14] ? [14] : []), 13];
export const curText = () => (app.sel && app.sel.k === 'text' ? M().texts.find((t) => t.id === app.sel.id) : null);
export const shp = (s) => s.shape || (s.round ? 'oval' : 'rect');
export const lay = (s) => s.on || 'coll';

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

export const isDone = (m, state = app.S) => !!m && !!m.done && m.done === sig(m, state);

export function pageState(i, state = app.S) {
  const m = state.months[i];
  if (!m) return 'empty';
  if (isDone(m, state)) return 'done';
  const pics = m.slots.filter((x) => x.img).length;
  const words = m.texts.some((t) => (t.text || '').trim());
  if (FREE(i)) return !pics && !words ? 'empty' : pics === m.slots.length ? 'ready' : 'part';
  if (!m.top && !m.tlay && !pics && !words && !(m.cap || '').trim()) return 'empty';
  return (m.top || m.tlay) && pics === m.slots.length && m.texts.some((t) => t.on === 'top' && (t.text || '').trim())
    ? 'ready'
    : 'part';
}
