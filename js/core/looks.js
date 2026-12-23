import { shade } from './util.js';
import { contrast } from './contrast.js';
import { ensureBannerContrast } from './color-extract.js';

// Twelve different month colors for Heirloom (classic jewel tones): [name, frame color, month-name letters].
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

// Curated 12-month palettes for distinct art-directed looks. Every band keeps >= 3:1 contrast with white text.
export const LOOK_PALETTES = {
  keepsake: [
    ['Frost', '#3d6079', '#ffffff'],
    ['Rosewood', '#8e3a4e', '#ffffff'],
    ['Clover', '#3c6a47', '#ffffff'],
    ['Heather', '#64568a', '#ffffff'],
    ['Peony', '#9c4762', '#ffffff'],
    ['Sea Glass', '#26696a', '#ffffff'],
    ['Poppy', '#a5403a', '#ffffff'],
    ['Marigold', '#8c661a', '#ffffff'],
    ['Orchard', '#5b6a2b', '#ffffff'],
    ['Pumpkin', '#a0502a', '#ffffff'],
    ['Chestnut', '#714a32', '#ffffff'],
    ['Evergreen', '#17514d', '#ffffff']
  ],
  heirloom: MONTHCOLORS,
  garden: [
    ['Eucalyptus', '#4c756c', '#ffffff'],
    ['Rosehip', '#a84c63', '#ffffff'],
    ['Moss', '#4c7042', '#ffffff'],
    ['Wisteria', '#735a8a', '#ffffff'],
    ['Azalea', '#b34b5c', '#ffffff'],
    ['Sage', '#3b735f', '#ffffff'],
    ['Lavender', '#5a6091', '#ffffff'],
    ['Terracotta', '#a65438', '#ffffff'],
    ['Marigold', '#9a6b18', '#ffffff'],
    ['Fern', '#586930', '#ffffff'],
    ['Cinnamon', '#7d4d34', '#ffffff'],
    ['Evergreen', '#215743', '#ffffff']
  ],
  coastal: [
    ['Winter Bay', '#2f5d7c', '#ffffff'],
    ['Coral Reef', '#b34c54', '#ffffff'],
    ['Sea Glass', '#2e7573', '#ffffff'],
    ['Periwinkle', '#4a649c', '#ffffff'],
    ['Tidepool', '#1c6c78', '#ffffff'],
    ['Harbor', '#1f4d7a', '#ffffff'],
    ['Azure', '#235e9c', '#ffffff'],
    ['Sunset Coral', '#b5563b', '#ffffff'],
    ['Driftwood', '#6e6254', '#ffffff'],
    ['Dune', '#8c6932', '#ffffff'],
    ['Storm Blue', '#3f536e', '#ffffff'],
    ['Deep Cove', '#18425e', '#ffffff']
  ],
  storybook: [
    ['Sky', '#2f6ea6', '#ffffff'],
    ['Berry', '#b5305c', '#ffffff'],
    ['Meadow', '#2f8249', '#ffffff'],
    ['Plum', '#7d469c', '#ffffff'],
    ['Poppy', '#c24136', '#ffffff'],
    ['Turquoise', '#187c82', '#ffffff'],
    ['Cobalt', '#2452a6', '#ffffff'],
    ['Tangerine', '#b55c1d', '#ffffff'],
    ['Honey', '#9e700c', '#ffffff'],
    ['Apple', '#5d7a1c', '#ffffff'],
    ['Acorn', '#7d4c29', '#ffffff'],
    ['Holly', '#9e1c2b', '#ffffff']
  ],
  editorial: [
    ['Slate', '#3a4654', '#ffffff'],
    ['Fig', '#5e3a4c', '#ffffff'],
    ['Pine', '#334d42', '#ffffff'],
    ['Stone', '#5c5852', '#ffffff'],
    ['Clay', '#7a4b42', '#ffffff'],
    ['Teal Ink', '#284c52', '#ffffff'],
    ['Midnight', '#24354d', '#ffffff'],
    ['Bronze', '#735334', '#ffffff'],
    ['Espresso', '#4f3b2e', '#ffffff'],
    ['Moss Ink', '#424d30', '#ffffff'],
    ['Umber', '#594236', '#ffffff'],
    ['Oxblood', '#632028', '#ffffff']
  ],
  simple: [
    ['Mist Blue', '#4b6880', '#ffffff'],
    ['Soft Plum', '#6e5268', '#ffffff'],
    ['Muted Pine', '#486b58', '#ffffff'],
    ['Lilac Gray', '#645c7d', '#ffffff'],
    ['Dusty Rose', '#8c5360', '#ffffff'],
    ['Quiet Teal', '#3b6d73', '#ffffff'],
    ['Denim', '#3c5a80', '#ffffff'],
    ['Warm Clay', '#8a5d42', '#ffffff'],
    ['Ochre', '#826b2c', '#ffffff'],
    ['Soft Olive', '#5c693e', '#ffffff'],
    ['Walnut', '#665042', '#ffffff'],
    ['Garnet', '#78333b', '#ffffff']
  ]
};

// Mix two colors: t = 0 gives a, t = 1 gives b.
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => {
  const x = parseInt(a.substr(i, 2), 16), y = parseInt(b.substr(i, 2), 16);
  return Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
}).join('');

// How each look treats the collage background behind the photos.
const SOFT = {
  keepsake: (fr) => mix(fr, '#f6efe2', .8),
  heirloom: (fr) => fr,
  garden: (fr) => shade(fr, .76),
  coastal: (fr) => shade(fr, .82),
  storybook: (fr) => shade(fr, .62),
  editorial: () => '#f4f1ec',
  simple: () => '#f3f1ee'
};

const PAPER = {
  keepsake: '#fffcf5',
  heirloom: '#fffdf9',
  garden: '#faf7f0',
  coastal: '#ffffff',
  storybook: '#ffffff',
  editorial: '#fcfaf7',
  simple: '#ffffff'
};

const monthsFor = (id, tfont, frame) =>
  (LOOK_PALETTES[id] || MONTHCOLORS).map(([name, fr, band]) => ({
    custom: { name: `${name}`, fr, soft: SOFT[id](fr), band, ac: shade(fr, -.12), paper: PAPER[id] || '#ffffff' },
    tfont,
    frame
  }));

// Today's look, frozen: these values used to live only in the stylesheet and code.
export const BEFORE_STYLE = { num: 'arial', note: 12.5, short: 0 };
export const NEW_STYLE = { num: 'sturdy', note: 13.8, short: 1 };

export const LOOKS = {
  keepsake: {
    name: 'Keepsake',
    desc: 'Warm cream paper, seasonal colors, ivory squares & classic double frame',
    style: NEW_STYLE,
    line: 'main',
    cap: 'main',
    squares: 'ivory',
    cover: '#17514d',
    months: monthsFor('keepsake', 'elegant', 'double')
  },
  heirloom: {
    name: 'Heirloom',
    desc: 'Deep jewel tones, elegant serif titles, classic double frame',
    style: NEW_STYLE,
    line: 'main',
    cap: 'main',
    months: monthsFor('heirloom', 'elegant', 'double')
  },
  garden: {
    name: 'Garden',
    desc: 'Botanical greens, warm cream paper, handwritten titles & soft fade',
    style: NEW_STYLE,
    line: 'gray',
    cap: '#ffffff',
    months: monthsFor('garden', 'hand', 'fade')
  },
  coastal: {
    name: 'Coastal',
    desc: 'Sea glass, harbor blues & coral with airy floating frames',
    style: NEW_STYLE,
    line: 'gray',
    cap: '#ffffff',
    months: monthsFor('coastal', 'classic', 'float')
  },
  storybook: {
    name: 'Storybook',
    desc: 'Bright joyful colors, friendly rounded letters & soft collage tints',
    style: NEW_STYLE,
    line: 'gray',
    cap: '#ffffff',
    months: monthsFor('storybook', 'friendly', 'plain')
  },
  editorial: {
    name: 'Editorial',
    desc: 'Gallery-style charcoal, stone & warm neutrals with museum edges',
    style: NEW_STYLE,
    line: 'gray',
    cap: '',
    sides: 'apart',
    months: monthsFor('editorial', 'classic', 'thin')
  },
  simple: {
    name: 'Simple',
    desc: 'Calm muted tones, plain letters, thin edge & lots of white space',
    style: NEW_STYLE,
    line: 'gray',
    cap: '',
    sides: 'apart',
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
  const v = { months, line: look.line, cap: look.cap, style: look.style };
  if (look.squares !== undefined) v.squares = look.squares;
  return v;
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
  return { months, line: gs.line, cap: state.capStyle, style: copy(state.style), squares: gs.paper };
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
  // Looks made before square paper was part of a look leave her square paper alone.
  if ('squares' in v && (!only || only('cal', 'squares'))) setField(state.gs, 'paper', v.squares);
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
    squares: v.squares || 'white',
    sides: (state.gs && state.gs.sides) || 'apart',
    months: Array.from({ length: 12 }, (_, i) => v.months[i] || {})
  };
}

// A full month color set from one color she picked: the band keeps her exact color,
// its letters and the holiday words adjust so they stay readable.
export function colorsFrom(fr, paper, prev = {}) {
  const tinted = prev.soft && prev.fr && prev.soft.toLowerCase() !== prev.fr.toLowerCase();
  return {
    name: 'My colors',
    fr,
    soft: tinted ? shade(fr, 0.72) : fr,
    band: contrast('#ffffff', fr) >= 3 ? '#ffffff' : '#2a2a2a',
    ac: ensureBannerContrast(fr),
    paper: paper || '#ffffff'
  };
}

// Her own look built from picked colors; letters and frames come from the calendar as it is.
export function buildLook(state, name, colors, paper, prevColors = []) {
  const L = captureLook(state, name);
  L.desc = 'Your own colors';
  L.months = L.months.map((mm, i) => {
    const out = { ...mm, custom: colorsFrom(colors[i], paper, prevColors[i]) };
    if (out.tcol && contrast(out.tcol, colors[i]) < 3) delete out.tcol;
    return out;
  });
  return L;
}
