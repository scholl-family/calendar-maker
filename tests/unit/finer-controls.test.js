import test from 'node:test';
import assert from 'node:assert/strict';

import { TILT_MAX, stepCapSize, stepTilt, stepWidth, tiltWords } from '../../js/core/steps.js';
import { FONTS, MONTH_FONTS } from '../../js/core/palettes.js';
import { sheetLabel } from '../../js/core/util.js';

test('a photo tilts one degree at a time past the quick Left and Right', () => {
  let t = -4;
  for (let k = 0; k < 3; k++) t = stepTilt(t, -1);
  assert.equal(t, -7);
  assert.equal(stepTilt(undefined, 1), 1);
  assert.equal(stepTilt(1, -1), 0);
  assert.equal(stepTilt(TILT_MAX, 1), TILT_MAX);
  assert.equal(stepTilt(-TILT_MAX, -1), -TILT_MAX);
  assert.equal(stepTilt(7.5, 1), 8.5, 'a half-degree left by a twist keeps its half');
});

test('the tilt reads in plain words', () => {
  assert.equal(tiltWords(0), 'Straight');
  assert.equal(tiltWords(undefined), 'Straight');
  assert.equal(tiltWords(-7), '7° left');
  assert.equal(tiltWords(2), '2° right');
});

test('a caption can be any size from 10 to 40, one step at a time', () => {
  assert.equal(stepCapSize(undefined, 1), 17);
  assert.equal(stepCapSize(undefined, -1), 15);
  assert.equal(stepCapSize(10, -1), 10);
  assert.equal(stepCapSize(40, 1), 40);
});

test('a line width moves in small steps and stays on the page', () => {
  assert.equal(stepWidth(412, 10), 422);
  assert.equal(stepWidth(412.4, -10), 402);
  assert.equal(stepWidth(85, -10), 80);
  assert.equal(stepWidth(995, 10), 1000);
});

test('the month banner offers every font the words do, once each', () => {
  assert.deepEqual([...MONTH_FONTS].sort(), Object.keys(FONTS).sort());
  assert.deepEqual(MONTH_FONTS.slice(0, 3), ['friendly', 'elegant', 'classic']);
  for (const k of ['script', 'fun', 'sketch']) assert.ok(MONTH_FONTS.includes(k), `${k} is offered`);
});

test('each page in the viewer has a plain name', () => {
  assert.equal(sheetLabel(2, 'top'), 'March · picture page');
  assert.equal(sheetLabel(2, 'bot'), 'March · calendar page');
  assert.equal(sheetLabel(12, 'top'), 'Cover');
  assert.equal(sheetLabel(14, 'top'), 'Dedication');
});
