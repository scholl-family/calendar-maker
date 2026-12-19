import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('finer steps in the side panel, with the quick buttons kept', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 2000 });
  page.on('pageerror', (err) => errors.push(err.message));
  t.after(async () => { await cleanup(); await srv.close(); });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.click('#strip button[data-m="0"]');
  await page.evaluate(async () => {
    const { addPicture } = await import('/js/state/persistence.js');
    const { M, app, replacePicture } = await import('/js/state/store.js');
    const { change } = await import('/js/state/history.js');
    const { setPV } = await import('/js/ui/panels.js');
    setPV('bot');
    const c = document.createElement('canvas');
    c.width = 400; c.height = 300;
    c.getContext('2d').fillRect(0, 0, 400, 150);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', .9));
    const id = await addPicture(new File([blob], 'pic.jpg', { type: 'image/jpeg' }));
    change(() => { replacePicture(M().slots[0], id); M().slots[0].cap = 'Lake day'; });
    app.openSec.add('shape');
    app.openSec.add('capfmt');
    app.openSec.add('tmore');
  });
  const click = (sel) => page.$eval(sel, (b) => b.click());
  const slot = () => page.evaluate(async () => { const { M } = await import('/js/state/store.js'); return M().slots[0]; });
  const words = () => page.evaluate(async () => { const { curText } = await import('/js/state/store.js'); return curText(); });
  const readout = (act) => page.$eval(`#side [data-a="${act}"][data-v="1"]`, (b) => b.parentElement.querySelector('output').textContent);
  const selectSlot = async () => {
    await page.waitForSelector('.slot[data-s="0"].full');
    await page.evaluate(async () => { const { app } = await import('/js/state/store.js'); app.sel = { k: 'slot', i: 0 }; app.hooks.render(); });
    await page.waitForSelector('#side [data-a="stilt"]');
  };

  await t.test('a photo tilts past ±4 degrees one degree at a time, without a touch screen', async () => {
    await selectSlot();
    await click('#side [data-a="stilt"][data-v="-4"]');
    for (let k = 0; k < 3; k++) await click('#side [data-a="stiltby"][data-v="-1"]');
    assert.equal((await slot()).tilt, -7);
    assert.equal(await readout('stiltby'), '7° left');
    assert.match(await page.$eval('.slot[data-s="0"]', (el) => el.style.transform), /rotate\(-7deg\)/);
    await click('#undo');
    assert.equal((await slot()).tilt, -6, 'each step is one Undo');
    await selectSlot();
    await click('#side [data-a="stilt"][data-v="0"]');
    assert.equal((await slot()).tilt, undefined);
    await click('#side [data-a="stiltby"][data-v="1"]');
    assert.equal(await readout('stiltby'), '1° right');
  });

  await t.test('a caption grows or shrinks one size at a time', async () => {
    await click('#side [data-a="scapsz"][data-v="1"]');
    assert.equal((await slot()).capSize, 17);
    assert.equal(await readout('scapsz'), 'Size 17');
    await click('#side [data-a="scapsz"][data-v="-1"]');
    await click('#side [data-a="scapsz"][data-v="-1"]');
    assert.equal((await slot()).capSize, 15);
    assert.equal(await page.$eval('.slot[data-s="0"] > b', (el) => el.style.fontSize), '15px');
  });

  await t.test('words tilt by one degree as well as by the quick five', async () => {
    await page.evaluate(async () => { const { app } = await import('/js/state/store.js'); app.sel = null; app.hooks.render(); });
    await click('#side [data-a="addwords"]');
    await page.waitForSelector('#side [data-a="trot"][data-v="-5"]');
    await click('#side [data-a="trot"][data-v="-5"]');
    await click('#side [data-a="trot"][data-v="1"]');
    assert.equal((await words()).rot, -4);
    assert.equal(await readout('trot'), '4° left');
    await click('#side [data-a="trot"][data-v="1"]');
    await click('#side [data-a="trot"][data-v="1"]');
    assert.equal((await words()).rot, -2);
    await click('#side [data-a="trot"][data-v="0"]');
    assert.equal(await readout('trot'), 'Straight');
  });

  await t.test('a line width can be matched closely, and Auto is still there', async () => {
    const tbw = () => page.evaluate(async () => { const { curText } = await import('/js/state/store.js'); return document.querySelector(`.tbox[data-t="${curText().id}"]`).offsetWidth; });
    const auto = await tbw();
    await click('#side [data-a="twidby"][data-v="10"]');
    assert.equal((await words()).w, auto + 10);
    await click('#side [data-a="twid"][data-v="1"]');
    const wide = (await words()).w;
    assert.ok(wide > auto + 10, 'Wider still makes a big step');
    await click('#side [data-a="twidby"][data-v="-10"]');
    assert.equal((await words()).w, wide - 10);
    await click('#side [data-a="twid"][data-v="0"]');
    assert.equal((await words()).w, undefined);
  });

  assert.deepEqual(errors, []);
});
