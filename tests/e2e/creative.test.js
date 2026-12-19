import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('Layout, reading and page-order features', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 700 });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  t.after(async () => { await cleanup(); await srv.close(); });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.waitForSelector('#strip button[data-m="12"]');

  const run = (fn, ...args) => page.evaluate(fn, ...args);
  const store = "const { app } = await import('/js/state/store.js');";

  await t.test('a month whose birthday list does not fit the empty squares still fits on the page', async () => {
    const res = await page.evaluate(new Function(`return (async () => {
      ${store}
      const { setPV } = await import('/js/ui/panels.js');
      const S = app.S;
      S.year = 2027;
      S.style = { num: 'sturdy', note: 13.8, short: 1 };
      [['Walter & Ruth Whitfield', 'a', 1], ['Sam Baker', 'b', 2], ['Mark & Sarah Whitfield', 'a', 5], ['Leo Ortega', 'b', 21], ['Ellen Baker', 'b', 23], ['Mia Ortega', 'b', 30]]
        .forEach(([name, kind, d], k) => S.family.push({ id: 'f' + k, name, kind, m: 7, d, y: null, img: null }));
      S.cur = 7;
      app.sel = null;
      setPV('bot');
      app.hooks.render();
      await document.fonts.ready;
      const grid = document.querySelector('#bot .grid').getBoundingClientRect();
      const low = Math.max(...[...document.querySelectorAll('#bot .days > *')].map((c) => c.getBoundingClientRect().bottom));
      return { over: low - grid.bottom, all: ['Walter', 'Mia Ortega'].every((n) => document.querySelector('#bot .grid').textContent.includes(n)) };
    })()`));
    assert.ok(res.over <= 2, `the last row runs ${res.over}px past the calendar`);
    assert.ok(res.all, 'every name is still on the page');
  });

  await t.test('Remove empty spots clears them, and Undo brings them back', async () => {
    const before = await page.evaluate(new Function(`return (async () => {
      ${store}
      app.S.cur = 3;
      const { setPV } = await import('/js/ui/panels.js');
      setPV('bot');
      app.sel = null;
      app.hooks.render();
      return app.S.months[3].slots.filter((s) => !s.img && (s.on || 'coll') !== 'top').length;
    })()`));
    assert.ok(before > 0, 'a blank month starts with empty spots');
    await page.click('#side [data-a="rmempty"]');
    const after = await page.evaluate(new Function(`return (async () => { ${store} return app.S.months[3].slots.filter((s) => !s.img && (s.on || 'coll') !== 'top').length; })()`));
    assert.equal(after, 0);
    await page.click('#undo');
    const back = await page.evaluate(new Function(`return (async () => { ${store} return app.S.months[3].slots.filter((s) => !s.img && (s.on || 'coll') !== 'top').length; })()`));
    assert.equal(back, before);
  });

  await t.test('Fit my photos lays out one spot per photo with no overlaps, leaving room for words', async () => {
    await page.evaluate(new Function(`return (async () => {
      ${store}
      const m = app.S.months[3];
      m.slots = m.slots.filter((s) => (s.on || 'coll') === 'top');
      for (let k = 0; k < 7; k++) m.slots.push({ img: 'meadow', cap: k === 0 ? 'First' : '', x: 10 * k, y: 10 * k, w: 100, h: 100 });
      app.hooks.render();
    })()`));
    await page.click('#side [data-a="layout"]');
    await page.waitForSelector('#dlg.open [data-x="fit"]');
    await page.click('#dlg.open [data-x="room"][data-v="bottom"]');
    await page.waitForSelector('#dlg.open [data-x="room"][data-v="bottom"].on');
    await page.click('#dlg.open [data-x="fit"]');
    const r = await page.evaluate(new Function(`return (async () => {
      ${store}
      return app.S.months[3].slots.filter((s) => (s.on || 'coll') === 'coll').map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, img: s.img, cap: s.cap }));
    })()`));
    assert.equal(r.length, 7);
    assert.ok(r.every((s) => s.img), 'every photo kept');
    assert.equal(r[0].cap, 'First', 'captions stay with their photo');
    assert.ok(Math.max(...r.map((s) => s.y + s.h)) <= 782 - 150, 'room left at the bottom');
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
      const a = r[i], b = r[j];
      assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), 'no overlap');
    }
  });

  await t.test('white words on the white calendar get a gentle hint and a one-click fix', async () => {
    await page.evaluate(new Function(`return (async () => {
      ${store}
      const m = app.S.months[3];
      m.texts.push({ id: 'wt', on: 'bot', text: 'Rejoice always', x: 640, y: 480, size: 34, font: 'hand', color: '#ffffff', shadow: 0, align: 'left' });
      app.sel = { k: 'text', id: 'wt' };
      app.hooks.render();
    })()`));
    await page.waitForSelector('#side .readhint [data-a="tfix"]');
    await page.click('#side .readhint [data-a="tfix"]');
    await page.waitForFunction(() => !document.querySelector('#side .readhint'));
    const col = await page.evaluate(new Function(`return (async () => { ${store} return app.S.months[3].texts.find((t) => t.id === 'wt').color; })()`));
    assert.notEqual(col, '#ffffff');
  });

  await t.test('picking a color that blends in scrolls the hint into view', async () => {
    await page.evaluate(new Function(`return (async () => {
      ${store}
      const m = app.S.months[3];
      m.texts.push({ id: 'dt', on: 'bot', text: 'Kite day', x: 640, y: 480, size: 34, font: 'hand', color: '#222222', shadow: 0, align: 'left' });
      app.sel = { k: 'text', id: 'dt' };
      app.hooks.render();
    })()`));
    await page.waitForSelector('#side [data-a="tcolor"][data-v="#ffffff"]');
    assert.equal(await page.$('#side .readhint'), null, 'dark words read fine');
    await page.evaluate(() => document.querySelector('#side [data-a="tcolor"][data-v="#ffffff"]').click());
    await page.waitForSelector('#side .readhint');
    await page.waitForFunction(() => {
      const s = document.querySelector('#side').getBoundingClientRect();
      const h = document.querySelector('#side .readhint').getBoundingClientRect();
      const foot = document.querySelector('#side .sfoot')?.offsetHeight || 0;
      return h.top >= s.top && h.bottom <= s.bottom - foot + 1;
    }, { timeout: 3000 });
  });

  await t.test('a caption typed on a photo shows in its own bar as she types', async () => {
    await page.evaluate(new Function(`return (async () => {
      ${store}
      const m = app.S.months[3];
      const i = m.slots.findIndex(s => s.img);
      Object.assign(m.slots[i], { cap: '', capPos: 'bottom', capBg: '#116174' });
      app.sel = { k: 'slot', i };
      app.hooks.render();
      window.__capSlot = i;
    })()`));
    await page.waitForSelector('#scap');
    await page.focus('#scap');
    await page.keyboard.type('One last knot');
    const live = await page.evaluate(() => {
      const b = document.querySelector(`.slot[data-s="${window.__capSlot}"] > b`);
      return { bottom: b.classList.contains('cb'), bar: b.querySelector('span')?.style.background, text: b.textContent };
    });
    assert.equal(live.text, 'One last knot');
    assert.ok(live.bottom, 'caption sits at the bottom while typing');
    assert.match(live.bar, /rgb\(17, 97, 116\)|#116174/i, 'caption shows its color bar while typing');
  });

  await t.test('a letter brings a facing photo page, after the cover or before the back', async () => {
    await page.evaluate(new Function(`return (async () => { ${store} app.sel = null; app.hooks.render(); })()`));
    await page.waitForSelector('#side [data-a="dedtog"][data-v="front"]');
    await page.evaluate(() => document.querySelector('#side [data-a="dedtog"][data-v="front"]').click());
    await page.waitForFunction(() => document.querySelector('#strip button[data-m="15"]'));
    const order = await page.$$eval('#strip button[data-m]', (els) => els.map((e) => +e.dataset.m).filter((n) => !Number.isNaN(n)));
    assert.deepEqual(order.slice(0, 4), [12, 14, 15, 0]);
    await page.evaluate(() => document.querySelector('#side [data-a="dedat"][data-v="end"]').click());
    await page.waitForFunction(() => [...document.querySelectorAll('#strip button[data-m]')].slice(-3).map((e) => e.dataset.m).join() === '14,15,13');
    const order2 = await page.$$eval('#strip button[data-m]', (els) => els.map((e) => +e.dataset.m).filter((n) => !Number.isNaN(n)));
    assert.deepEqual(order2.slice(-3), [14, 15, 13], 'the photo page moves with the letter so the back cover stays outside');
  });

  await t.test('no errors along the way', () => {
    assert.deepEqual(errors, []);
  });
});
