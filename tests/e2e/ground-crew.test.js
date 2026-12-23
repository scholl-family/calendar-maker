import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, openExampleFromHome, startTestServer, startFirst } from '../helpers.js';

test('Ground Crew opens on demand and stays separate from the Bennetts and personal calendars', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => { await cleanup(); await srv.close(); });
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (r.url().includes('/examples/') && !/\/(00-porch|jacksonville|00-cover-bench)\.jpg$/.test(r.url())) requests.push(r.url()); });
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
  const crew = 'ground-crew-2027-v5';
  assert.equal(requests.length, 0);
  await open(crew);
  assert.equal(requests.length, 36);
  assert.ok(requests.every(url => url.includes('/examples/ground-crew/')));
  const example = await state();
  assert.equal(example.cur, 12);
  assert.equal(example.year, 2027);
  assert.ok(example.months[14].texts.some(t => t.text.includes('one more night at the shuffleboard table')));
  assert.ok(example.months[12].texts.some(t => t.text === 'DANIEL SCHOLL'));
  assert.ok(example.months[13].texts.some(t => /^DANIEL SCHOLL +\//.test(t.text)));
  assert.ok(example.months[13].texts.some(t => t.text.includes('smell the JP-5 in the air')));
  assert.match(example.months[1].cap, /Airman \(E-3\)/);
  assert.equal(example.months[0].top, 'img_groundcrew_airman-apprentice');
  assert.equal(example.months[1].top, 'img_groundcrew_millington-airman');
  assert.match(example.months[3].texts[2].text, /first winter in Iceland with the VP-56 Dragons/);
  assert.match(example.months[8].texts[2].text, /Six months after I joined VP-16,.*Keflavík for another winter/);
  assert.ok(example.months[9].texts.some(t => t.text === 'CARL    /    ROB'));
  assert.deepEqual(await page.evaluate(async () => {
    const { app, PAGES, changedSince } = await import('/js/state/store.js');
    const { pdfSheets } = await import('/js/pdf/export.js');
    const { printCheck } = await import('/js/pdf/check.js');
    const review = await printCheck();
    return [pdfSheets('all', PAGES()).length, app.exampleLib.length, app.LIB.length,
      PAGES().every(i => app.S.months[i].fin && !changedSince(app.S.months[i])),
      review.filter(f => f.fix).map(f => f[1]), review.dpi.low];
  }), [28, 36, 0, true, [], 0]);

  await click('#strip [data-m="9"]');
  assert.equal(await page.$eval('#tp', el => getComputedStyle(el).backgroundSize), 'cover');
  await click('#side [data-a=reset]');
  await click('#box [data-x=blank]');
  await open('bennett-2027-v3');
  await click('#libbtn');
  assert.equal(await page.$$eval('#box .lp', list => list.length), 118);
  await click('#box [data-x=close]');
  const count = requests.length;
  await open(crew);
  assert.equal((await state()).months[9].top, null);
  await click('#side [data-a=reset]');
  await click('#box [data-x=ex]');
  await page.waitForSelector('#tp:not(.empty)');
  assert.equal(requests.length, count);
  await click('#calbtn');
  await page.waitForSelector(`#home [data-card="ex:${crew}"].sel`);
  await click('#home [data-h=save]');
  await page.waitForSelector('#box a[download]');
  const backup = await page.$eval('#box a[download]', async a => {
    const data = await (await fetch(a.href)).json();
    return [Object.keys(data.images).length, data.calendars[0].state.months[9]];
  });
  assert.deepEqual(backup, [36, example.months[9]]);
  await click('#box [data-x=close]');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector(`#home [data-open="${personalId}"]`);
  await click(`#home [data-open="${personalId}"]`);
  await page.waitForFunction(() => !JSON.parse(localStorage.getItem('calmaker-state')).demo);
  assert.deepEqual((await state()).months, personal.months);
  await click('#libbtn');
  assert.equal(await page.$$eval('#box .lp', list => list.length), 0);
  await click('#box [data-x=close]');

  // A saved earlier edition must keep its edits when the new edition opens.
  await open(crew);
  const earlierId = await page.evaluate(async () => {
    const { app } = await import('/js/state/store.js');
    const { saveNow } = await import('/js/state/persistence.js');
    app.S.demo = 'ground-crew-2027-v3';
    app.S.months[8].cap = 'My Iceland story';
    await saveNow();
    return app.CID;
  });
  await open(crew);
  assert.equal((await state()).months[8].cap, example.months[8].cap);
  await click('#calbtn');
  await page.waitForSelector(`#home [data-card="${earlierId}"]`);
  assert.match(await page.$eval(`#home [data-card="${earlierId}"]`, el => el.innerText), /Earlier Ground Crew example/);
  await click(`#home [data-open="${earlierId}"]`);
  await page.waitForFunction(id => localStorage.getItem('calmaker-cur') === id, {}, earlierId);
  assert.equal((await state()).months[8].cap, 'My Iceland story');
  await click('#libbtn');
  assert.equal(await page.$$eval('#box .lp', list => list.length), 36);
  assert.deepEqual(errors, []);
});
