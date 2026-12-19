import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('Illustrated months in print review', async (t) => {
  const srv = await startTestServer();
  t.after(srv.close);
  const { browser, cleanup } = await launchBrowser();
  t.after(cleanup);
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  await page.goto(srv.url);
  await startFirst(page);
  await page.waitForSelector('#strip [data-m="4"]');

  await t.test('imports and thumbnails keep alpha, opaque PNGs stay compact', async () => {
    const result = await page.evaluate(async () => {
      const { shrink, thumbOf } = await import('/js/state/persistence.js');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 480;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#123d40';
      ctx.fillRect(0, 0, 480, 480);
      const encode = async () => shrink(await new Promise(r => canvas.toBlob(r)), 400);
      const solid = await encode();
      ctx.clearRect(0, 360, 480, 120);
      const art = await encode();
      const thumbnail = await thumbOf(art.d);
      const sample = async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        ctx.clearRect(0, 0, 480, 480);
        ctx.drawImage(image, 0, 0);
        return [10, image.height - 10].map(y => ctx.getImageData(10, y, 1, 1).data[3]);
      };
      return [solid.b.type, art.b.type, await sample(art.d), await sample(thumbnail)];
    });
    assert.deepEqual(result, ['image/jpeg', 'image/png', [255, 0], [255, 0]]);
  });

  await t.test('warns only when print content is at risk, without moving anything', async () => {
    const result = await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      const { printCheck } = await import('/js/pdf/check.js');
      const { newCalendar } = await import('/js/state/model.js');
      const S = app.S = newCalendar(2026);
      S.cur = 4;
      const m = S.months[4];
      m.top = 'meadow';
      m.cap = 'A short caption';
      const photo = { img: 'lake', on: 'page', x: 641, y: 177, w: 123, h: 95 };
      m.slots = [photo];
      const check = async () => {
        const before = JSON.stringify(m);
        const results = await printCheck();
        if (before !== JSON.stringify(m)) throw Error('print review changed May');
        return results.filter(r => r[0] === 4).map(r => [r[1], !!r.fix, r.pv]);
      };
      app.hooks.render();
      const clear = await check();
      S.family.push({ id: 'a', name: 'Tom & Nora', m: 4, d: 15, y: 2003, kind: 'a' });
      m.cap = 'Very long caption '.repeat(12);
      Object.assign(photo, { x: 700, y: 720 });
      const obscured = await check();
      Object.assign(photo, { x: 641, y: 177 });
      m.cap = 'Gathering in the garden '.repeat(6);
      m.capWrap = true;
      S.family = [];
      const wrapped = await check();
      m.capWrap = false;
      const unwrapped = await check();
      m.cap = '';
      S.family = [{ id: 'b', name: 'Tom', m: 4, d: 6, y: 1975, kind: 'b' },
        { id: 'g', name: 'Lily', m: 4, d: 22, y: 2026, kind: 'g' }];
      m.lbox = { x: 698, y: 704, w: 250, size: 15.5, bg: '' };
      photo.x = 947;
      const day = await check();
      photo.x = 641;
      const fixed = await check();
      m.lbox.y = 725;
      const line = await check();
      m.lbox.y = 180;
      m.lbox.x = 805;
      const movable = await check();
      return { clear, obscured, day, fixed, line, movable, wrapped, unwrapped };
    });
    assert.deepEqual(result.clear, []);
    assert.deepEqual(result.wrapped, []);
    assert.deepEqual(result.unwrapped, [['May: the big picture caption is cut off', true, 'top']]);
    assert.deepEqual(result.obscured, [
      ['May: the big picture caption is cut off', true, 'top'],
      ['May: a picture may hide a list', false, 'bot']
    ]);
    assert.deepEqual(result.day, [['May: a picture may hide part of day 1', false, 'bot']]);
    assert.deepEqual(result.fixed, []);
    assert.deepEqual(result.movable, [['May: the movable list may hide part of day 1', false, 'bot']]);
    assert.deepEqual(result.line, [['May: the bottom calendar line crosses a list', false, 'bot']]);
  });
});
