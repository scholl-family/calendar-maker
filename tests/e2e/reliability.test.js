import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer } from '../helpers.js';

test('saving and backup problems are never silent', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  t.after(async () => {
    await cleanup();
    await srv.close();
  });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#strip button[data-m="12"]');
  const other = await page.evaluate(async () => {
    const { app } = await import('/js/state/store.js');
    const { useCal } = await import('/js/state/persistence.js');
    const { newCalendar } = await import('/js/state/model.js');
    const first = app.CID;
    await useCal(newCalendar(2030));
    return first;
  });

  await t.test('a calendar that could not be saved is not swapped away without asking', async () => {
    await page.evaluate(async () => {
      window.__tx = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (names, mode) {
        if (mode === 'readwrite') throw new Error('broken');
        return window.__tx.call(this, names, mode);
      };
      const { app } = await import('/js/state/store.js');
      const { saveNow } = await import('/js/state/persistence.js');
      app.S.months[0].cap = 'Not kept yet';
      await saveNow();
    });
    await page.click('#calbtn');
    await page.click(`[data-x="open"][data-v="${other}"]`);
    await page.waitForFunction(() => /not saved/.test(document.querySelector('#box h3')?.textContent || ''));
    await page.click('[data-x="stay"]');
    const kept = await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      return [app.S.year, app.S.months[0].cap];
    });
    assert.deepEqual(kept, [2030, 'Not kept yet']);
    await page.evaluate(() => { IDBDatabase.prototype.transaction = window.__tx; });
  });

  await t.test('backing up every calendar says which calendar it could not read', async () => {
    const year = await page.evaluate(async (id) => {
      const { app } = await import('/js/state/store.js');
      const { saveNow } = await import('/js/state/persistence.js');
      const { idbDel } = await import('/js/state/idb.js');
      await saveNow();
      await idbDel('cal:' + id);
      return app.CALS.find((c) => c.id === id).year;
    }, other);
    await page.evaluate(async () => (await import('/js/state/persistence.js')).makeBackup(true));
    await page.waitForFunction(() => /not complete/.test(document.querySelector('#box h3')?.textContent || ''));
    const msg = await page.$eval('#box', (b) => b.textContent);
    assert.match(msg, new RegExp(`The ${year} calendar could not be read`));
  });
});
