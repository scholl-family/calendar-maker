import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('Designing a month', async t => {
  const srv = await startTestServer();
  t.after(srv.close);
  const { browser, cleanup } = await launchBrowser();
  t.after(cleanup);
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.setViewport({ width: 1366, height: 700 });
  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  const side = async action => {
    const button = `#side [data-a="${action}"]`;
    await page.$eval(button, el => el.scrollIntoView({ block: 'center' }));
    await page.click(button);
  };
  const dialog = action => page.click(`#dlg.open [data-x="${action}"]`);
  const start = async () => page.evaluate(async () => {
    const { app, M } = await import('/js/state/store.js');
    const { newCalendar } = await import('/js/state/model.js');
    const { setPV } = await import('/js/ui/panels.js');
    app.S = newCalendar(2026);
    app.S.cur = 4;
    app.sel = null;
    M().top = 'lake';
    M().slots = [];
    app.LIB = ['lake', 'meadow', 'garden'].map(id => ({ id, name: id }));
    setPV('bot');
    app.hooks.render();
  });
  const state = () => page.evaluate(async () => (await import('/js/state/store.js')).M());

  await t.test('loose photos can join the strip and make room for a new anniversary', async () => {
    await start();
    await page.evaluate(async () => {
      const { app, M, markFinished } = await import('/js/state/store.js');
      M().slots = ['lake', 'garden', 'meadow'].map((img, i) =>
        ({ img, cap: '', on: 'page', x: 510 + 130 * i, y: 177, w: 123, h: 95 }));
      M().slots.push({ img: 'lake', on: 'page', x: 514, y: 45, w: 110, h: 75 });
      app.S.family = [{ id: 'b', name: 'Tom', d: 6, m: 4, kind: 'b' }];
      markFinished(M());
      app.S.family.push({ id: 'a', name: 'Tom & Nora', kind: 'a', d: 15, m: 4 });
      app.hooks.render();
    });
    assert.ok(await page.$('#side .strip-alert'));
    await side('overlap');
    await side('strip');
    await side('stripuse');
    const after = await state();
    assert.equal(after.strip.length, 3);
    assert.equal(after.slots.length, 1);
    assert.equal(after.fin, 1);
    assert.equal(await page.$$eval('.photo-strip .strip-frame', els => els.length), 3);
    assert.match(await page.$eval('#bot [data-run=end]', el => el.textContent), /Tom & Nora/);
    await page.click('#undo');
    assert.equal((await state()).slots.length, 4);
    await page.click('#redo');
    assert.deepEqual((await state()).strip, after.strip);
    await page.click('#bot [data-pic="0"]');
    await page.click('#side [data-a=stripmove][data-v="1"]');
    await page.$eval('#side [data-crop=zoom]', el => { el.value = 1.5; el.dispatchEvent(new Event('input')); });
    assert.equal((await state()).strip[1].img, 'lake');
    assert.equal((await state()).strip[1].zoom, 1.5);
    await side('stripdel');
    assert.equal((await state()).strip.length, 2);
    await page.click('#undo');
    await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      const { applyYear } = await import('/js/state/model.js');
      const { change } = await import('/js/state/history.js');
      change(() => applyYear(app.S, 2035));
    });
    assert.equal(await page.$$eval('#bot .day', els => els.length), 31);
    assert.match(await page.$eval('#bot .grid', el => el.textContent), /Tom & Nora/);
    assert.equal((await state()).strip.length, 3);
  });

  await t.test('unplaced pictures remain editable and print review offers a direct way back', async () => {
    await start();
    await page.click('#strip [data-m="1"]'); // February 2026 has exactly four weeks.
    await side('strip');
    await side('stripadd');
    await page.click('[data-x=tog][data-v=meadow]');
    await page.click('[data-x=tog][data-v=lake]');
    await dialog('usemany');
    assert.equal(await page.$$eval('.strip-picks span', els => els.length), 2);
    await side('done');
    await page.click('#pdf');
    await page.waitForSelector('#dlg.open [data-x=scope]');
    await page.click('[data-x=scope][data-v=one]');
    const text = await page.$eval('#box .plist', el => el.textContent);
    assert.match(text, /2 strip pictures are off the page/);
    assert.doesNotMatch(text, /March|January/);
    assert.equal(await page.$('#box [data-x=all]'), null);
    await dialog('goto');
    await page.click('#side [data-a=stripat][data-v=row]');
    assert.equal(await page.$$eval('#bot [data-run=row] .strip-frame', els => els.length), 2);
    assert.deepEqual((await state()).strip.map(p => p.img), ['meadow', 'lake']);
    assert.equal(await page.$('#side .strip-alert'), null);
  });

  await t.test('a preview can be cancelled, a title follows its portrait, and Lock survives bulk fill', async () => {
    await start();
    await page.evaluate(async () => {
      const { app, M } = await import('/js/state/store.js');
      M().slots = Array.from({ length: 10 }, (_, i) => ({
        img: 'lake', cap: 'Photo ' + i, x: i ? 150 : 0, y: 0, w: 140, h: 180
      }));
      M().texts.push({ id: 'lily', text: 'Lily', x: 55, y: 80, on: 'bot', size: 30, color: '#ffffff' });
      app.hooks.render();
    });
    const before = await state();
    await page.click('#bot .slot[data-s="0"]');
    await side('feature');
    await dialog('close');
    assert.deepEqual(await state(), before);
    await side('feature');
    await page.click('#box [data-x=position][data-v=bottom]');
    await page.click('#box [data-x=borders][data-v=off]');
    await dialog('fit');
    const m = await state();
    const portrait = m.slots[0];
    assert.ok(portrait.featured && m.slots.every(s => s.nob));
    assert.equal(portrait.y, 500);
    assert.equal(m.texts.at(-1).y, 580);
    await page.click('#bot .slot[data-s="0"]');
    await page.keyboard.press('ArrowLeft');
    assert.equal((await state()).texts.at(-1).x, 54);
    await page.click('#undo');
    await page.click('#bot .slot[data-s="0"]');
    await page.click('#side [data-g=arr] summary');
    await side('slock');
    await side('done');
    await side('fill');
    await page.click('[data-x=tog][data-v=meadow]');
    await dialog('usemany');
    const filled = await state();
    assert.equal(filled.slots.length, 11);
    assert.deepEqual(filled.slots.find(s => s.lock), { ...portrait, lock: true });
    assert.equal(filled.texts.at(-1).y, 580);
    assert.ok(filled.slots.filter(s => !s.lock).every(s => s.y + s.h < 500));
  });

  await t.test('all 120 supported months preserve dates and names with an added strip row', async () => {
    await start();
    const issues = await page.evaluate(async () => {
      const { app, M } = await import('/js/state/store.js');
      const { CALENDAR_YEARS } = await import('/js/core/util.js');
      const issues = [];
      app.S.family = Array.from({ length: 12 }, (_, m) => ({ m, d: 6, name: 'Tom', id: 't' + m, kind: 'b' }));
      for (const year of CALENDAR_YEARS) {
        app.S.year = year;
        for (let i = 0; i < 12; i++) {
          app.S.cur = i;
          M().strip = Array.from({ length: 6 }, () => ({ img: 'lake' }));
          M().stripAt = 'row';
          app.S.gs.wide = ['m', 'w', 'n'][i % 3];
          app.hooks.render();
          const grid = document.querySelector('#bot .grid');
          const dates = grid.querySelectorAll('.day');
          const art = grid.querySelector('.photo-strip');
          if (!art || art.children.length !== 6 || art.getBoundingClientRect().bottom > grid.getBoundingClientRect().bottom ||
              dates.length !== new Date(year, i + 1, 0).getDate() || !grid.textContent.includes('Tom') ||
              grid.querySelector('.lists.over')) issues.push([year, i]);
        }
      }
      return issues;
    });
    assert.deepEqual(issues, []);
  });

  await t.test('the open year, a blank calendar and a new copy offer 2026 to 2035', async () => {
    const years = Array.from({ length: 10 }, (_, i) => String(2026 + i));
    const options = selector => page.$$eval(selector + ' option:not(:disabled)', els => els.map(e => e.value));
    await start();
    const home = async () => {
      await page.click('#calbtn');
      await page.waitForFunction(() => document.body.classList.contains('homeview'));
    };
    await home();
    await page.click('#home [data-h=rename]');
    await page.waitForSelector('#hyear');
    assert.deepEqual(await options('#hyear'), years);
    await page.select('#hyear', '2035');
    await page.click('#home [data-h=renameok]');
    await page.waitForFunction(() => /It is now for 2035/.test(document.querySelector('#home .hside').textContent));
    await page.click('#home [data-pick=new]');
    assert.deepEqual(await options('#hyear'), years);
    await page.select('#hyear', '2028');
    await page.click('#home [data-h=copy]');
    await page.waitForFunction(() => document.querySelector('#calbtn').textContent.includes('2028'));
    await home();
    await page.click('#home [data-pick=new]');
    await page.click('#home [data-h=fresh]');
    await page.waitForSelector('#blankYear');
    assert.deepEqual(await options('#blankYear'), years);
    await page.select('#blankYear', '2035');
    await page.click('#box .lookc');
    await page.waitForFunction(() => document.querySelector('#calbtn').textContent.includes('2035'));
    assert.equal((await state()).texts.find(t => t.yearTok).text, '2035');
  });
  assert.deepEqual(errors, []);
});
