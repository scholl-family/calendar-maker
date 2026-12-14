import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { contrast } from '../../js/core/contrast.js';

const css = fs.readFileSync(new URL('../../css/base.css', import.meta.url), 'utf8');
const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
const tokens = {};
for (const [, name, value] of root.matchAll(/--([\w-]+):\s*([^;]+);/g)) tokens[name] = value.trim();

const check = (fg, bg, min) => {
  const ratio = contrast(tokens[fg], tokens[bg]);
  assert.ok(ratio >= min, `--${fg} on --${bg} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
};

test('the app has one light look, with no dark mode to drift out of step', () => {
  assert.match(root, /color-scheme:\s*light;/);
  for (const f of ['base.css', 'chrome.css', 'sheet.css']) {
    const src = fs.readFileSync(new URL(`../../css/${f}`, import.meta.url), 'utf8');
    assert.ok(!/light-dark\(|prefers-color-scheme|data-theme/.test(src), `${f} still has dark mode styles`);
  }
});

test('app text stays readable for low-vision users (7:1 body, 4.5:1 status)', () => {
  for (const bg of ['panel', 'soft']) {
    check('ink', bg, 7);
    check('accT', bg, 7);
  }
  check('muted', 'soft', 4.5);
  check('muted', 'bg', 4.5);
  check('accT', 'bg', 7);
  check('accT', 'accSoft', 7);
  check('ink', 'accSoft', 7);
  check('accInk', 'acc', 7);
  check('ok', 'okBg', 4.5);
  check('warn', 'warnBg', 4.5);
  check('danger', 'dangerBg', 4.5);
  check('danger', 'panel', 4.5);
});

test('buttons and boxes have edges that can be seen (3:1)', () => {
  for (const bg of ['panel', 'soft']) check('edge', bg, 3);
  check('accT', 'panel', 3);
  check('focus', 'panel', 3);
});

test('the main action color can never be mistaken for the delete color', () => {
  assert.notEqual(tokens.acc, tokens.dangerFill);
  const hue = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return 0;
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  const diff = Math.abs(hue(tokens.acc) - hue(tokens.dangerFill));
  const apart = Math.min(diff, 360 - diff);
  assert.ok(apart >= 90, `main and delete colors are only ${apart.toFixed(0)} degrees apart in hue`);
});
