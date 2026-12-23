import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

// Native color pickers can't be driven, so set the value and fire the events the browser would.
const pick = (page, sel, hex) =>
  page.$eval(sel, (el, v) => {
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, hex);

const store = (page, fn) => page.evaluate(async (src) => {
  const mod = await import('/js/state/store.js');
  return new Function('mod', `return (${src})(mod)`)(mod);
}, fn.toString());

test('Any color: pick freely, reuse my colors, build a look', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  t.after(async () => { await cleanup(); await srv.close(); });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.waitForSelector('#looksbtn');

  await t.test('words take any color, and it shows up later as one of my colors', async () => {
    await page.$eval('#strip [data-m="4"]', (b) => b.click());
    await page.$eval('[data-pv="top"]', (b) => b.click());
    await page.$eval('#side [data-a="addwords"]', (b) => b.click());
    await page.waitForSelector('#side input[data-cp="tcolor"]');
    await pick(page, '#side input[data-cp="tcolor"]', '#7a3e9d');
    assert.equal(await store(page, ({ curText }) => curText().color), '#7a3e9d');
    await page.waitForSelector('#side [data-a="tbg"][data-v="#7a3e9d"]');
    assert.ok(await page.$('#side [data-a="toutline"][data-v="#7a3e9d"]'), 'my color is offered for the outline too');
    await page.$eval('#side [data-a="tbg"][data-v="#7a3e9d"]', (b) => b.click());
    assert.equal(await store(page, ({ curText }) => curText().bg), '#7a3e9d');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('calmaker-colors')));
    assert.equal(saved[0], '#7a3e9d');
    await page.$eval('#side [data-a="done"]', (b) => b.click());
    assert.equal(await page.$eval('#dlg', (d) => d.classList.contains('open') ? d.querySelector('h3')?.textContent : ''), '', 'no dialog left open');
  });

  await t.test('a color can be taken off my list, and words keep it', async () => {
    await page.evaluate(() => localStorage.setItem('calmaker-colors', JSON.stringify(['#7a3e9d', '#123456'])));
    await page.$eval('[data-pv="top"]', (b) => b.click());
    await page.$eval('#side [data-a="addwords"]', (b) => b.click());
    await page.waitForSelector('#side [data-a="tcolor"][data-v="#123456"]');
    await page.$eval('#side [data-a="tcolor"][data-v="#7a3e9d"]', (b) => b.click());
    await page.$eval('#side [data-a="myedit"]', (b) => b.click());
    await page.waitForSelector('#side [data-a="myrm"][data-v="#7a3e9d"]');
    await page.$eval('#side [data-a="myrm"][data-v="#7a3e9d"]', (b) => b.click());
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('calmaker-colors'))), ['#123456']);
    assert.equal(await store(page, ({ curText }) => curText().color), '#7a3e9d', 'the words keep the color');
    await page.$eval('#side [data-a="myrm"][data-v="#123456"]', (b) => b.click());
    assert.equal(await page.$('#side [data-a="myedit"]'), null, 'nothing left to remove');
    await page.$eval('#side [data-a="done"]', (b) => b.click());
  });

  await t.test('calendar squares and lines take any color', async () => {
    await page.$eval('[data-pv="bot"]', (b) => b.click());
    await page.waitForSelector('#side [data-g="gridset"]');
    await page.click('#side [data-g="gridset"] summary');
    await pick(page, '#side input[data-cp="gpaper"]', '#fff4e0');
    await pick(page, '#side input[data-cp="gline"]', '#3b6d73');
    const got = await page.evaluate(() => ({
      bg: getComputedStyle(document.querySelector('#bot .days')).backgroundColor,
      line: document.querySelector('#bot').dataset.line,
      border: getComputedStyle(document.querySelector('#bot .day:not(.blank)') || document.querySelector('#bot .day')).borderTopColor
    }));
    assert.equal(got.bg, 'rgb(255, 244, 224)');
    assert.equal(got.line, 'custom');
    assert.equal(got.border, 'rgb(59, 109, 115)');
  });

  await t.test('the photos and the calendar can be joined or set apart, and Undo puts them back', async () => {
    const joined = () => page.$$eval('#bot .joined', (els) => els.length);
    const set = (v) => page.$eval(`#side [data-a="gset"][data-v="sides:${v}"]`, (b) => b.click());
    assert.equal(await joined(), 1, 'a new calendar starts joined');
    await set('apart');
    assert.equal(await joined(), 0);
    assert.equal(await page.$eval('#side [data-v="sides:apart"]', (b) => b.classList.contains('on')), true);
    await page.click('#undo');
    assert.equal(await joined(), 1);
  });

  await t.test('Make my own look applies picked colors and can be undone', async () => {
    const before = await store(page, ({ app, pal }) => Array.from({ length: 12 }, (_, i) => pal(app.S.months[i]).fr));
    await page.click('#looksbtn');
    await page.waitForSelector('#dlg.open [data-x="build"]');
    await page.click('#dlg.open [data-x="build"]');
    await page.waitForSelector('#lball');
    await pick(page, '#lball', '#2f6b3c');
    await pick(page, '#dlg.open input[data-lb="0"]', '#f6e27a');
    await page.type('#lbname', 'Spring garden');
    await page.click('#dlg.open [data-x="use"]');
    await page.waitForSelector('#backbar [data-k="keep"]');
    const after = await store(page, ({ app, pal }) => Array.from({ length: 12 }, (_, i) => pal(app.S.months[i]).fr));
    assert.equal(after[0], '#f6e27a');
    assert.ok(after.slice(1).every((c) => c === '#2f6b3c'));
    assert.equal(await store(page, ({ app }) => app.S.lookName), 'Spring garden');

    await page.click('#backbar [data-k="back"]');
    const restored = await store(page, ({ app, pal }) => Array.from({ length: 12 }, (_, i) => pal(app.S.months[i]).fr));
    assert.deepEqual(restored, before);

    await page.click('#looksbtn');
    await page.waitForSelector('#dlg.open .lookc');
    const names = await page.$$eval('#dlg.open .lookc b', (els) => els.map((e) => e.textContent));
    assert.ok(names.includes('Spring garden'), 'the built look is saved with her looks');
    await page.click('#dlg.open [data-x="close"]');
  });

  assert.deepEqual(errors, []);
});
