import test from 'node:test';
import assert from 'node:assert/strict';
import { CALENDAR_YEARS, defaultYear } from '../../js/core/util.js';
import { collageOptions, isCollage, linkWords, planCollage, removeSlot, swapPictures, wordsOn } from '../../js/state/collage.js';
import { cloneForNextYear, newCalendar } from '../../js/state/model.js';
import { pageState } from '../../js/state/store.js';

const photos = n => Array.from({ length: n }, (_, i) => ({
  img: 'pic' + i, cap: 'Caption ' + i, x: 0, y: i * 60, w: 100, h: 60, zoom: 1.15, px: .7
}));

function checkFrames(slots, width) {
  const coll = slots.filter(isCollage);
  coll.forEach((s, i) => {
    assert.ok(s.w >= 40 && s.h >= 40 && s.x >= 0 && s.y >= 0 && s.x + s.w <= width && s.y + s.h <= 782);
    for (const b of coll.slice(i + 1)) {
      assert.ok(s.x >= b.x + b.w || b.x >= s.x + s.w || s.y >= b.y + b.h || b.y >= s.y + s.h);
    }
  });
}

test('a featured portrait, linked title and footer survive resizing the collection', () => {
  const m = { slots: photos(10), texts: [
    { id: 'title', text: 'Lily', x: 44, y: 45, on: 'bot' },
    { id: 'class', text: 'Class of 2026', x: 44, y: 75, on: 'bot' },
    { id: 'footer', text: 'Mom and Dad', x: 44, y: 774, on: 'bot' }
  ] };
  linkWords(m, m.slots[0], wordsOn(m, m.slots[0]).map(t => t.id));
  const before = structuredClone(m);
  const options = { ...collageOptions(m), room: 'bottom', band: 41, borders: 'off' };
  const preview = planCollage(m, 450, options, m.slots[0]);
  assert.deepEqual(m, before);
  assert.equal(preview.slots[0].h, 282);
  assert.ok(preview.slots.slice(1).every(s => s.w === 144 && s.h === 144));
  assert.ok(preview.slots.every(s => s.nob && s.zoom === 1.15 && s.px === .7));
  assert.equal(preview.slots.at(-1).y + 144, 741);
  const bottom = planCollage(preview, 450, { ...options, position: 'bottom' });
  assert.deepEqual(bottom.texts.map(t => t.y), [504, 534, 774]);
  const portrait = bottom.slots[0];
  bottom.slots.push(...photos(1));
  const bigger = planCollage(bottom, 450, bottom.arrangement);
  assert.deepEqual(bigger.slots[0], portrait);
  checkFrames(bigger.slots, 450);
  removeSlot(bigger, 10, 450);
  bottom.slots.pop();
  assert.deepEqual(bigger, bottom);
});

test('fit goes around locks, leaves other layers alone and rejects impossible fits', () => {
  const layer = { img: 'flower', on: 'page', x: 500, y: 10, w: 100, h: 100 };
  for (const width of [390, 450, 520]) {
    for (const locked of [
      { x: 0, y: 0, w: width, h: 282 },
      { x: 100, y: 270, w: 190, h: 160 }
    ]) {
      const s = { ...locked, img: 'main', lock: true, shape: 'rounded', zoom: 2 };
      const m = { slots: [s, ...photos(9), layer], texts: [] };
      const options = collageOptions(m);
      const plan = planCollage(m, width, options);
      assert.equal(plan.slots.length, 11);
      assert.deepEqual(plan.slots.find(x => x.lock), s);
      assert.deepEqual(plan.slots.at(-1), layer);
      checkFrames(plan.slots, width);
      assert.equal(planCollage(m, width, options, null, [[0, 0, 450, 782]]), null);
      s.x = s.y = 0;
      s.w = width;
      s.h = 782;
      assert.equal(planCollage(m, width, options), null);
    }
  }
});

test('a new year clears strip pictures and keeps the original calendar', () => {
  assert.deepEqual(CALENDAR_YEARS, [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035]);
  assert.equal(defaultYear(2024), 2026);
  assert.equal(defaultYear(2036), 2035);
  const s = newCalendar(2026);
  const m = s.months[4];
  m.strip = [{ img: 'garden' }];
  assert.equal(pageState(4, s), 'part');
  const copy = cloneForNextYear(s, 2035);
  assert.equal(copy.year, 2035);
  assert.equal(copy.months[4].strip, undefined);
  assert.equal(m.strip.length, 1);
  assert.ok(copy.months[12].texts.some(t => t.text === '2035'));
});

test('swapping pictures moves crops and captions, leaving borders and the main frame in place', () => {
  const m = { slots: photos(2), texts: [{ id: 'name', x: 55, y: 44 }] };
  const [a, b] = m.slots;
  Object.assign(a, { labels: ['name'], featured: true, nob: true, zoom: 2 });
  const original = structuredClone(m);
  swapPictures(m, a, b);
  assert.deepEqual([a.img, a.y, a.featured, a.nob, a.cap], ['pic1', 0, true, true, 'Caption 1']);
  assert.deepEqual([b.img, b.y, b.zoom, b.labels, m.texts[0].y], ['pic0', 60, 2, ['name'], 104]);
  swapPictures(m, a, b);
  assert.deepEqual(m, original);
});
