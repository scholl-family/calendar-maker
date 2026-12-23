import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, openExampleFromHome, startTestServer, startFirst } from '../helpers.js';

test('Bennett example opens on demand, prints, resets and stays separate', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => { await cleanup(); await srv.close(); });
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const requests = [];
  page.on('request', req => {
    if (req.url().includes('/examples/bennett/') && !req.url().endsWith('/00-porch.jpg')) requests.push(req.url());
  });
  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  const click = selector => page.$eval(selector, el => el.click());
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('calmaker-state')));
  const own = await state();
  const ownId = await page.evaluate(() => localStorage.getItem('calmaker-cur'));
  assert.equal(requests.length, 0);
  await openExampleFromHome(page, 'bennett-2027-v3');
  await page.waitForFunction(() => !document.querySelector('#busy.open') && document.querySelector('#calbtn .ex'));
  const example = await state();
  assert.equal(example.demo, 'bennett-2027-v3');
  assert.equal(example.year, 2027);
  assert.equal(example.cur, 12);
  assert.equal(example.family.length, 12);
  assert.deepEqual(example.family.filter(f => ['Claire', 'Owen'].includes(f.name))
    .map(f => [f.name, f.kind, f.y, f.m + 1, f.d]), [
    ['Claire', 'b', 2009, 1, 23], ['Owen', 'b', 2014, 4, 17], ['Claire', 'g', 2027, 5, 22]
  ]);
  assert.match(example.months[2].cap, /^The day Owen got soaked/);
  assert.ok(example.months[2].texts.some(t => t.text === 'Walt proposed here. Owen fell in.'));
  assert.equal(example.family.find(f => f.kind === 'g').once, true);
  const review = await page.evaluate(async () => {
    const { printCheck } = await import('/js/pdf/check.js');
    const { app, changedSince, PAGES } = await import('/js/state/store.js');
    const { pdfSheets } = await import('/js/pdf/export.js');
    const findings = await printCheck();
    return {
      pages: pdfSheets('all', PAGES()).length,
      fixes: findings.filter(f => f.fix).map(f => f[1]),
      low: findings.dpi.low,
      images: app.exampleLib.length,
      finished: PAGES().every(i => app.S.months[i].fin && !changedSince(app.S.months[i]))
    };
  });
  assert.deepEqual(review, { pages: 28, fixes: [], low: 0, images: 118, finished: true });
  await click('#strip [data-m="4"]');
  await click('[data-pv=bot]');
  await click('#side [data-a=reset]');
  await click('#box [data-x=blank]');
  assert.equal(await page.$$eval('.strip-frame', els => els.length), 0);
  await click('#side [data-a=reset]');
  await click('#box [data-x=ex]');
  await page.waitForFunction(() => document.querySelectorAll('.strip-frame').length === 3);
  await click('#calbtn');
  await page.waitForSelector('#home [data-card="ex:bennett-2027-v3"].sel');
  await click('#home [data-h=save]');
  await page.waitForSelector('#box a[download]');
  const backup = await page.$eval('#box a[download]', async a => {
    const data = await (await fetch(a.href)).json();
    return [Object.keys(data.images).length, data.calendars.length, data.calendars[0].state.months[4]];
  });
  assert.deepEqual(backup, [118, 1, example.months[4]]);
  await click('#box [data-x=close]');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector(`#home [data-open="${ownId}"]`);
  await click(`#home [data-open="${ownId}"]`);
  await page.waitForFunction(() => document.querySelector('#side [data-a=addwords]') && !document.querySelector('#calbtn .ex'));
  assert.deepEqual((await state()).months, own.months);
  await click('#libbtn');
  assert.equal(await page.$$eval('.lp', els => els.length), 0);
  await click('#box [data-x=close]');
  const count = requests.length;
  await openExampleFromHome(page, 'bennett-2027-v3');
  await page.waitForSelector('#calbtn .ex');
  assert.equal(requests.length, count);
  assert.equal((await state()).cur, 4);
  // Reload starts in Picture page. The strip is measured on the visible grid.
  await click('[data-pv=bot]');
  assert.equal(await page.$$eval('.strip-frame', els => els.length), 3);
  // Simulate a browser with a personalized copy of the first edition.
  const previousId = await page.evaluate(async () => {
    const { app } = await import('/js/state/store.js');
    const { saveNow } = await import('/js/state/persistence.js');
    app.S.demo = 'bennett-2027';
    app.S.months[2].cap = 'Our own waterfall memory';
    await saveNow();
    return app.CID;
  });
  await click('#calbtn');
  await page.waitForSelector(`#home [data-card="${previousId}"]`);
  assert.match(await page.$eval(`#home [data-card="${previousId}"]`, el => el.innerText), /Earlier Bennett example/);
  await click('#home [data-open="ex:bennett-2027-v3"]');
  await page.waitForFunction(() => !document.querySelector('#busy.open') && !document.body.classList.contains('homeview'));
  assert.match((await state()).months[2].cap, /^The day Owen got soaked/);
  await click('#calbtn');
  await page.waitForSelector(`#home [data-open="${previousId}"]`);
  await click(`#home [data-open="${previousId}"]`);
  await page.waitForFunction(id => localStorage.getItem('calmaker-cur') === id, {}, previousId);
  assert.equal((await state()).months[2].cap, 'Our own waterfall memory');
  await click('#libbtn');
  assert.equal(await page.$$eval('#box .lp', els => els.length), 118);
  assert.deepEqual(errors, []);
});

test('a missing Bennett photo leaves the current calendar and library intact', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => { await cleanup(); await srv.close(); });
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request', request => request.url().endsWith('/photos/03-falls.jpg')
    ? request.respond({ status: 404 }) : request.continue());
  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  const original = await page.evaluate(() => localStorage.getItem('calmaker-cur'));
  await openExampleFromHome(page, 'bennett-2027-v3');
  await page.waitForFunction(() => document.body.innerText.includes('The example could not open'));
  const result = await page.evaluate(async () => {
    const { app } = await import('/js/state/store.js');
    const { idbAllKeys } = await import('/js/state/idb.js');
    const photos = (await idbAllKeys()).filter(k => k.startsWith('img:'));
    return [app.CID, app.CALS.length, app.LIB.length, photos.length, !!document.querySelector('#busy.open')];
  });
  assert.deepEqual(result, [original, 1, 0, 0, false]);
});

test('clicking the gray workspace around the page lets go of a selection', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => { await cleanup(); await srv.close(); });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await openExampleFromHome(page, 'bennett-2027-v3');
  await page.waitForFunction(() => !document.querySelector('#busy.open') && document.querySelector('#calbtn .ex'));
  const words = async () => {
    const at = await page.evaluate(() => {
      const r = [...document.querySelectorAll('.tbox')]
        .find(el => /a year of little graces/i.test(el.innerText)).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.click(at.x, at.y);
    await page.waitForSelector('.tbox.sel');
  };
  const selected = () => page.evaluate(async () => (await import('/js/state/store.js')).app.sel?.k ?? null);
  await words();
  await page.click('#zin');
  assert.equal(await selected(), 'text');
  assert.ok(await page.$('.tbox.sel'));
  await page.click('#zfit');
  const gray = await page.evaluate(() => {
    const s = document.querySelector('#stage').getBoundingClientRect();
    const w = document.querySelector('#topwrap').getBoundingClientRect();
    return [{ x: (s.left + w.left) / 2, y: w.top + w.height / 2 }, { x: s.right - 30, y: s.bottom - 8 }];
  });
  for (const p of gray) {
    await words();
    assert.equal(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).closest('#stage') !== null
      && !document.elementFromPoint(x, y).closest('.sheet, button'), p), true);
    await page.mouse.click(p.x, p.y);
    assert.equal(await selected(), null);
    assert.equal(await page.$('.tbox.sel'), null);
    assert.equal(await page.$('#side [data-a=addwords]') !== null, true);
  }
  assert.deepEqual(errors, []);
});
