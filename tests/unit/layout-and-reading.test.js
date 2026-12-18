import test from 'node:test';
import assert from 'node:assert/strict';

import { contrast, over, parseColor, readableOn } from '../../js/core/contrast.js';
import { fitLayout, freeSpot } from '../../js/core/arrange.js';
import { parseList } from '../../js/core/dates.js';
import { PALS } from '../../js/core/palettes.js';
import { LOOKS, LOOK_PALETTES, MONTHCOLORS } from '../../js/core/looks.js';
import { ICON_CATS, ICONS } from '../../js/core/icons.js';
import { ensureBannerContrast } from '../../js/core/color-extract.js';
import { PAGES } from '../../js/state/store.js';
import { facingMonth, migrate, newCalendar, dedMonth } from '../../js/state/model.js';
import { hardToRead } from '../../js/render/readable.js';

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

test('hardToRead flags white words over the white day squares only', () => {
  const s = newCalendar(2027);
  const m = s.months[6];
  const t = { id: 'x', on: 'bot', text: 'Rejoice in the Lord', x: 620, y: 500, color: '#ffffff', size: 30 };
  m.texts.push(t);
  assert.equal(hardToRead(s, 6, t, 300, 40), true);
  assert.equal(hardToRead(s, 6, { ...t, color: '#222222' }, 300, 40), false);
  assert.equal(hardToRead(s, 6, { ...t, y: 60 }, 300, 40), false);
});

test('the test PDF is three printed pages even with a letter at the front', async () => {
  const { pdfSheets } = await import('../../js/pdf/export.js');
  const s = newCalendar(2027);
  assert.deepEqual(pdfSheets('test', PAGES(s), 0), [[12, '#top'], [0, '#top'], [0, '#bot']]);
  s.ded = 1;
  s.dedAt = 'front';
  s.months[14] = dedMonth();
  s.months[15] = facingMonth();
  assert.deepEqual(pdfSheets('test', PAGES(s), 0), [[12, '#top'], [14, '#top'], [15, '#top']]);
  assert.deepEqual(pdfSheets('one', PAGES(s), 3), [[3, '#top'], [3, '#bot']]);
  assert.equal(pdfSheets('all', PAGES(s), 0).length, 3 + 24 + 1);
});
