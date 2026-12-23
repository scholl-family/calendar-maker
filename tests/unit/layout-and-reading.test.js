import test from 'node:test';
import assert from 'node:assert/strict';

import { contrast, over, parseColor, readableOn } from '../../js/core/contrast.js';
import { fitLayout, freeSpot } from '../../js/core/arrange.js';
import { parseList } from '../../js/core/dates.js';
import { PALS, joinColor } from '../../js/core/palettes.js';
import { LOOKS, LOOK_PALETTES, MONTHCOLORS, applyLook, captureLook } from '../../js/core/looks.js';
import { ICON_CATS, ICONS } from '../../js/core/icons.js';
import { ensureBannerContrast } from '../../js/core/color-extract.js';
import { PAGES } from '../../js/state/store.js';
import { facingMonth, migrate, newCalendar, dedMonth } from '../../js/state/model.js';
import { bgAt, hardToRead } from '../../js/render/readable.js';

const overlaps = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

test('colors parse in every form the app stores', () => {
  assert.deepEqual(parseColor('#fff'), [255, 255, 255, 1]);
  assert.deepEqual(parseColor('#8e1d24'), [142, 29, 36, 1]);
  assert.deepEqual(parseColor('rgba(255,255,255,.5)'), [255, 255, 255, 0.5]);
  assert.equal(parseColor('transparent')[3], 0);
  assert.equal(Math.round(contrast('#000', '#fff')), 21);
  assert.deepEqual(over('rgba(255,255,255,.5)', '#000000').slice(0, 3).map(Math.round), [128, 128, 128]);
});

test('readableOn: white words vanish on white, a box or a dark color fixes them', () => {
  assert.equal(readableOn({ color: '#ffffff' }, '#ffffff'), false);
  assert.equal(readableOn({ color: '#222222' }, '#ffffff'), true);
  assert.equal(readableOn({ color: '#ffffff', bg: 'rgba(0,0,0,.6)' }, '#ffffff'), true);
  assert.equal(readableOn({ color: '#ffffff', bubble: 1 }, '#ffffff'), false);
  assert.equal(readableOn({ color: '#ffffff' }, '#8e1d24'), true);
});

test('every built-in month color keeps its title readable on its band', () => {
  for (const [k, p] of Object.entries(PALS)) {
    assert.ok(contrast(p.band, p.fr) >= 3, `${k}: ${contrast(p.band, p.fr).toFixed(2)}`);
  }
  for (const [name, fr, band] of MONTHCOLORS) {
    assert.ok(contrast(band, fr) >= 3, `${name}: ${contrast(band, fr).toFixed(2)}`);
  }
});

test('fitLayout gives one spot per photo, inside the area, none overlapping', () => {
  for (const words of ['', 'top', 'bottom']) {
    for (let n = 1; n <= 16; n++) {
      const r = fitLayout(n, 450, 782, words);
      assert.equal(r.length, n);
      r.forEach((a, i) => {
        assert.ok(a[0] >= 0 && a[1] >= 0 && a[0] + a[2] <= 450 && a[1] + a[3] <= 782, `n=${n} ${words} spot ${i} out of bounds`);
        assert.ok(a[2] > 40 && a[3] > 40);
        r.slice(i + 1).forEach((b) => assert.ok(!overlaps(a, b), `n=${n} ${words} overlap`));
      });
      if (words === 'top') assert.ok(Math.min(...r.map((a) => a[1])) >= 150);
      if (words === 'bottom') assert.ok(Math.max(...r.map((a) => a[1] + a[3])) <= 782 - 150);
    }
  }
});

test('freeSpot finds open space and stays in the area', () => {
  const area = [0, 0, 450, 782];
  const at = freeSpot([[0, 0, 450, 400]], 180, 150, area);
  assert.equal(at.clear, true);
  assert.ok(at.y >= 400);
  const full = freeSpot([[0, 0, 450, 782]], 180, 150, area);
  assert.equal(full.clear, false);
  assert.ok(full.x >= 0 && full.x + 180 <= 450 && full.y + 150 <= 782);
});

test('a pasted list tells one-time events from birthdays', () => {
  const r = parseList('Emma 3/4\nSchool play 5/14\nFamily reunion July 20, 2027\nMom & Dad anniversary 6/12/1975\nSam graduation 5/30\nJoe birthday 6/2');
  const kind = Object.fromEntries(r.map((x) => [x.name, x.kind]));
  assert.equal(kind.Emma, 'b');
  assert.equal(kind['School play'], 'e');
  assert.equal(kind['Family reunion'], 'e');
  assert.equal(kind['Mom & Dad'], 'a');
  assert.equal(kind.Sam, 'g');
  assert.equal(kind.Joe, 'b');
});

test('new symbols are there and every symbol draws', () => {
  for (const k of ['pumpkin', 'snow', 'shamrock', 'music', 'balloon', 'plane', 'beach', 'rings', 'baby', 'paw', 'coffee', 'fireworks']) {
    assert.ok(ICONS[k], k);
  }
  assert.ok(Object.keys(ICONS).length >= 38, 'expanded symbols set should have at least 38 icons');
  for (const [k, v] of Object.entries(ICONS)) assert.ok(v[0] && v[1].includes('<'), k);
  const allCat = ICON_CATS.find(([id]) => id === 'all');
  assert.equal(allCat[2].length, Object.keys(ICONS).length);
});

test('all art-directed looks have distinct palettes and readable month bands', () => {
  const keys = Object.keys(LOOKS);
  assert.ok(keys.length >= 6, 'at least 6 distinct looks');
  const signatures = new Set();
  for (const id of keys) {
    const pal = LOOK_PALETTES[id];
    assert.equal(pal.length, 12, `${id} should have 12 month colors`);
    signatures.add(pal.map(([, fr]) => fr).join(','));
    for (const [name, fr, band] of pal) {
      assert.ok(contrast(band, fr) >= 3, `${id} ${name}: ${contrast(band, fr).toFixed(2)}`);
    }
  }
  assert.equal(signatures.size, keys.length, 'each look should have its own distinct palette');
  assert.ok(contrast('#ffffff', ensureBannerContrast('#ffeb3b')) >= 4.5);
});

test('a letter after the cover brings a facing photo page so the months stay lined up', () => {
  const s = newCalendar(2027);
  assert.deepEqual(PAGES(s), [12, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13]);
  s.ded = 1;
  s.months[14] = dedMonth();
  assert.deepEqual(PAGES(s).slice(-2), [14, 13]);
  s.dedAt = 'front';
  s.months[15] = facingMonth();
  assert.deepEqual(PAGES(s).slice(0, 4), [12, 14, 15, 0]);
  const sheets = PAGES(s).reduce((a, i) => a + (i >= 12 ? 1 : 2), 0);
  assert.equal(sheets % 2, 0);
  assert.ok(s.months[15].slots.length >= 1 && s.months[15].slots.every((x) => x.on === 'top'));
});

test('a letter before the back cover keeps the back cover on the outside back', async () => {
  const { pdfSheets } = await import('../../js/pdf/export.js');
  const s = newCalendar(2027);
  s.ded = 1;
  s.dedAt = 'end';
  s.months[14] = dedMonth();
  migrate(s);
  assert.deepEqual(PAGES(s).slice(-3), [14, 15, 13]);
  const sheets = pdfSheets('all', PAGES(s), 0);
  assert.equal(sheets.length % 2, 0);
  assert.deepEqual(sheets[sheets.length - 1], [13, '#top']);
});

test('hanging open, every month has its picture above the spiral and its dates below', async () => {
  const { pdfSheets } = await import('../../js/pdf/export.js');
  for (const at of [null, 'front', 'end']) {
    const s = newCalendar(2027);
    if (at) Object.assign(s, { ded: 1, dedAt: at });
    if (at) s.months[14] = dedMonth();
    migrate(s);
    const sheets = pdfSheets('all', PAGES(s), 0);
    // Turning up a sheet shows its back above the next sheet's front.
    const open = [];
    for (let i = 1; i < sheets.length - 1; i += 2) open.push([sheets[i], sheets[i + 1]]);
    for (let m = 0; m < 12; m++) {
      assert.ok(open.some(([up, down]) => up[0] === m && up[1] === '#top' && down[0] === m && down[1] === '#bot'), `month ${m}, letter ${at}`);
    }
    assert.equal(sheets.length % 2, 0, `the back cover is on the outside, letter ${at}`);
  }
});

test('hardToRead flags white words over the white day squares only', () => {
  const s = newCalendar(2027);
  const m = s.months[6];
  const t = { id: 'x', on: 'bot', text: 'Rejoice in the Lord', x: 620, y: 500, color: '#ffffff', size: 30 };
  m.texts.push(t);
  assert.equal(hardToRead(s, 6, t, 300, 40), true);
  assert.equal(hardToRead(s, 6, { ...t, color: '#222222' }, 300, 40), false);
  assert.equal(hardToRead(s, 6, { ...t, y: 60 }, 300, 40), false);
});

test('one page or the whole calendar can be printed, with a letter at the front', async () => {
  const { pdfSheets } = await import('../../js/pdf/export.js');
  const s = newCalendar(2027);
  s.ded = 1;
  s.dedAt = 'front';
  s.months[14] = dedMonth();
  s.months[15] = facingMonth();
  assert.deepEqual(pdfSheets('all', PAGES(s), 0).slice(0, 3), [[12, '#top'], [14, '#top'], [15, '#top']]);
  assert.deepEqual(pdfSheets('one', PAGES(s), 3), [[3, '#top'], [3, '#bot']]);
  assert.equal(pdfSheets('all', PAGES(s), 0).length, 3 + 24 + 1);
});

test('every printed page keeps even white margins with room for the spiral and a hanging hole', async () => {
  const { placement } = await import('../../js/pdf/export.js');
  const eps = 1e-9;
  for (const ratio of [1100 / 850, 1020 / 782, 1.6, 1]) {
    for (const [id, mi] of [['#top', 0], ['#bot', 0], ['#top', 12], ['#top', 13], ['#top', 14], ['#top', 15]]) {
      const p = placement(id, mi, ratio);
      const above = p.y, below = 8.5 - p.y - p.h;
      const spiralOnTop = !(id === '#top' && mi !== 12 && mi !== 15);
      // A 1/4in hole drilled 1/4in in reaches 3/8in from the edge.
      assert.ok((spiralOnTop ? below : above) >= 0.5 - eps, `${id} ${mi} ${ratio}: far edge`);
      assert.ok((spiralOnTop ? above : below) >= 0.6 - eps, `${id} ${mi} ${ratio}: spiral edge`);
      assert.ok(p.x >= 0.5 - eps && Math.abs(p.x - (11 - p.x - p.w)) < eps, 'centered across');
      assert.ok(Math.abs(p.w / p.h - ratio) < eps);
    }
  }
  const full = placement('#bot', 0, 1100 / 850);
  assert.ok(Math.abs(full.h - 7.4) < eps, 'a full page fills the height between the margins');
});

test('the paper-colored band around a page design is trimmed, and nothing else', async () => {
  const { trimBox } = await import('../../js/pdf/export.js');
  const W = 40, H = 30, cream = [253, 249, 238];
  const page = (paint) => {
    const px = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = paint(x, y) || cream;
      px.set([...c, 255], (y * W + x) * 4);
    }
    return px;
  };
  const frame = (x, y) => (x >= 4 && x < 36 && y >= 3 && y < 27 ? [23, 81, 77] : null);
  assert.deepEqual(trimBox(page(frame), W, H, cream), { x: 4, y: 3, w: 32, h: 24 });
  // Words she placed out in the band stay on the page.
  const word = (x, y) => (x === 1 && y === 28 ? [20, 20, 20] : frame(x, y));
  assert.deepEqual(trimBox(page(word), W, H, cream), { x: 1, y: 3, w: 35, h: 26 });
  // A page colored to its edges, or a blank one, is printed whole.
  assert.deepEqual(trimBox(page(() => [23, 81, 77]), W, H, cream), { x: 0, y: 0, w: W, h: H });
  const teal = [23, 81, 77];
  assert.deepEqual(trimBox(page((x, y) => (x > 10 && x < 30 && y > 10 && y < 20 ? [240, 230, 200] : teal)), W, H, teal), { x: 0, y: 0, w: W, h: H });
  assert.deepEqual(trimBox(page(() => null), W, H, cream), { x: 0, y: 0, w: W, h: H });
  // Off-white close to the paper color counts as paper; pure white does not.
  assert.deepEqual(trimBox(page((x, y) => (y === 0 ? [255, 252, 245] : frame(x, y))), W, H, cream), { x: 4, y: 3, w: 32, h: 24 });
});

test('print shop file names keep only the characters FedEx uploads allow', async () => {
  const { pdfName } = await import('../../js/pdf/export.js');
  assert.equal(pdfName(2027, '', 'home'), 'Calendar 2027.pdf');
  assert.equal(pdfName(2027, 'Back cover', 'home'), 'Calendar 2027 - Back cover.pdf');
  for (const what of ['', 'January', 'Back cover', "Mom's letter & more"]) {
    const n = pdfName(2027, what, 'shop');
    assert.match(n, /^[A-Za-z0-9()_-]+\.pdf$/);
    assert.ok(n.length <= 100);
  }
  assert.equal(pdfName(2027, '', 'shop'), 'Calendar_2027_print_shop.pdf');
});

test('page pictures are named for their side and carry a 300 dpi print size', async () => {
  const { pictureName, setDpi } = await import('../../js/pdf/export.js');
  assert.equal(pictureName(2027, 1, '#top'), 'Calendar 2027 - February picture page.jpg');
  assert.equal(pictureName(2027, 1, '#bot'), 'Calendar 2027 - February calendar page.jpg');
  assert.equal(pictureName(2027, 12, '#top'), 'Calendar 2027 - Cover.jpg');
  const head = [0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
  assert.deepEqual([...setDpi(Uint8Array.from(head), 300)], [...head.slice(0, 13), 1, 1, 44, 1, 44, 0, 0]);
  const other = [0xff, 0xd8, 0xff, 0xe1, ...head.slice(4)];
  assert.deepEqual([...setDpi(Uint8Array.from(other), 300)], other, 'a file without a JFIF header is left alone');
});

test('new calendars join the photos and the calendar, except in the two airy looks', () => {
  assert.equal(newCalendar(2027).gs.sides, 'joined');
  for (const id of Object.keys(LOOKS)) {
    assert.equal(newCalendar(2027, id).gs.sides, ['editorial', 'simple'].includes(id) ? 'apart' : 'joined', id);
  }
  const airy = captureLook(newCalendar(2027, 'simple'), 'Mine');
  assert.equal(newCalendar(2028, 'mine:0', airy).gs.sides, 'apart');
});

test('a calendar made before joining stays apart, even with a new look', () => {
  const s = newCalendar(2027);
  delete s.gs.sides;
  migrate(s);
  applyLook(s, LOOKS.garden, 'garden');
  assert.equal(s.gs.sides, undefined);
});

test('the joining color is the darker of the banner and the photo background', () => {
  assert.equal(joinColor({ fr: '#853d32', soft: '#0c233a' }), '#0c233a');
  assert.equal(joinColor({ fr: '#5b6a2b', soft: '#d7d4bd' }), '#5b6a2b');
  const s = newCalendar(2027);
  const p = s.months[0].custom;
  assert.equal(bgAt(s, 0, 'bot', 492, 500), joinColor(p));
  assert.equal(bgAt(s, 0, 'bot', 10, 10), p.paper);
  s.gs.sides = 'apart';
  assert.equal(bgAt(s, 0, 'bot', 492, 500), p.paper);
});
