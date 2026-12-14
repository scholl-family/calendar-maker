import test from 'node:test';
import assert from 'node:assert/strict';

import { esc, famKey, nextYear, ord, shade } from '../../js/core/util.js';
import { autoEvents, easter, parseList } from '../../js/core/dates.js';
import { ICONS, UI, bgPrev, framePrev, icon } from '../../js/core/icons.js';
import { PALS } from '../../js/core/palettes.js';
import { isDone, pageState, sig } from '../../js/state/store.js';
import { cloneForNextYear, migrate, newCalendar, sample } from '../../js/state/model.js';
import { checkList } from '../../js/pdf/check.js';
import { getFeatureActions, registerFeature } from '../../js/features/registry.js';

test('util helpers format ordinals, escape HTML, and pick next year', () => {
  assert.equal(ord(1), '1st');
  assert.equal(ord(2), '2nd');
  assert.equal(ord(3), '3rd');
  assert.equal(ord(11), '11th');
  assert.equal(ord(12), '12th');
  assert.equal(ord(13), '13th');
  assert.equal(ord(21), '21st');
  assert.equal(esc('<a "b"> & \'c\''), '&lt;a &quot;b&quot;&gt; &amp; &#39;c&#39;');
  assert.equal(shade('#000000', 0.5), '#808080');
  assert.equal(nextYear(new Date(2026, 2, 1)), 2026);
  assert.equal(nextYear(new Date(2026, 7, 1)), 2027);
  assert.equal(famKey({ name: ' Daniel ', kind: 'b', m: 4, d: 6 }), 'daniel|b|4|6');
});

test('easter and autoEvents calculate accurate holidays and Advent Sundays', () => {
  const e2026 = easter(2026);
  assert.equal(e2026.getMonth(), 3); // April
  assert.equal(e2026.getDate(), 5);

  const e2027 = easter(2027);
  assert.equal(e2027.getMonth(), 2); // March
  assert.equal(e2027.getDate(), 28);

  const ev2026 = autoEvents(2026, { us: 1, church: 1, season: 1, dst: 1 });
  assert.ok(ev2026['10-26'].some((e) => e.label === 'Thanksgiving Day'));
  assert.ok(ev2026['10-29'].some((e) => e.label.includes('1. Hope')));
  assert.ok(ev2026['11-25'].some((e) => e.label === 'Christmas'));

  const noChurch = autoEvents(2026, { us: 1, church: 0, season: 1, dst: 1 });
  assert.equal(noChurch['10-29'], undefined);
  assert.ok(noChurch['10-26'].some((e) => e.label === 'Thanksgiving Day'));
});

test('parseList parses birthdays, anniversaries, graduations, and flags bad dates', () => {
  const res = parseList([
    'Daniel Scholl, 5/6/1970',
    'Grandpa & Grandma anniversary, December 28, 1975',
    'Amaia graduation May 22, 2026',
    'Leap Larry, 2/29',
    'Invalid April, 4/31/1990',
    'not a date line'
  ].join('\n'));

  assert.equal(res.length, 4);
  assert.equal(res[0].name, 'Daniel Scholl');
  assert.equal(res[0].kind, 'b');
  assert.equal(res[0].m, 4);
  assert.equal(res[0].d, 6);
  assert.equal(res[0].y, 1970);

  assert.equal(res[1].kind, 'a');
  assert.equal(res[1].m, 11);
  assert.equal(res[1].d, 28);

  assert.equal(res[2].kind, 'g');
  assert.equal(res[2].m, 4);
  assert.equal(res[2].d, 22);

  assert.equal(res[3].m, 1);
  assert.equal(res[3].d, 29);

  assert.equal(res.bad.length, 2);
});

test('model creation, migration, next-year cloning, and finished signatures', () => {
  const cal = newCalendar(2026);
  assert.equal(cal.year, 2026);
  assert.equal(cal.cur, 12);
  assert.equal(pageState(0, cal), 'empty');

  cal.months[0].top = 'meadow';
  cal.months[0].done = sig(cal.months[0], cal);
  assert.equal(isDone(cal.months[0], cal), true);
  assert.equal(pageState(0, cal), 'done');

  // Adding a January birthday invalidates January's finished signature
  cal.family.push({ id: 'f1', name: 'Mom', kind: 'b', m: 0, d: 15, y: 1945, img: null });
  cal.family.push({ id: 'f2', name: 'Grad Party', kind: 'e', m: 4, d: 22, y: 2026, once: true, img: null });
  assert.equal(isDone(cal.months[0], cal), false);

  const next = cloneForNextYear(cal);
  assert.equal(next.year, 2027);
  assert.equal(next.months[0].top, null);
  assert.equal(next.months[0].done, undefined);
  assert.equal(next.family.length, 1); // once:true event dropped
  assert.equal(next.family[0].name, 'Mom');
  assert.ok(next.months[12].texts.some((t) => t.text === '2027'));

  // Sample calendar checkList detects demo banner
  const ex = sample();
  ex.demo = 1;
  migrate(ex);
  const notes = checkList(ex);
  assert.ok(notes.some(([, msg]) => msg.includes('example calendar')));
});

test('icons keep backwards-compatible cap alias and render SVG previews', () => {
  assert.ok(Object.keys(UI).length >= 35);
  assert.equal(ICONS.cap, undefined);
  assert.equal(icon('cap'), icon('grad'));
  assert.ok(bgPrev('stripes', PALS.cranberry).includes('<svg'));
  assert.ok(framePrev('fade', { frame: 'fade' }, PALS.autumn).includes('linearGradient'));
});

test('feature registry registers and merges custom actions', () => {
  let called = false;
  registerFeature({ id: 'test-feat', actions: { testAct: () => { called = true; } } });
  const acts = getFeatureActions();
  assert.equal(typeof acts.testAct, 'function');
  acts.testAct();
  assert.equal(called, true);
});
