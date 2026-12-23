import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('paging through the calendar one big page at a time', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768, hasTouch: true });
  page.on('pageerror', (err) => errors.push(err.message));
  t.after(async () => { await cleanup(); await srv.close(); });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.click('#strip button[data-m="2"]');
  const state = () => page.evaluate(async () => {
    const { app } = await import('/js/state/store.js');
    return { S: JSON.stringify(app.S), hist: app.hist.length, cur: app.S.cur };
  });
  const before = await page.evaluate(async () => {
    const { app } = await import('/js/state/store.js');
    const { setPV } = await import('/js/ui/panels.js');
    setPV('bot');
    app.sel = { k: 'slot', i: 0 };
    app.hooks.render();
    return null;
  }).then(state);
  const shown = () => page.evaluate(() => {
    const v = document.querySelector('#viewer');
    const r = v.querySelector('.vpage .ovw').getBoundingClientRect();
    return {
      open: v.classList.contains('open'),
      label: v.querySelector('.vbar b').textContent,
      count: v.querySelector('.vcount').textContent,
      w: r.width,
      h: r.height,
      room: [innerWidth, innerHeight - v.querySelector('.vbar').offsetHeight],
      prev: v.querySelector('.vnav[data-v="prev"]').disabled,
      next: v.querySelector('.vnav[data-v="next"]').disabled
    };
  });
  const sheetsNow = async () => (await shown()).label;

  await t.test('opens from All pages on the page she was working on, filling the screen', async () => {
    await page.click('#ovbtn');
    await page.waitForSelector('#ovpane [data-go="look"]');
    await page.click('#ovpane [data-go="look"]');
    await page.waitForSelector('#viewer.open .vpage .ovw');
    const s = await shown();
    assert.equal(s.label, 'March · calendar page');
    assert.equal(s.count, 'Page 7 of 26');
    assert.ok(s.h >= s.room[1] - 40 || s.w >= s.room[0] - 240, `the page fills the screen (${Math.round(s.w)}×${Math.round(s.h)})`);
    const handles = await page.$$eval('#viewer .vpage :is(.grip, .rsz, .sel, [contenteditable], [tabindex])', (els) => els.length);
    assert.equal(handles, 0, 'nothing on the page can be edited');
  });

  await t.test('arrow keys and the big buttons step through the pages in calendar order', async () => {
    await page.keyboard.press('ArrowRight');
    assert.equal(await sheetsNow(), 'April · picture page');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await sheetsNow(), 'March · calendar page');
    await page.click('#viewer .vnav[data-v="next"]');
    assert.equal(await sheetsNow(), 'April · picture page');
    await page.click('#viewer .vnav[data-v="prev"]');
    await page.click('#viewer .vnav[data-v="prev"]');
    assert.equal(await sheetsNow(), 'March · picture page');
    await page.keyboard.press('Home');
    const first = await shown();
    assert.equal(first.label, 'Cover');
    assert.ok(first.prev && !first.next, 'Back is off on the first page');
    await page.keyboard.press('End');
    assert.equal(await sheetsNow(), 'Back cover');
  });

  await t.test('a swipe turns the page on a touch screen', async () => {
    await page.keyboard.press('Home');
    const cdp = await page.createCDPSession();
    const y = 400;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 900, y }] });
    for (let x = 860; x >= 500; x -= 60) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await sheetsNow(), 'January · picture page');
  });

  await t.test('editing keys do nothing while paging, and Esc closes with nothing changed', async () => {
    for (const k of ['Delete', 'Backspace', 'ArrowUp']) await page.keyboard.press(k);
    await page.keyboard.down('Control');
    await page.keyboard.press('z');
    await page.keyboard.up('Control');
    await page.keyboard.press('Escape');
    assert.equal(await page.$eval('#viewer', (v) => v.classList.contains('open')), false);
    const after = await state();
    assert.equal(after.S, before.S);
    assert.equal(after.hist, before.hist);
    assert.equal(after.cur, 2);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.go), 'look');
  });

  await t.test('empty photo spots are blank, as they print', async () => {
    await page.click('#ovpane [data-go="look"]');
    await page.waitForSelector('#viewer.open .vpage .ovw');
    const seen = await page.$$eval('#viewer .vpage .empty', (els) => els.map((e) => getComputedStyle(e).visibility));
    assert.ok(seen.length && seen.every((v) => v === 'hidden'));
    await page.click('#viewer [data-v="close"]');
  });

  await t.test('On the wall switches to One page to step page by page, on the same month', async () => {
    await page.click('#ovpane [data-go="wall"]');
    await page.waitForSelector('#viewer.open .vpage .ovw');
    assert.equal(await sheetsNow(), 'March', 'the wall opens on her month too');
    await page.click('#viewer .vnav[data-v="prev"]');
    await page.click('#viewer .vnav[data-v="prev"]');
    assert.equal(await sheetsNow(), 'January');
    await page.click('#viewer [data-v="mode-single"]');
    assert.equal(await page.$eval('#viewer [data-v="mode-single"]', (b) => b.getAttribute('aria-pressed')), 'true');
    assert.equal(await sheetsNow(), 'January · picture page');
    await page.click('#viewer .vnav[data-v="next"]');
    assert.equal(await sheetsNow(), 'January · calendar page');
    await page.click('#viewer [data-v="mode-wall"]');
    assert.equal(await sheetsNow(), 'January');
    await page.click('#viewer [data-v="close"]');
  });

  await t.test('clicking a month in All pages opens the side that was clicked', async () => {
    const pv = () => page.evaluate(() => document.body.dataset.pv);
    await page.click('#ovpane .ovi[data-go="3"] .ovw:nth-of-type(1)');
    assert.equal(await pv(), 'top');
    await page.click('#ovbtn');
    await page.waitForSelector('#ovpane .ovi[data-go="3"]');
    await page.click('#ovpane .ovi[data-go="3"] .ovw:nth-of-type(2)');
    assert.equal(await pv(), 'bot');
  });

  assert.deepEqual(errors, []);
});
