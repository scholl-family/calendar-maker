import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startFirst, startTestServer } from '../helpers.js';

const box600 = () => 540;
const store = (page, fn) => page.evaluate(async (src) => {
  const mod = await import('/js/state/store.js');
  return new Function('mod', `return (${src})(mod)`)(mod);
}, fn.toString());

test('fixes from the usability council, on her short laptop screen', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 600 });
  page.on('pageerror', (err) => errors.push(err.message));
  t.after(async () => { await cleanup(); await srv.close(); });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.waitForSelector('#looksbtn');
  const click = (sel) => page.$eval(sel, (el) => el.click());

  await t.test('stacked letters can be picked again with a mouse', async () => {
    await click('#strip [data-m="4"]');
    await click('[data-pv="top"]');
    await click('#side [data-a="addwords"]');
    const id = await store(page, ({ curText }) => curText().id);
    await page.waitForSelector('#side [data-a="tvert"]');
    await click('#side [data-a="tvert"]');
    await click('#side [data-a="done"]');
    assert.equal(await store(page, ({ app }) => app.sel), null);
    const box = await page.$(`.tbox[data-t="${id}"]`);
    const b = await box.boundingBox();
    const x0 = await store(page, ({ curText, app }) => app.S.months[4].texts.at(-1).x);
    await page.mouse.move(b.x + b.width / 2, b.y + 10);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 60, b.y + 10, { steps: 6 });
    await page.mouse.up();
    assert.deepEqual(await store(page, ({ app }) => app.sel && app.sel.id), id, 'one press selects them');
    const x1 = await store(page, ({ app }) => app.S.months[4].texts.at(-1).x);
    assert.ok(x1 > x0, 'and the same press drags them');
    await click('#side [data-a="done"]');
  });

  await t.test('editing my colors ends when she picks something else', async () => {
    await page.evaluate(() => localStorage.setItem('calmaker-colors', JSON.stringify(['#7a3e9d'])));
    await click('#side [data-a="addwords"]');
    await page.waitForSelector('#side [data-a="myedit"][data-v="tcolor"]');
    await click('#side [data-a="myedit"][data-v="tcolor"]');
    assert.equal(await page.$$eval('#side [data-a="myrm"]', (els) => els.length), 1, 'only the one color row is in edit mode');
    await click('#side [data-a="done"]');
    await click('#side [data-a="addwords"]');
    await page.waitForSelector('#side [data-a="tcolor"][data-v="#7a3e9d"]');
    assert.equal(await page.$('#side [data-a="myrm"]'), null);
    await click('#side [data-a="done"]');
  });

  await t.test('the print review shows what to fix above the print buttons', async () => {
    await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      app.S.family.push({ id: 'nodate', name: 'Test', kind: 'b', m: 1, d: 30 });
    });
    await click('#pdf');
    await page.waitForSelector('#dlg.open .verdict.v-fix');
    assert.equal(await page.$eval('#dlg .pfoot', (el) => getComputedStyle(el).position), 'static');
    const r = await page.$eval('#box', (box) => {
      const row = box.querySelector('.plist > .prow');
      return {
        onScreen: row.getBoundingClientRect().top < box.getBoundingClientRect().bottom,
        loose: box.querySelectorAll('.plist > .plh').length,
        folded: !!box.querySelector('details.plook:not([open])')
      };
    });
    assert.ok(r.onScreen, 'the first thing to fix is on screen');
    assert.equal(r.loose, 0, 'worth-a-look rows are not spread out under the fixes');
    assert.ok(r.folded, 'worth-a-look rows fold away');
    await click('#dlg [data-x="close"]');
    await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      app.S.family = app.S.family.filter((f) => f.id !== 'nodate');
    });
    await click('#pdf');
    await page.waitForSelector('#dlg.open .verdict:not(.v-fix)');
    const reach = await page.$eval('#box', (box) => box.querySelector('[data-x="all"]').getBoundingClientRect().bottom - box.getBoundingClientRect().bottom);
    assert.ok(reach < box600(), `with nothing to fix, the print buttons are less than a screen of scrolling away (${Math.round(reach)}px)`);
    await click('#dlg [data-x="close"]');
  });

  await t.test('Important dates keeps Add these and Done reachable while pasting', async () => {
    await click('#strip [data-m="4"]');
    await page.evaluate(async () => {
      const { openFamily } = await import('/js/ui/dialogs.js');
      openFamily();
    });
    await page.waitForSelector('#dlg.open .fam-foot');
    const paste = await page.$('#dlg [data-x="paste"]');
    if (paste) await paste.click();
    await page.waitForSelector('#dlg [data-x="addlist"]');
    const r = await page.$eval('#box', (box) => {
      const inView = (el) => {
        const a = el.getBoundingClientRect();
        const b = box.getBoundingClientRect();
        const top = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2);
        return a.top >= b.top && a.bottom <= b.bottom + 1 && el.contains(top);
      };
      box.scrollTop = 0;
      box.querySelector('[data-x="addlist"]').scrollIntoView({ block: 'nearest' });
      const add = inView(box.querySelector('[data-x="addlist"]'));
      box.scrollTop = box.scrollHeight;
      const done = inView(box.querySelector('.fam-foot .btn'));
      return { add, done };
    });
    assert.ok(r.add, 'Add these can be seen and clicked, not covered');
    assert.ok(r.done, 'Done can be reached by scrolling');
    await page.keyboard.press('Escape');
  });

  await t.test('a letter before the back cover keeps the PDF an even number of pages', async () => {
    const n = await page.evaluate(async () => {
      const { app, PAGES } = await import('/js/state/store.js');
      const { pdfSheets } = await import('/js/pdf/export.js');
      document.querySelector('#strip [data-m="13"]')?.click();
      const b = [...document.querySelectorAll('#side [data-a="dedtog"][data-v="end"]')][0];
      b.click();
      return [pdfSheets('all', PAGES()).length, PAGES().slice(-3)];
    });
    assert.equal(n[0] % 2, 0);
    assert.deepEqual(n[1], [14, 15, 13]);
  });

  assert.deepEqual(errors, []);
});
