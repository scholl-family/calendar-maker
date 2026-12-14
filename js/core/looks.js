import { shade } from './util.js';

// Twelve different month colors: [name, frame color, month-name letters].
export const MONTHCOLORS = [
  ['Frost', '#4a7a96', '#ffffff'],
  ['Raspberry', '#a3294a', '#ffffff'],
  ['Clover', '#3f7a4a', '#ffffff'],
  ['Lilac', '#7a5aa6', '#ffffff'],
  ['Peony', '#c2457a', '#ffffff'],
  ['Lake', '#1f7a7a', '#ffffff'],
  ['Ocean', '#1f4e8c', '#ffffff'],
  ['Rust', '#b4652f', '#ffffff'],
  ['Gold', '#a07a10', '#ffffff'],
  ['Olive', '#5f6e24', '#ffffff'],
  ['Chestnut', '#6e4a32', '#ffffff'],
  ['Cranberry', '#8e1d24', '#ffffff']
];

// How each look treats the collage background behind the photos.
const SOFT = {
  heirloom: (fr) => fr,
  storybook: (fr) => shade(fr, .55),
  garden: (fr) => shade(fr, .72),
  simple: () => '#f3f1ee'
};

const monthsFor = (id, tfont, frame) =>
  MONTHCOLORS.map(([name, fr, band]) => ({
    custom: { name: `${name}`, fr, soft: SOFT[id](fr), band, ac: shade(fr, -.12) },
    tfont,
    frame
  }));

// Today's look, frozen: these values used to live only in the stylesheet and code.
export const BEFORE_STYLE = { num: 'arial', note: 12.5, short: 0 };
export const NEW_STYLE = { num: 'sturdy', note: 13.8, short: 1 };

export const LOOKS = {
  heirloom: {
    name: 'Heirloom',
    desc: 'Deep colors, elegant month names, a double frame',
    style: NEW_STYLE,
    line: 'main',
    cap: 'main',
    months: monthsFor('heirloom', 'elegant', 'double')
  },
  storybook: {
    name: 'Storybook',
    desc: 'Friendly letters and soft collage colors',
    style: NEW_STYLE,
    line: 'gray',
    cap: '#ffffff',
    months: monthsFor('storybook', 'friendly', 'plain')
  },
  garden: {
    name: 'Garden',
    desc: 'Handwritten month names and a two-color fade',
    style: NEW_STYLE,
    line: 'gray',
    cap: '#ffffff',
    months: monthsFor('garden', 'hand', 'fade')
  },
  simple: {
    name: 'Simple',
    desc: 'Plain letters, a thin edge, lots of white',
    style: NEW_STYLE,
    line: 'gray',
    cap: '',
    months: monthsFor('simple', 'sans', 'thin')
  }
};

export const MONTH_FIELDS = ['pal', 'custom', 'tfont', 'tcol', 'frame'];

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

function setField(o, k, v) {
  if (v === undefined || v === null) delete o[k];
  else o[k] = copy(v);
}

// The month fields and calendar settings a look sets, as plain data.
export function lookValues(look) {
  const months = {};
  look.months.forEach((lm, i) => {
    months[i] = {
      pal: lm.pal ?? 'cranberry',
      custom: lm.custom ?? null,
      tfont: lm.tfont,
      tcol: lm.tcol,
      frame: lm.frame
    };
  });
  return { months, line: look.line, cap: look.cap, style: look.style };
}

function readValues(state) {
  const months = {};
  for (let i = 0; i < 12; i++) {
    const m = state.months[i];
    if (!m) continue;
    months[i] = {};
    MONTH_FIELDS.forEach((k) => { months[i][k] = copy(m[k]); });
  }
  const gs = state.gs || {};
  return { months, line: gs.line, cap: state.capStyle, style: copy(state.style) };
}

function writeValues(state, v, only) {
  for (const i in v.months) {
    const m = state.months[i];
    if (!m) continue;
    MONTH_FIELDS.forEach((k) => {
      if (!only || only(i, k)) setField(m, k, v.months[i][k]);
    });
  }
  state.gs = state.gs || {};
  if (!only || only('cal', 'line')) setField(state.gs, 'line', v.line);
  if (!only || only('cal', 'cap')) setField(state, 'capStyle', v.cap);
  if (!only || only('cal', 'style')) setField(state, 'style', v.style);
}

// Apply a look to the whole calendar, remembering what it replaced so it can be put back.
export function applyLook(state, look, id) {
  const before = readValues(state);
  const applied = lookValues(look);
  writeValues(state, applied);
  state.prevLook = { look: state.look || 'before', name: state.lookName || 'Before looks', before, applied };
  state.look = id;
  state.lookName = look.name;
}

// Put back the previous look, except where she changed a field again after applying.
export function goBackLook(state) {
  const P = state.prevLook;
  if (!P) return false;
  const cur = readValues(state);
  const unchanged = (i, k) => {
    if (i === 'cal') return same(cur[k], P.applied[k]);
    return same(cur.months[i] && cur.months[i][k], P.applied.months[i] && P.applied.months[i][k]);
  };
  writeValues(state, P.before, unchanged);
  state.look = P.look;
  state.lookName = P.name;
  delete state.prevLook;
  return true;
}

// Her own look, saved from the calendar as it is now.
export function captureLook(state, name) {
  const v = readValues(state);
  return {
    name,
    desc: 'Your own look',
    style: v.style || BEFORE_STYLE,
    line: v.line || 'gray',
    cap: v.cap,
    months: Array.from({ length: 12 }, (_, i) => v.months[i] || {})
  };
}
