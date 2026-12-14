import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer } from '../helpers.js';
import { exifBlock } from '../exif-fixture.js';

test('My pictures: open a picture to rename, date, and crop it', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1180, height: 820 });
  page.on('pageerror', (err) => errors.push(err.message));
  t.after(async () => { await cleanup(); await srv.close(); });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#libbtn');
  const app1 = [...exifBlock().slice(6)];
  const id = await page.evaluate(async (exif) => {
    const { useCal, addPicture, save } = await import('/js/state/persistence.js');
    const { newCalendar } = await import('/js/state/model.js');
    await useCal(newCalendar(2030));
    const c = document.createElement('canvas');
    c.width = 400; c.height = 300;
    const g = c.getContext('2d');
    g.fillStyle = '#2a6'; g.fillRect(0, 0, 400, 300);
    const jpg = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer());
    const len = exif.length + 2;
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 255, ...exif, ...jpg.slice(2)]);
    const got = await addPicture(new File([bytes], 'IMG_0412.jpg', { type: 'image/jpeg', lastModified: Date.now() }));
    save();
    return got;
  }, app1);
  assert.ok(id, 'the picture was added');

  const size = () => page.evaluate(async (pid) => {
    const { app } = await import('/js/state/store.js');
    const { idbGet } = await import('/js/state/idb.js');
    const im = new Image();
    await new Promise((r) => { im.onload = r; im.src = app.imgs[pid]; });
    return { w: im.naturalWidth, h: im.naturalHeight, orig: !!(await idbGet('orig:' + pid)) };
  }, id);

  await t.test('clicking a picture opens its details, with the date and camera from the photo', async () => {
    await page.click('#libbtn');
    await page.click(`.lp button[data-x="view"][data-v="${id}"]`);
    await page.waitForSelector('#pnm');
    assert.equal(await page.$eval('#pdt', (el) => el.value), '2025-06-14');
    const info = await page.$eval('#pinfo', (el) => el.textContent);
    assert.match(info, /June 14, 2025/);
    assert.match(info, /Apple iPhone 15/);
  });

  await t.test('name and place are kept as she types', async () => {
    await page.click('#pnm', { clickCount: 3 });
    await page.keyboard.type('Beach day');
    await page.type('#ppl', 'Galveston');
    const it = await page.evaluate(async (pid) => (await import('/js/state/store.js')).app.LIB.find((z) => z.id === pid), id);
    assert.equal(it.name, 'Beach day');
    assert.equal(it.place, 'Galveston');
    assert.equal(it.takenMonth, 5);
  });

  await t.test('turn and crop square changes the picture and keeps the original', async () => {
    await page.click('[data-x="crop"]');
    await page.waitForSelector('.cbox');
    await page.click('[data-x="rr"]');
    await page.click('[data-x="shape"][data-v="1"]');
    await page.click('[data-x="ok"]');
    await page.waitForSelector('[data-x="orig"]');
    assert.deepEqual(await size(), { w: 300, h: 300, orig: true });
  });

  await t.test('dragging a corner makes the crop box smaller', async () => {
    await page.click('[data-x="crop"]');
    await page.waitForSelector('.cbox');
    const before = await page.$eval('.cbox', (el) => el.getBoundingClientRect().width);
    const h = await page.$eval('.cbox i[data-c="se"]', (el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(h.x, h.y);
    await page.mouse.down();
    await page.mouse.move(h.x - 80, h.y - 80, { steps: 4 });
    await page.mouse.up();
    const after = await page.$eval('.cbox', (el) => el.getBoundingClientRect().width);
    assert.ok(after < before - 40, `box shrank from ${before} to ${after}`);
    await page.click('[data-x="cancel"]');
    await page.waitForSelector('[data-x="orig"]');
  });

  await t.test('Back to original restores the untouched picture', async () => {
    await page.click('[data-x="orig"]');
    await page.waitForFunction(() => !document.querySelector('[data-x="orig"]') && document.querySelector('#pnm'));
    assert.deepEqual(await size(), { w: 400, h: 300, orig: false });
  });

  await t.test('search finds a picture by its place', async () => {
    await page.click('[data-x="back"]');
    await page.waitForSelector('#libq');
    await page.type('#libq', 'galves');
    const shown = await page.$$eval('.lp', (els) => els.filter((el) => el.style.display !== 'none').length);
    assert.equal(shown, 1);
    assert.deepEqual(errors, []);
  });
});
