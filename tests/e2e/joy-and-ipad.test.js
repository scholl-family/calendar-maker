import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('Joy-to-use features & iPad responsiveness', async (t) => {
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

  await t.test('Looks & themes button offers 6 distinct palettes and applies cleanly', async () => {
    await page.click('#looksbtn');
    await page.waitForSelector('#dlg.open .lookc');
    const lookInfo = await page.$$eval('#dlg.open .lookc', (cards) =>
      cards.map((c) => ({
        id: c.dataset.v,
        colors: [...c.querySelectorAll('.lsw i')].map((i) => i.style.background).join('|')
      }))
    );
    assert.ok(lookInfo.length >= 6, 'should show at least 6 built-in looks');
    assert.equal(new Set(lookInfo.map((x) => x.colors)).size, lookInfo.length, 'every look card shows distinct colors');

    await page.click('#dlg.open .lookc[data-v="coastal"]');
    await page.waitForSelector('#backbar [data-k="keep"]');
    await page.click('#backbar [data-k="keep"]');
    const look = await page.evaluate(async () => (await import('/js/state/store.js')).app.S.look);
    assert.equal(look, 'coastal');
  });

  await t.test('Day panel supports prev/next stepping, expanded symbol categories, and Repeat every year', async () => {
    await page.click('#strip [data-m="4"]'); // May
    await page.click('[data-pv="bot"]');
    await page.click('#bot .day[data-d="6"]');
    await page.waitForSelector('#side .dnote');
    await page.waitForFunction(() => document.activeElement?.classList.contains('dnote'));
    await page.keyboard.type("Dad's birthday");
    await page.waitForSelector('#side [data-a="dayrepeat"]');
    await page.click('#side [data-a="dayrepeat"]');

    const addedToFamily = await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      return app.S.family.some((f) => f.m === 4 && f.d === 6 && f.name.includes('Dad'));
    });
    assert.equal(addedToFamily, true, 'Repeat every year should add the event to Important dates');

    // Step to May 7 and add a Trips symbol (plane)
    await page.click('#side [data-a="daystep"][data-v="1"]');
    await page.waitForFunction(() => document.querySelector('#side h2')?.textContent.includes('May 7'));
    await page.click('#side [data-a="daysym"]');
    await page.waitForSelector('#side [data-a="symcat"][data-v="trips"]');
    await page.click('#side [data-a="symcat"][data-v="trips"]');
    await page.waitForSelector('#side [data-a="dayaddsym"][data-v="plane"]');
    await page.click('#side [data-a="dayaddsym"][data-v="plane"]');
    await page.waitForSelector('#side [data-a="done"]');

    // Selecting a text box clears stale day selection highlight and Quick Styles work
    await page.click('#side [data-a="done"]');
    await page.click('#side [data-a="addwords"]');
    await page.waitForSelector('#side [data-a="tpreset"][data-v="sticker"]');
    const staleDaySel = await page.$('#bot .day.sel');
    assert.equal(staleDaySel, null, 'selecting words clears any day selection outline');
    await page.click('#side [data-a="tpreset"][data-v="sticker"]');
    const txFont = await page.evaluate(async () => {
      const { curText } = await import('/js/state/store.js');
      return curText()?.font;
    });
    assert.equal(txFont, 'script');
    await page.click('#side [data-a="done"]');
  });

  await t.test('Important dates has sticky tabs, month filter pills, and cancelling photo picker returns cleanly', async () => {
    await page.click('#datesbtn');
    await page.waitForSelector('#dlg.open .fam-tabs');
    await page.click('#dlg.open [data-x="tab"][data-v="holidays"]');
    await page.waitForSelector('#dlg.open .hol-card');
    await page.click('#dlg.open [data-x="tab"][data-v="people"]');
    await page.waitForSelector('#dlg.open .fam[data-f]');

    // Filter to May (index 4) where Dad's birthday was added
    await page.click('#dlg.open [data-x="fmo"][data-v="4"]');
    const rowCount = await page.$$eval('#dlg.open .fam[data-f]', (els) => els.length);
    assert.equal(rowCount, 1);

    // Open photo picker for this row and cancel with Escape -> must return to Important dates!
    await page.click('#dlg.open .fam[data-f] .av');
    await page.waitForFunction(() => document.querySelector('#dlg.open h3')?.textContent.includes('Choose a picture'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('#dlg.open h3')?.textContent === 'Important dates');
    await page.click('#dlg.open [data-x="close"]');
  });

  await t.test('Wall-spread viewer pairs picture and calendar pages with spiral rings', async () => {
    await page.click('#ovbtn');
    await page.waitForSelector('#ovpane [data-go="wall"]');
    await page.click('#ovpane [data-go="wall"]');
    await page.waitForSelector('#viewer.open');
    // Cover is spread 1, step to January (spread 2) which has top + rings + bottom
    await page.click('#viewer [data-v="next"]');
    await page.waitForSelector('#viewer .vwall .vrings');
    const sheetsInSpread = await page.$$eval('#viewer .vwall .ovw', (els) => els.length);
    assert.equal(sheetsInSpread, 2, 'month wall spread shows both Picture page and Calendar page');
    await page.click('#viewer [data-v="close"]');
    await page.click('#ovpane [data-go="back"]');
  });

  await t.test('iPad Portrait (820x1180) keeps full-width sheet and toggleable tools drawer', async () => {
    await page.setViewport({ width: 820, height: 1180 });
    await page.waitForTimeout?.(100);
    await new Promise((r) => setTimeout(r, 150));
    const metrics = await page.evaluate(() => {
      const sheetW = document.querySelector('#botwrap').getBoundingClientRect().width;
      const stageRight = document.querySelector('#stage').getBoundingClientRect().right;
      const zoomRight = document.querySelector('.zoombar').getBoundingClientRect().right;
      const toolsVisible = getComputedStyle(document.querySelector('#toolstog')).display !== 'none';
      return { sheetW, clippedZoom: zoomRight > stageRight + 4, toolsVisible };
    });
    assert.ok(metrics.sheetW >= 740, `Expected full-width sheet on iPad Portrait, got ${metrics.sheetW}px`);
    assert.equal(metrics.clippedZoom, false, 'Zoom controls must not clip off the stage on iPad Portrait');
    assert.equal(metrics.toolsVisible, true, 'Tools toggle button should be visible on iPad Portrait');

    // Toggle tools hidden & back
    await page.click('#toolstog');
    const sideHidden = await page.$eval('#side', (el) => getComputedStyle(el).display === 'none');
    assert.equal(sideHidden, true);
    await page.click('#toolstog');
  });

  await t.test('iPad Landscape (1180x820) has zero rail clipping', async () => {
    await page.setViewport({ width: 1180, height: 820 });
    await new Promise((r) => setTimeout(r, 150));
    const clipped = await page.evaluate(() => {
      const rail = document.querySelector('.rail').getBoundingClientRect();
      const bad = [];
      document.querySelectorAll('.rail button').forEach((b) => {
        if (!b.offsetParent) return;
        const r = b.getBoundingClientRect();
        if (r.right > rail.right + 2 || b.scrollWidth > b.clientWidth + 2) {
          bad.push(b.textContent.trim());
        }
      });
      return bad;
    });
    assert.deepEqual(clipped, [], 'No left rail buttons should clip on iPad Landscape');
  });

  assert.deepEqual(errors, []);
});
