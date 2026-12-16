import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('twisting a photo on the page with two fingers', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const page = await browser.newPage();
  await page.setViewport({ width: 1180, height: 820, hasTouch: true });
  t.after(async () => { await cleanup(); await srv.close(); });
  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.waitForSelector('#strip button[data-m="12"]');
  await page.click('#strip button[data-m="12"]');
  await page.evaluate(async () => {
    const { addPicture } = await import('/js/state/persistence.js');
    const { M, replacePicture } = await import('/js/state/store.js');
    const { change } = await import('/js/state/history.js');
    const c = document.createElement('canvas');
    c.width = 400; c.height = 300;
    c.getContext('2d').fillRect(0, 0, 400, 150);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', .9));
    const id = await addPicture(new File([blob], 'pic.jpg', { type: 'image/jpeg' }));
    change(() => replacePicture(M().slots[0], id));
  });
  await page.waitForSelector('.slot[data-s="0"].full');
  await new Promise((res) => setTimeout(res, 300));
  await page.click('.slot[data-s="0"]');
  await page.waitForSelector('.slot[data-s="0"].sel');
  const cdp = await page.createCDPSession();

  const slot = () => page.evaluate(async () => {
    const { app, M } = await import('/js/state/store.js');
    const s = M().slots[0];
    return { tilt: s.tilt || 0, rot90: s.rot90 || 0, x: s.x, y: s.y, zoom: app.ZOOM || 1 };
  });
  const twist = async (deg, spread = 1) => {
    const r = await page.$eval('.slot[data-s="0"]', (el) => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    const at = (a, d) => [
      { x: r.x - d * Math.cos(a), y: r.y - d * Math.sin(a), id: 1 },
      { x: r.x + d * Math.cos(a), y: r.y + d * Math.sin(a), id: 2 }
    ];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0, 50).slice(0, 1) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0, 50) });
    for (let k = 1; k <= 10; k++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(deg * k / 10 * Math.PI / 180, 50 * (1 + (spread - 1) * k / 10)) });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await new Promise((res) => setTimeout(res, 100));
  };

  await t.test('a small twist tilts the photo where the fingers leave it', async () => {
    const before = await slot();
    await twist(15);
    const after = await slot();
    assert.equal(after.tilt, 15);
    assert.equal(after.rot90, 0);
    assert.deepEqual([after.x, after.y], [before.x, before.y]);
  });

  await t.test('a twist close to straight snaps straight', async () => {
    await twist(-14);
    assert.equal((await slot()).tilt, 0);
  });

  await t.test('a big twist turns the picture a quarter turn', async () => {
    await twist(80);
    const s = await slot();
    assert.deepEqual([s.rot90, s.tilt], [90, 0]);
    await twist(-80);
    assert.equal((await slot()).rot90, 0);
  });

  await t.test('the finger left on the photo after a twist does not drag it', async () => {
    const before = await slot();
    const r = await page.$eval('.slot[data-s="0"]', (el) => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    const a = { x: r.x - 50, y: r.y, id: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a, { x: r.x + 50, y: r.y, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [a, { x: r.x + 45, y: r.y + 30, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [a] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + 120, y: a.y + 80, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await new Promise((res) => setTimeout(res, 100));
    const after = await slot();
    assert.deepEqual([after.x, after.y], [before.x, before.y]);
    assert.notEqual(after.tilt, before.tilt);
  });

  await t.test('Undo takes a twist back', async () => {
    const t0 = (await slot()).tilt;
    await twist(10);
    assert.notEqual((await slot()).tilt, t0);
    await page.click('#undo');
    assert.equal((await slot()).tilt, t0);
  });

  await t.test('pinching without twisting still zooms the page', async () => {
    await page.click('.slot[data-s="0"]');
    await page.waitForSelector('.slot[data-s="0"].sel');
    const before = await slot();
    await twist(0, 1.6);
    const after = await slot();
    assert.equal(after.tilt, before.tilt);
    assert.ok(after.zoom > before.zoom, `page zoomed from ${before.zoom} to ${after.zoom}`);
  });
});
