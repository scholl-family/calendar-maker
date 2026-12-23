import { MONTHS, uid } from '../core/util.js';
import { fitLayout } from '../core/arrange.js';
import { LAYOUTS, MONTHPAL, TLAYOUTS } from '../core/palettes.js';
import { BEFORE_STYLE, LOOKS, applyLook } from '../core/looks.js';
import { app, markFinished, sig } from './store.js';

export function blankMonth(m) {
  return {
    pal: MONTHPAL[m],
    custom: null,
    top: null,
    cap: '',
    layout: 0,
    slots: LAYOUTS[0][1].map((r) => ({ img: null, cap: '', x: r[0], y: r[1], w: r[2], h: r[3], round: !!r[4] })),
    texts: [{ id: uid(), on: 'top', text: '', x: 300, y: 60, size: 56, font: 'rye', color: '#ffffff', shadow: 1 }],
    days: {},
    hide: {}
  };
}

export function coverMonth(year = app.S ? app.S.year : 2026) {
  const c = blankMonth(0);
  c.pal = 'autumn';
  c.bg = 'frame';
  c.top = null;
  c.cap = '';
  c.free = 1;
  c.slots = [{ on: 'top', img: 'sunset', cap: '', x: 330, y: 110, w: 440, h: 420, shape: 'heart', nob: 1 }];
  c.texts = [
    { id: uid(), on: 'top', text: 'Our Family', x: 330, y: 540, size: 96, font: 'script', color: '#b4652f', shadow: 0 },
    { id: uid(), on: 'top', text: String(year), x: 780, y: 690, size: 72, font: 'friendly', color: '#8e1d24', shadow: 0, rot: -6, yearTok: 1 },
    { id: uid(), on: 'top', text: 'made with love', x: 110, y: 150, size: 40, font: 'hand', color: '#6b4f3a', shadow: 0, rot: -12 }
  ];
  return c;
}

export function dedMonth() {
  const c = blankMonth(0);
  c.pal = 'cranberry';
  c.bg = 'none';
  c.top = null;
  c.cap = '';
  c.free = 1;
  c.slots = [];
  c.texts = [{ id: uid(), on: 'top', text: 'Dear family,', x: 110, y: 80, size: 44, font: 'hand', color: '#c2183a', shadow: 0, align: 'left' }];
  return c;
}

export function facingMonth() {
  const c = dedMonth();
  c.texts = [];
  c.slots = fitLayout(3, 1020, 770).map(([x, y, w, h]) => ({ on: 'top', img: null, cap: '', x: x + 40, y: y + 40, w, h, shape: 'rect' }));
  return c;
}

export function backMonth() {
  const c = blankMonth(0);
  c.pal = 'cranberry';
  c.bg = 'none';
  c.top = null;
  c.cap = '';
  c.free = 1;
  c.slots = [
    ['meadow', 60, 360, 300, 220, 'rect', '2009'],
    ['lake', 390, 330, 320, 260, 'rounded', '2013'],
    ['autumn', 740, 360, 300, 220, 'rect', '2023']
  ].map((r) => ({ on: 'top', img: r[0], x: r[1], y: r[2], w: r[3], h: r[4], shape: r[5], cap: r[6] }));
  c.texts = [
    { id: uid(), on: 'top', text: 'Dear family,\nAs the days go by this year, we pray the Lord\ngives you grace and peace each month.\nWe love you very, very much!', x: 110, y: 70, size: 40, font: 'hand', color: '#c2183a', shadow: 0, align: 'left', rot: -3 },
    { id: uid(), on: 'top', text: 'Family visits are special!', x: 250, y: 640, size: 46, font: 'rye', color: '#8e1d24', shadow: 0 }
  ];
  return c;
}

export function novSample() {
  const n = blankMonth(10);
  n.pal = 'autumn';
  n.top = 'fall';
  n.cap = 'Autumn walk in the arboretum (2010)';
  n.texts = [
    { id: uid(), on: 'top', text: '“A man’s heart deviseth his way:\nbut the LORD directeth his steps.”\n– Proverbs 16:9', x: 600, y: 560, size: 24, font: 'sans', color: '#fff6e0', shadow: 1 },
    { id: uid(), on: 'top', text: 'Thankful Hearts', x: 90, y: 52, size: 58, font: 'hand', color: '#fff3d6', shadow: 1 },
    { id: uid(), on: 'bot', text: 'Thankful!', x: 270, y: 300, size: 40, font: 'hand', color: '#fff3d6', shadow: 1 }
  ];
  const R = [
    [0, 0, 215, 170, 1, 'sunset', '2002'],
    [225, 0, 225, 170, 0, 'meadow', '2023'],
    [150, 180, 150, 110, 0, 'lake', '2019'],
    [0, 300, 150, 240, 1, 'harvest', '2023'],
    [160, 360, 170, 150, 1, 'autumn', '2023'],
    [340, 360, 110, 200, 0, 'pumpkin', '1st school day'],
    [0, 550, 150, 110, 0, 'beach', '2021'],
    [160, 520, 170, 120, 0, 'garden', '2025'],
    [0, 670, 220, 112, 0, 'mountain', '2025'],
    [230, 650, 220, 132, 0, 'winter', '“Tippy Toes”']
  ];
  n.slots = R.map((r) => ({ img: r[5], cap: r[6], x: r[0], y: r[1], w: r[2], h: r[3], round: !!r[4] }));
  n.days = {
    30: [{ t: 'icon', v: 'candle' }, { t: 'note', v: 'Advent wreath at church' }],
    7: [{ t: 'note', v: 'Leaf raking party' }]
  };
  return n;
}

export function sample() {
  const s = {
    year: 2026,
    cur: 11,
    months: {},
    family: [
      { id: uid(), name: 'Grandpa & Grandma', kind: 'a', m: 11, d: 28, y: 1975, img: null },
      { id: uid(), name: 'Mark & Lisa', kind: 'a', m: 11, d: 12, y: 2004, img: null },
      { id: uid(), name: 'Oscar', kind: 'b', m: 11, d: 1, y: 1980, img: 'face0' },
      { id: uid(), name: 'Ellie', kind: 'b', m: 11, d: 2, y: 1971, img: 'face1' },
      { id: uid(), name: 'Sam', kind: 'b', m: 11, d: 4, y: 2005, img: 'face2' },
      { id: uid(), name: 'Jonah', kind: 'b', m: 11, d: 23, y: 2007, img: 'face3' },
      { id: uid(), name: 'Ruth', kind: 'b', m: 11, d: 31, y: 1952, img: 'face4' },
      { id: uid(), name: 'Lucy', kind: 'b', m: 10, d: 6, y: 2007, img: 'face5' },
      { id: uid(), name: 'Nora', kind: 'b', m: 10, d: 5, y: 1993, img: 'face1' },
      { id: uid(), name: 'Leo', kind: 'b', m: 10, d: 14, y: 2010, img: 'face3' },
      { id: uid(), name: 'Henry', kind: 'b', m: 4, d: 6, y: 1970, img: 'face6' }
    ]
  };
  for (let m = 0; m < 12; m++) s.months[m] = blankMonth(m);
  const d = s.months[11];
  d.top = 'top';
  d.cap = 'Our house in the snow (2010)';
  d.texts = [
    { id: uid(), on: 'top', text: 'THE VISIT OF THE MAGI', x: 250, y: 52, size: 50, font: 'rye', color: '#ffffff', shadow: 1 },
    { id: uid(), on: 'top', text: 'Family visits = Fun\n1st visit of Jesus = Salvation!\n2nd visit of Jesus = Eternal King!', x: 600, y: 130, size: 28, font: 'sans', color: '#fff2f2', shadow: 1 },
    { id: uid(), on: 'bot', text: '“When they saw the star, they rejoiced\nwith exceeding great joy.”\n– Matthew 2:10', x: 44, y: 52, size: 22, font: 'sans', color: '#ffffff', shadow: 0 }
  ];
  const imgs = ['meadow', 'sunset', 'lake', 'autumn', 'beach', 'garden', 'mountain'];
  const caps = ['June 2025', 'June 2025', 'Aug 2025', 'July 2025', 'Jan 2025', 'Feb 2025', 'Sept 2025'];
  d.slots = [
    [0, 150, 250, 230], [260, 150, 190, 230], [0, 390, 220, 200, 1], [230, 390, 220, 200, 1],
    [0, 600, 140, 182], [150, 600, 150, 182], [310, 600, 140, 182]
  ].map((r, i) => ({ img: imgs[i], cap: caps[i], x: r[0], y: r[1], w: r[2], h: r[3], round: !!r[4] }));
  d.days = { 21: [{ t: 'note', v: 'Choir concert 7pm' }], 28: [{ t: 'photo', v: 'face7' }] };
  s.months[10] = novSample();
  s.months[12] = coverMonth(2026);
  s.months[13] = backMonth();
  s.v = 3;
  return s;
}

export function newCalendar(year, look = 'keepsake', lookObj = null) {
  const n = { year, cur: 12, months: {}, family: [], v: 3, own: 1, hol: { us: 1, church: 1, season: 1, dst: 1 } };
  for (let m = 0; m < 12; m++) {
    n.months[m] = blankMonth(m);
    n.months[m].slots.forEach((x) => { x.img = null; x.cap = ''; });
  }
  const c = blankMonth(0);
  c.free = 1;
  c.bg = 'frame';
  c.pal = 'cranberry';
  c.slots = [{ on: 'top', img: null, cap: '', x: 350, y: 120, w: 400, h: 380, shape: 'oval' }];
  c.texts = [
    { id: uid(), on: 'top', text: 'Our Family Calendar', x: 250, y: 540, size: 80, font: 'script', color: '#8e1d24', shadow: 0 },
    { id: uid(), on: 'top', text: String(year), x: 470, y: 660, size: 72, font: 'friendly', color: '#8e1d24', shadow: 0, yearTok: 1 }
  ];
  const b = blankMonth(0);
  b.free = 1;
  b.bg = 'none';
  b.pal = 'cranberry';
  b.slots = [];
  b.texts = [{ id: uid(), on: 'top', text: 'Dear family,', x: 110, y: 80, size: 44, font: 'hand', color: '#c2183a', shadow: 0, align: 'left' }];
  n.months[12] = c;
  n.months[13] = b;
  const L = lookObj || LOOKS[look];
  if (L && L.cover) {
    const ink = L.cover;
    c.custom = { name: 'Cover', fr: ink, soft: ink, band: '#ffffff', ac: ink, paper: L.months[0].custom.paper };
    b.custom = { ...c.custom };
    [...c.texts, ...b.texts].forEach((t) => { t.color = ink; });
  }
  if (L) {
    applyLook(n, L, look);
    delete n.prevLook;
    n.gs.sides = L.sides || 'joined';
  } else {
    n.style = { ...BEFORE_STYLE };
  }
  return n;
}

// A year standing on its own in the words, like 2027 on the cover, moves with the calendar's year.
export function applyYear(state, ny) {
  const oy = state.year;
  state.year = ny;
  for (const k in state.months) {
    state.months[k].texts.forEach((t) => {
      if (t.yearTok || t.text.trim() === String(oy)) {
        t.text = t.text.split(String(oy)).join(String(ny));
        t.yearTok = 1;
      }
    });
  }
}

export function cloneForNextYear(prev, ny = prev.year + 1) {
  const oy = prev.year;
  const n = JSON.parse(JSON.stringify(prev));
  n.year = ny;
  delete n.demo;
  n.own = 1;
  for (const k in n.months) {
    const m = n.months[k];
    if (+k < 12) {
      m.top = null;
      delete m.strip;
      delete m.stripAt;
      delete m.tz;
      delete m.tpx;
      delete m.tpy;
      m.days = {};
      m.hide = {};
      m.fpos = {};
      m.cap = '';
    }
    m.slots.forEach((x) => {
      if (+k < 12) {
        x.img = null;
        x.cap = '';
        delete x.zoom;
        delete x.px;
        delete x.py;
      }
    });
    m.texts.forEach((t) => {
      if (t.yearTok || t.text.trim() === String(oy)) {
        t.text = t.text.split(String(oy)).join(String(ny));
        t.yearTok = 1;
      }
    });
    delete m.done;
    delete m.fin;
    delete m.finSig;
    delete m.cutOk;
  }
  delete n.prevLook;
  n.family = n.family.filter((f) => !f.once);
  n.cur = 12;
  return n;
}

export function migrate(state = app.S) {
  let dirty = false;
  if (!state.v) {
    const n = state.months[10];
    if (n && !n.top && n.slots.every((x) => !x.img) && n.texts.length <= 1) {
      state.months[10] = novSample();
      if (!state.family.some((f) => f.m === 10 && f.name !== 'Lucy')) {
        state.family.push(
          { id: uid(), name: 'Nora', kind: 'b', m: 10, d: 5, y: 1993, img: 'face1' },
          { id: uid(), name: 'Leo', kind: 'b', m: 10, d: 14, y: 2010, img: 'face3' }
        );
      }
    }
    state.v = 2;
    dirty = true;
  }
  if (state.v < 3) {
    const n = state.months[10];
    if (n && !n.top && n.slots.every((x) => !x.img) && !n.texts.some((t) => (t.text || '').trim())) {
      state.months[10] = novSample();
    }
    state.v = 3;
    dirty = true;
  }
  if (!state.months[12] || !state.months[12].free) {
    state.months[12] = coverMonth(state.year);
    dirty = true;
  }
  if (!state.months[13]) {
    state.months[13] = backMonth();
    dirty = true;
  }
  if (state.ded && state.months[14] && !state.months[15]) {
    state.months[15] = facingMonth();
    if (state === app.S) app.notice = 'A photo page was added facing your letter, so the back cover prints on the outside. Fill it with photos, or leave it plain.';
    dirty = true;
  }
  if (!state.style) {
    state.style = { ...BEFORE_STYLE };
    state.look = state.look || 'before';
    dirty = true;
  }
  for (const k in state.months) {
    const mm = state.months[k];
    if (mm && mm.done) {
      const ok = mm.done === sig(mm, state);
      markFinished(mm);
      if (!ok) mm.finSig = 'changed';
      dirty = true;
    }
  }
  if (state.demo === undefined && !state.own && state.family.some((f) => f.img === 'face0')) {
    state.demo = 1;
  }
  for (let i = 0; i < 12; i++) {
    const mm = state.months[i];
    if (!mm) continue;
    if (mm.cap === 'Click here to type where the picture was taken') mm.cap = '';
    mm.texts.forEach((t) => {
      if (t.text === MONTHS[i] + ' title') {
        t.text = '';
        t.x = 300;
      }
    });
  }
  return dirty;
}

export function pbox(m) {
  const I = { double: [32, 32, 72, 32], thin: [12, 12, 56, 12], stripes: [28, 28, 70, 28] }[m.frame] || [22, 22, 64, 22];
  return [40 + I[3], 34 + I[0], 1020 - I[1] - I[3], 782 - I[0] - I[2]];
}

export function applyTLayout(m, k) {
  const L = TLAYOUTS.find((x) => x[0] === k);
  if (!L) return;
  const KEEP = ['cap', 'capPos', 'capBg', 'capSize', 'capCol', 'capAl', 'zoom', 'px', 'py', 'shape', 'nob', 'contain', 'lock'];
  const old = m.slots.filter((x) => x.tl && x.img);
  const pics = [
    ...(m.top ? [{ img: m.top }] : []),
    ...old.map((x) => {
      const o = { img: x.img };
      KEEP.forEach((q) => { if (x[q] !== undefined) o[q] = x[q]; });
      return o;
    })
  ];
  m.slots = m.slots.filter((x) => !x.tl);
  const spare = (list) => list.forEach((q, j) => {
    m.slots.push({ ...q, on: 'top', x: 80 + (j % 3) * 280, y: 80 + Math.floor(j / 3) * 200, w: 240, h: 170, shape: q.shape || 'rect' });
  });
  if (k === 'single' || k === 'inset') {
    delete m.tlay;
    const f = pics.shift();
    m.top = f ? f.img : null;
    if (k === 'inset') {
      const q = pics.shift();
      m.slots.push({ cap: '', ...(q || {}), img: q ? q.img : null, on: 'top', x: 70, y: 62, w: 260, h: 190, shape: 'rect' });
    }
    spare(pics);
    if (pics.length) {
      app.hooks.toast(pics.length === 1 ? 'One extra picture is now a small photo on the big picture' : pics.length + ' extra pictures are now small photos on the big picture');
    }
    return;
  }
  const [bx, by, bw, bh] = pbox(m);
  const g = 5;
  delete m.tz;
  delete m.tpx;
  delete m.tpy;
  m.top = null;
  m.tlay = k;
  L[2].forEach((r, i) => {
    m.slots.push({
      cap: '',
      ...(pics[i] || {}),
      shape: 'rect',
      on: 'top',
      tl: 1,
      img: pics[i] ? pics[i].img : null,
      x: Math.round(bx + r[0] * bw + (r[0] ? g : 0)),
      y: Math.round(by + r[1] * bh + (r[1] ? g : 0)),
      w: Math.round(r[2] * bw - (r[0] ? g : 0) - (r[0] + r[2] < 1 ? g : 0)),
      h: Math.round(r[3] * bh - (r[1] ? g : 0) - (r[1] + r[3] < 1 ? g : 0))
    });
  });
  const rest = pics.slice(L[2].length);
  spare(rest);
  if (rest.length) {
    app.hooks.toast(rest.length === 1 ? 'One extra picture is now a small photo on the big picture' : rest.length + ' extra pictures are now small photos on the big picture');
  }
}
