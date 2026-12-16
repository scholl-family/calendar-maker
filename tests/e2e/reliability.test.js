import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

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
  await startFirst(page);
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
    await page.waitForFunction(() => /not kept/.test(document.querySelector('#box h3')?.textContent || ''));
    await page.click('[data-x="stay"]');
    const kept = await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      return [app.S.year, app.S.months[0].cap, document.body.classList.contains('homeview')];
    });
    assert.deepEqual(kept, [2030, 'Not kept yet', false]);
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
    await page.evaluate(async () => { (await import('/js/state/persistence.js')).makeBackup(true); });
    await page.waitForFunction(() => /not complete/.test(document.querySelector('#box h3')?.textContent || ''));
    const msg = await page.$eval('#box', (b) => b.textContent);
    assert.match(msg, new RegExp(`The ${year} calendar could not be read`));
    await page.click('#box [data-x=close]');
  });
  await t.test('a dropped storage connection is reconnected before a save gives up', async () => {
    const r = await page.evaluate(async () => {
      const tx = IDBDatabase.prototype.transaction;
      let fails = 1;
      IDBDatabase.prototype.transaction = function (names, mode) {
        if (mode === 'readwrite' && fails-- > 0) throw new DOMException('gone', 'InvalidStateError');
        return tx.call(this, names, mode);
      };
      const { idbPutMany, idbGet } = await import('/js/state/idb.js');
      const ok = await idbPutMany({ reconnect: 'yes' });
      IDBDatabase.prototype.transaction = tx;
      return [ok, await idbGet('reconnect')];
    });
    assert.deepEqual(r, [true, 'yes']);
  });

  await t.test('a picture that could not be kept says full only when storage is full', async () => {
    const text = async (name) => page.evaluate(async (name) => {
      const tx = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (names, mode) {
        if (mode === 'readwrite') throw new DOMException('no', name);
        return tx.call(this, names, mode);
      };
      const { app } = await import('/js/state/store.js');
      const { idbPutMany, idbWriteError } = await import('/js/state/idb.js');
      const { badPics } = await import('/js/state/persistence.js');
      await idbPutMany({ pic: 1 });
      IDBDatabase.prototype.transaction = tx;
      app.lastErr = idbWriteError();
      badPics(1);
      const msg = document.querySelector('#box').textContent;
      app.hooks.closeDlg();
      return msg;
    }, name);
    assert.match(await text('QuotaExceededError'), /storage is full/);
    const blocked = await text('UnknownError');
    assert.doesNotMatch(blocked, /storage is full/);
    assert.match(blocked, /reload the page/);
  });

  await t.test('a browser that keeps nothing says so as soon as the page opens', async () => {
    const p2 = await browser.newPage();
    await p2.evaluateOnNewDocument(() => {
      IDBFactory.prototype.open = () => { throw new DOMException('blocked', 'SecurityError'); };
    });
    await p2.goto(srv.url, { waitUntil: 'networkidle0' });
    await p2.waitForFunction(() => /can't save your calendar/.test(document.querySelector('#box h3')?.textContent || ''));
    await p2.waitForSelector('#home .hside h2');
    await p2.close();
  });
});
