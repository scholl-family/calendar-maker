import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, openExampleFromHome, startTestServer, startFirst } from '../helpers.js';

test('Ellie & Eddie opens on demand, passes print review, resets, and stays separate', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => { await cleanup(); await srv.close(); });
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (r.url().includes('/examples/') && !/\/(00-porch|jacksonville|00-cover-bench)\.jpg$/.test(r.url())) {
      requests.push(r.url());
    }
  });
  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  const click = s => page.$eval(s, el => el.click());
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('calmaker-state')));
  const open = async id => {
    await openExampleFromHome(page, id);
    await page.waitForFunction(key => !document.querySelector('#busy.open')
      && JSON.parse(localStorage.getItem('calmaker-state')).demo === key, {}, id);
  };
  const personal = await state();
  const personalId = await page.evaluate(() => localStorage.getItem('calmaker-cur'));
  const cavaliers = 'ellie-and-eddie-2027-v2';
  assert.equal(requests.length, 0);
  await open(cavaliers);
  assert.equal(requests.length, 77);
  assert.ok(requests.every(url => url.includes('/examples/ellie-and-eddie/')));
  const example = await state();
  assert.equal(example.cur, 12);
  assert.equal(example.year, 2027);
  assert.equal(example.months[12].bg, 'stripes');
  assert.equal(example.months[2].tlay, 'side');
  assert.equal(example.months[4].tlay, 'three');
  assert.equal(example.months[6].tlay, 'stack');
  assert.equal(example.months[10].tlay, 'four');
  assert.ok(example.months[8].cap.includes('cigar-stick'));
  assert.ok(example.months[9].slots.some(s => s.shape === 'oval'));
  assert.deepEqual(await page.evaluate(async () => {
    const { app, PAGES, changedSince } = await import('/js/state/store.js');
    const { pdfSheets } = await import('/js/pdf/export.js');
    const { printCheck } = await import('/js/pdf/check.js');
    const review = await printCheck();
    return [
      pdfSheets('all', PAGES()).length,
      app.exampleLib.length,
      app.LIB.length,
      PAGES().every(i => app.S.months[i].fin && !changedSince(app.S.months[i])),
      review.filter(f => f.fix).map(f => f[1]),
      review.dpi.low
    ];
  }), [28, 77, 0, true, [], 0]);

  // Resetting a month restores the example page without re-downloading photos
  await click('#strip [data-m="9"]');
  await click('#side [data-a=reset]');
  await click('#box [data-x=blank]');
  await page.waitForSelector('#tp.empty');
  const count = requests.length;
  await click('#side [data-a=reset]');
  await click('#box [data-x=ex]');
  await page.waitForSelector('#tp:not(.empty)');
  assert.equal(requests.length, count);

  // Returning to the personal calendar keeps its photos and library untouched
  await click('#calbtn');
  await page.waitForSelector(`#home [data-open="${personalId}"]`);
  await click(`#home [data-open="${personalId}"]`);
  await page.waitForFunction(() => !JSON.parse(localStorage.getItem('calmaker-state')).demo);
  assert.deepEqual((await state()).months, personal.months);
  await click('#libbtn');
  assert.equal(await page.$$eval('#box .lp', list => list.length), 0);
  await click('#box [data-x=close]');
  assert.deepEqual(errors, []);
});
