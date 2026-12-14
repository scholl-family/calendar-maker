import test from 'node:test';
import assert from 'node:assert/strict';

import { addColor, toHex } from '../../js/core/my-colors.js';
import { buildLook, colorsFrom } from '../../js/core/looks.js';
import { squarePaper } from '../../js/core/palettes.js';
import { contrast } from '../../js/core/contrast.js';
import { newCalendar } from '../../js/state/model.js';

test('my colors keep the newest first, without repeats, eight at most', () => {
  let list = [];
  for (const c of ['#111111', '#222222', '#111111']) list = addColor(list, c);
  assert.deepEqual(list, ['#111111', '#222222']);
  for (let i = 0; i < 10; i++) list = addColor(list, `#00000${i}`);
  assert.equal(list.length, 8);
  assert.deepEqual(addColor(['#abcdef'], 'transparent'), ['#abcdef']);
  assert.equal(toHex('rgba(255,255,255,.85)'), '#ffffff');
  assert.equal(toHex('#ABC'), '#aabbcc');
});

test('a picked month color stays exact and its words stay readable', () => {
  for (const fr of ['#f6e27a', '#17514d', '#ffffff', '#000000']) {
    const c = colorsFrom(fr, '#fffdf9');
    assert.equal(c.fr, fr, 'her color is used as picked');
    assert.ok(contrast(c.band, fr) >= 3, `month name letters readable on ${fr}`);
    assert.ok(contrast(c.ac, '#ffffff') >= 4.5, `holiday words readable on white for ${fr}`);
    assert.equal(c.paper, '#fffdf9');
  }
  assert.equal(colorsFrom('#336699', '', { fr: '#111111', soft: '#eeeeee' }).soft !== '#336699', true, 'a tinted collage stays tinted');
  assert.equal(colorsFrom('#336699', '', { fr: '#111111', soft: '#111111' }).soft, '#336699', 'a solid collage stays solid');
});

test('a built look carries one picked color per month and keeps her letters and frames', () => {
  const S = newCalendar(2027, 'heirloom');
  S.months[2].tcol = '#ffffff';
  const cols = Array.from({ length: 12 }, (_, i) => (i === 2 ? '#fdf3b0' : '#2f6b3c'));
  const L = buildLook(S, 'Garden party', cols, '#ffffff');
  assert.equal(L.name, 'Garden party');
  assert.equal(L.months.length, 12);
  L.months.forEach((mm, i) => {
    assert.equal(mm.custom.fr, cols[i]);
    assert.equal(mm.tfont, S.months[i].tfont);
    assert.equal(mm.frame, S.months[i].frame);
  });
  assert.equal(L.months[2].tcol, undefined, 'white letters on a pale color fall back to readable ones');
});

test('calendar squares take any picked paper color', () => {
  const p = { fr: '#8e1d24' };
  assert.equal(squarePaper('#ffeedd', p), '#ffeedd');
  assert.equal(squarePaper('ivory', p), '#fbf6e8');
  assert.equal(squarePaper('white', p), '#ffffff');
  assert.equal(squarePaper(undefined, p), '#ffffff');
});
