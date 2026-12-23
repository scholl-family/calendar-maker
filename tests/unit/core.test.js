import test from 'node:test';
import assert from 'node:assert/strict';

import { esc, famKey, famLine, nextYear, ord, shade } from '../../js/core/util.js';
import { autoEvents, easter, parseList } from '../../js/core/dates.js';
import { ICONS, UI, bgPrev, framePrev, icon } from '../../js/core/icons.js';
import { PALS } from '../../js/core/palettes.js';
import { changedSince, isDone, markFinished, pageState, sig } from '../../js/state/store.js';
import { LOOKS, applyLook, goBackLook } from '../../js/core/looks.js';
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

test('family list lines show the date plainly and say what the number means', () => {
  assert.equal(famLine({ name: 'Ellie’s Gotcha Day', kind: 'a', m: 1, d: 10, y: 2020 }, 2027), 'Ellie’s Gotcha Day — Feb 10 · 7 years');
  assert.equal(famLine({ name: 'First date', kind: 'a', m: 5, d: 2, y: 2026 }, 2027), 'First date — Jun 2 · 1 year');
  assert.equal(famLine({ name: 'Oscar', kind: 'b', m: 11, d: 1, y: 1980 }, 2027), 'Oscar — Dec 1 · turns 47');
  assert.equal(famLine({ name: 'Sam', kind: 'g', m: 4, d: 30, y: 2019 }, 2027), 'Sam — May 30 · class of 2019');
  assert.equal(famLine({ name: 'Grandma', kind: 'b', m: 2, d: 4 }, 2027), 'Grandma — Mar 4');
  assert.equal(famLine({ name: 'Baby June', kind: 'b', m: 0, d: 9, y: 2027 }, 2027), 'Baby June — Jan 9');
  assert.equal(famLine({ name: 'Leap', kind: 'b', m: 1, d: 29, y: 2000 }, 2027, 28), 'Leap — Feb 28 · turns 27');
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
  markFinished(cal.months[0]);
  assert.equal(isDone(cal.months[0]), true);
  assert.equal(pageState(0, cal), 'done');

  // Calendar-wide changes such as a new January birthday never clear a Finished mark
  cal.family.push({ id: 'f1', name: 'Mom', kind: 'b', m: 0, d: 15, y: 1945, img: null });
  cal.family.push({ id: 'f2', name: 'Grad Party', kind: 'e', m: 4, d: 22, y: 2026, once: true, img: null });
  cal.hol.dst = 0;
  assert.equal(isDone(cal.months[0]), true);
  assert.equal(changedSince(cal.months[0]), false);

  // Changing the page itself keeps the mark but notes the change
  cal.months[0].days[3] = [{ t: 'note', v: 'Dentist' }];
  assert.equal(isDone(cal.months[0]), true);
  assert.equal(changedSince(cal.months[0]), true);

  const next = cloneForNextYear(cal);
  assert.equal(next.year, 2027);
  assert.equal(next.months[0].top, null);
  assert.equal(next.months[0].fin, undefined);
  assert.equal(next.family.length, 1); // once:true event dropped
  assert.equal(next.family[0].name, 'Mom');
  assert.ok(next.months[12].texts.some((t) => t.text === '2027'));

  // An example calendar prints like any other, with no note about being an example
  const ex = sample();
  ex.demo = 1;
  migrate(ex);
  const notes = checkList(ex);
  assert.ok(!notes.some(([, msg]) => msg.includes('example calendar')));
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

test('older calendars keep their finished marks and freeze today\'s look', () => {
  const old = sample();
  delete old.style;
  old.months[11].done = sig(old.months[11], old);
  old.months[10].done = 'h123';
  migrate(old);
  assert.deepEqual(old.style, { num: 'arial', note: 12.5, short: 0 });
  assert.equal(old.look, 'before');
  assert.equal(isDone(old.months[11]), true);
  assert.equal(changedSince(old.months[11]), false);
  assert.equal(isDone(old.months[10]), true);
  assert.equal(changedSince(old.months[10]), true);
  assert.equal(old.months[11].done, undefined);
});

test('a look changes colors and month names, keeps her words, and can be undone', () => {
  const cal = newCalendar(2027, 'simple');
  const words = JSON.stringify(cal.months[3].texts);
  applyLook(cal, LOOKS.heirloom, 'heirloom');
  assert.equal(cal.look, 'heirloom');
  assert.equal(cal.months[3].tfont, 'elegant');
  assert.equal(JSON.stringify(cal.months[3].texts), words);
  // She changes April's frame after applying; going back keeps her newer choice
  cal.months[3].frame = 'stripes';
  goBackLook(cal);
  assert.equal(cal.look, 'simple');
  assert.equal(cal.months[3].tfont, 'sans');
  assert.equal(cal.months[3].frame, 'stripes');
  assert.equal(cal.months[4].frame, 'thin');
  assert.equal(cal.prevLook, undefined);
});

test('new calendars give every month its own color', () => {
  const cal = newCalendar(2027);
  const colors = new Set(Array.from({ length: 12 }, (_, i) => cal.months[i].custom.fr));
  assert.equal(colors.size, 12);
});

test('a new calendar starts in Keepsake: cream paper, ivory squares and a teal cover', () => {
  const cal = newCalendar(2027);
  assert.equal(cal.look, 'keepsake');
  assert.equal(cal.gs.paper, 'ivory');
  assert.equal(cal.months[0].custom.paper, '#fffcf5');
  assert.equal(cal.months[12].custom.fr, '#17514d');
  assert.ok(cal.months[12].texts.every((t) => t.color === '#17514d'));
  assert.ok(cal.months[13].texts.every((t) => t.color === '#17514d'));
  assert.equal(newCalendar(2027, 'heirloom').months[12].pal, 'cranberry', 'other looks keep the cranberry cover');
});

test('a look with square paper sets it, going back restores it, and older looks leave it alone', () => {
  const cal = newCalendar(2027, 'simple');
  assert.equal(cal.gs.paper, undefined);
  applyLook(cal, LOOKS.keepsake, 'keepsake');
  assert.equal(cal.gs.paper, 'ivory');
  goBackLook(cal);
  assert.equal(cal.gs.paper, undefined);
  cal.gs.paper = 'tint';
  applyLook(cal, LOOKS.garden, 'garden');
  assert.equal(cal.gs.paper, 'tint');
  goBackLook(cal);
  assert.equal(cal.gs.paper, 'tint');
});
