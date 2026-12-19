import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';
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
  await startFirst(page);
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

  await t.test('Straighten tilts the picture without leaving empty corners', async () => {
    await page.click('[data-x="crop"]');
    await page.waitForSelector('#ctilt');
    await page.$eval('#ctilt', (el) => { el.value = '6.5'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.equal(await page.$eval('#ctiltv', (el) => el.textContent), '+6.5°');
    await page.click('[data-x="ok"]');
    await page.waitForSelector('[data-x="orig"]');
    assert.deepEqual(await size(), { w: 400, h: 300, orig: true });
    const corner = await page.evaluate(async (pid) => {
      const { app } = await import('/js/state/store.js');
      const im = new Image();
      await new Promise((r) => { im.onload = r; im.src = app.imgs[pid]; });
      const c = document.createElement('canvas');
      c.width = 400; c.height = 300;
      const g = c.getContext('2d');
      g.drawImage(im, 0, 0);
      return [...g.getImageData(1, 1, 1, 1).data];
    }, id);
    assert.ok(corner[3] === 255 && corner[1] > 120, `corner is filled with the picture, got ${corner}`);
    const edit = await page.evaluate(async (pid) => (await import('/js/state/store.js')).app.LIB.find((z) => z.id === pid).edit, id);
    assert.equal(edit.tilt, 6.5);
  });

  await t.test('zoom buttons, the slider, and the mouse wheel zoom the crop box', async () => {
    await page.click('[data-x="crop"]');
    await page.waitForSelector('#czoom');
    const width = () => page.$eval('.cbox', (el) => el.getBoundingClientRect().width);
    const full = await width();
    await page.click('[data-x="zin"]');
    assert.ok(Math.abs(await width() - full / 1.25) < 2, 'Zoom in shrinks the box by a quarter');
    assert.equal(await page.$eval('#czoomv', (el) => el.textContent), '1.3×');
    await page.click('[data-x="zout"]');
    assert.ok(Math.abs(await width() - full) < 2, 'Zoom out goes back');
    const r = await page.$eval('.cropstage', (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    await page.mouse.move(r.x + r.w * 0.8, r.y + r.h * 0.2);
    await page.mouse.wheel({ deltaY: -300 });
    const zoomed = await page.$eval('.cbox', (el) => { const b = el.getBoundingClientRect(); return { w: b.width, h: b.height, x: b.x, y: b.y }; });
    assert.ok(zoomed.w < full * 0.6, `wheel zoomed in (${zoomed.w} vs ${full})`);
    const fx = (r.x + r.w * 0.8 - zoomed.x) / zoomed.w;
    const fy = (r.y + r.h * 0.2 - zoomed.y) / zoomed.h;
    assert.ok(Math.abs(fx - 0.8) < 0.02 && Math.abs(fy - 0.2) < 0.02, `the spot under the pointer stays put (${fx}, ${fy})`);
    await page.click('[data-x="cancel"]');
    await page.waitForSelector('[data-x="orig"]');
  });

  await t.test('search finds a picture by its place', async () => {
    await page.click('[data-x="back"]');
    await page.waitForSelector('#libq');
    await page.type('#libq', 'galves');
    const shown = await page.$$eval('.lp', (els) => els.filter((el) => el.style.display !== 'none').length);
    assert.equal(shown, 1);
    assert.deepEqual(errors, []);
  });

  await t.test('each calendar shows only its own pictures', async () => {
    const libIds = async () => {
      await page.click('#libbtn');
      await page.waitForSelector('#libq, .lib, .note');
      const ids = await page.$$eval('.lp [data-v]', (els) => [...new Set(els.map((el) => el.dataset.v))]);
      await page.click('[data-x="close"]');
      return ids;
    };
    await page.click('[data-x="close"]');
    const other = await page.evaluate(async () => {
      const { useCal, saveNow } = await import('/js/state/persistence.js');
      const { newCalendar } = await import('/js/state/model.js');
      const { app } = await import('/js/state/store.js');
      const first = app.CID;
      await useCal(newCalendar(2031));
      await saveNow();
      return first;
    });
    assert.deepEqual(await libIds(), [], 'the new calendar starts with no pictures');

    await page.evaluate(async (cid) => {
      const { useCal, getCal } = await import('/js/state/persistence.js');
      await useCal(await getCal(cid), cid);
    }, other);
    assert.deepEqual(await libIds(), [id], 'the calendar it was added in still has it');
  });

  await t.test('a picture used in a calendar shows there, and Remove keeps it for the others', async () => {
    const back = await page.evaluate(async (pid) => {
      const { useCal, saveNow } = await import('/js/state/persistence.js');
      const { newCalendar } = await import('/js/state/model.js');
      const { app } = await import('/js/state/store.js');
      const first = app.CID;
      const n = newCalendar(2032);
      n.family.push({ name: 'Grandpa', m: 3, d: 12, img: pid });
      await useCal(n);
      await saveNow();
      return { first, second: app.CID, cals: app.LIB.find((z) => z.id === pid).cals };
    }, id);
    assert.ok(back.cals.includes(back.first) && back.cals.includes(back.second), 'it belongs to both calendars');

    await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      app.S.family = [];
    });
    await page.click('#libbtn');
    await page.click(`.lp [data-x="rm"][data-v="${id}"]`);
    await page.click(`.lp [data-x="rm"][data-v="${id}"]`);
    await page.waitForFunction((pid) => !document.querySelector(`.lp [data-v="${pid}"]`), {}, id);
    await page.click('[data-x="close"]');
    const still = await page.evaluate(async ({ pid, first }) => {
      const { app } = await import('/js/state/store.js');
      return app.LIB.find((z) => z.id === pid)?.cals;
    }, { pid: id, first: back.first });
    assert.ok(still, 'the picture is still kept');
    assert.ok(still.includes(back.first) && !still.includes(back.second), 'only the first calendar keeps it');
  });

  await t.test('pictures from the shared library go to the calendars that use them', async () => {
    const got = await page.evaluate(async (pid) => {
      const { tagPictures, saveNow } = await import('/js/state/persistence.js');
      const { app } = await import('/js/state/store.js');
      app.S.family = [{ name: 'Grandpa', m: 3, d: 12, img: pid }];
      await saveNow();
      const unused = { id: 'img_oldunused', name: 'Old' };
      app.LIB.push(unused);
      delete app.LIB.find((z) => z.id === pid).cals;
      await tagPictures();
      const own = app.CALS.filter((c) => !c.demo).map((c) => c.id).sort();
      const r = { used: app.LIB.find((z) => z.id === pid).cals.sort(), unused: unused.cals.sort(), own, here: app.CID };
      app.LIB = app.LIB.filter((z) => z !== unused);
      return r;
    }, id);
    assert.deepEqual(got.used, [got.here], 'a used picture goes only where it is used');
    assert.deepEqual(got.unused, got.own, 'an unused one stays in every calendar');
    assert.deepEqual(errors, []);
  });
});
