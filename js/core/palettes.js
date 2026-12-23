import { shade } from './util.js';
import { luminance } from './contrast.js';

export const PALS = {
  cranberry: { name: 'Cranberry', fr: '#8e1d24', soft: '#8e1d24', band: '#ffffff', ac: '#c2183a' },
  autumn:    { name: 'Autumn',    fr: '#b4652f', soft: '#a87a2d', band: '#ffffff', ac: '#b83a1d' },
  rose:      { name: 'Rose',      fr: '#d9446f', soft: '#8f9a7c', band: '#ffffff', ac: '#c2185b' },
  forest:    { name: 'Forest',    fr: '#2f6b3c', soft: '#5d8a5e', band: '#ffffff', ac: '#2f6b3c' },
  ocean:     { name: 'Ocean',     fr: '#1f5f8b', soft: '#3d7fa8', band: '#ffffff', ac: '#1f5f8b' },
  lilac:     { name: 'Lilac',     fr: '#6f4b94', soft: '#9a86b8', band: '#ffffff', ac: '#6f4b94' },
  sunny:     { name: 'Sunny',     fr: '#e0a419', soft: '#6c8fb3', band: '#2a2a2a', ac: '#b5520e' },
  frost:     { name: 'Frost',     fr: '#4a7a96', soft: '#9fbdd0', band: '#ffffff', ac: '#2c5a77' }
};

export const MONTHPAL = [
  'frost', 'rose', 'forest', 'lilac', 'rose', 'sunny',
  'ocean', 'sunny', 'autumn', 'autumn', 'autumn', 'cranberry'
];

// Background of the calendar squares: a named paper or any color she picked.
export const squarePaper = (paper, p) =>
  ({ ivory: '#fbf6e8', tint: shade(p.fr, 0.93) }[paper] || (/^#[0-9a-f]{6}$/i.test(paper || '') ? paper : '#ffffff'));

// The block of color that joins the photos and the calendar into one framed page.
export const JOIN = { x: 28, y: 28, w: 1044, h: 794 };

// Photo backgrounds can be paler or deeper than the banner; the darker one always shows against the paper.
export const joinColor = (p) => (luminance(p.soft) < luminance(p.fr) ? p.soft : p.fr);

export const SWATCH = [
  '#ffffff', '#000000', '#8e1d24', '#c2183a', '#d9446f', '#f2a7bd',
  '#b4652f', '#e0a419', '#f6e27a', '#2f6b3c', '#8fbf7a', '#1f5f8b',
  '#7fb6dd', '#6f4b94', '#b9a3d8', '#6b4f3a', '#a89f91', '#ff7a45'
];

export const FONTS = {
  comic:    ['Rounded',      "'Comic Neue',sans-serif"],
  slab:     ['Bold block',   "'Alfa Slab One',serif"],
  sans:     ['Plain',        "'Atkinson Hyperlegible',sans-serif"],
  friendly: ['Friendly',     "'Baloo 2',sans-serif"],
  classic:  ['Classic',      "'Merriweather',serif"],
  elegant:  ['Elegant',      "'Playfair Display',serif"],
  tall:     ['Tall',         "'Oswald',sans-serif"],
  rye:      ['Poster',       "'Rye',serif"],
  lobster:  ['Retro',        "'Lobster',cursive"],
  hand:     ['Handwriting',  "'Caveat',cursive"],
  script:   ['Fancy script', "'Great Vibes',cursive"],
  fun:      ['Playful',      "'Pacifico',cursive"],
  sketch:   ['Sketch',       "'Amatic SC',cursive"]
};

// The month banner offers every font the words do, the sturdy ones first.
export const MONTH_FONTS = [...new Set(['friendly', 'elegant', 'classic', 'hand', 'comic', 'tall', 'slab', 'rye', 'lobster', 'sans', ...Object.keys(FONTS)])];

export const FRAMES = [
  ['plain',   'Classic'],
  ['double',  'Double line'],
  ['fade',    'Two-color fade'],
  ['float',   'Floating photo'],
  ['stripes', 'Striped border'],
  ['thin',    'Thin edge']
];

export const LAYOUTS = [
  ['Mixed', [[0, 0, 250, 230], [260, 0, 190, 230], [0, 240, 230, 200, 1], [240, 240, 210, 200, 1], [0, 450, 150, 332], [160, 450, 140, 332], [310, 450, 140, 332]]],
  ['Big pictures', [[0, 0, 450, 380], [0, 390, 220, 392], [230, 390, 220, 190], [230, 590, 220, 192]]],
  ['Even grid', (() => {
    const a = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) a.push([c * 153, r * 198, 143, 188]);
    }
    return a;
  })()],
  ['Circles', [[0, 0, 220, 220, 1], [230, 0, 220, 220, 1], [115, 200, 220, 220, 1], [0, 430, 220, 350], [230, 430, 220, 170, 1], [230, 610, 220, 172]]]
];

export const TLAYOUTS = [
  ['single', 'One big picture', [[0, 0, 1, 1]]],
  ['stack',  'Two, one above the other', [[0, 0, 1, .5], [0, .5, 1, .5]]],
  ['side',   'Two, side by side', [[0, 0, .5, 1], [.5, 0, .5, 1]]],
  ['inset',  'Big picture with a small one', [[0, 0, 1, 1], [.03, .04, .27, .3]]],
  ['three',  'Three pictures', [[0, 0, .6, 1], [.6, 0, .4, .5], [.6, .5, .4, .5]]],
  ['four',   'Four pictures', [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]]]
];

const STRIPE = {};

export function stripeURL(c) {
  if (STRIPE[c]) return STRIPE[c];
  const n = 22;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d');
  g.fillStyle = '#f4efe6';
  g.fillRect(0, 0, n, n);
  g.lineWidth = 5.5;
  [['#2b2622', 0], [c, 7.3], ['#2b2622', 14.6]].forEach(([col, o]) => {
    g.strokeStyle = col;
    for (const d of [-n, 0, n]) {
      g.beginPath();
      g.moveTo(o + d - 2, -2);
      g.lineTo(o + d + n + 2, n + 2);
      g.stroke();
    }
  });
  return (STRIPE[c] = cv.toDataURL());
}

export function fade2(m, p) {
  return m.fr2 || (p.soft && p.soft !== p.fr ? p.soft : shade(p.fr, .55));
}

export function matStyle(m, p) {
  const f = m.frame || 'plain';
  if (f === 'fade') return `background:linear-gradient(180deg,${p.fr},${fade2(m, p)})`;
  if (f === 'stripes') return `background:url(${stripeURL(p.fr)}) repeat`;
  return `background:${p.fr}`;
}

export function photoStyle(m) {
  const f = m.frame || 'plain';
  if (f === 'double') return 'inset:32px 32px 72px 32px;';
  if (f === 'float') return 'border:0;';
  if (f === 'thin') return 'inset:12px 12px 56px 12px;border:0;';
  if (f === 'stripes') return 'inset:28px 28px 70px 28px;border:4px solid #fff;';
  return '';
}

export function floatShadow(m) {
  if ((m.frame || 'plain') !== 'float') return '';
  return [[14, .18], [10, .22], [6, .28]]
    .map(([o, a]) => `<div style="position:absolute;left:${22 + o}px;top:${22 + o}px;right:${22 - o}px;bottom:${64 - o}px;background:rgba(0,0,0,${a});border-radius:${o / 2}px"></div>`)
    .join('');
}
