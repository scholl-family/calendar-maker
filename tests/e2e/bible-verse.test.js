import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startFirst, startTestServer } from '../helpers.js';

test('a Bible verse can be found three ways and added without retyping', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => {
    await cleanup();
    await srv.close();
  });
  const errors = [];
  const asked = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 650 });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (r.url().includes('/bible/')) asked.push(r.url()); });

  const click = (s) => page.$eval(s, (el) => el.click());
  const text = (s) => page.$eval(s, (el) => el.textContent);
  const state = () => page.evaluate(async () => {
    const { app, M } = await import('/js/state/store.js');
    const words = M().texts.map((x) => ({ ...x, text: x.text.replace(/\u00a0/g, ' ') }));
    return { months: JSON.stringify(app.S.months), steps: app.hist.length, words, sel: app.sel };
  });
  const open = async () => {
    await click('#side [data-a="addverse"]');
    await page.waitForSelector('#dlg.open #vq');
  };
  const closed = () => page.waitForFunction(() => !document.querySelector('#dlg').classList.contains('open'));
  const find = async (words, shows) => {
    await page.$eval('#vq', (el) => { el.value = ''; el.focus(); });
    await page.keyboard.type(words);
    await page.keyboard.press('Enter');
    await page.waitForSelector(shows);
  };
  const label = () => text('.vfoot .vref');
  const box = (id) => page.$eval(`.tbox[data-t="${id}"]`, (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await click('#strip [data-m="0"]');
  await click('[data-pv="top"]');

  await t.test('the Bible text is not downloaded until the window opens', async () => {
    assert.deepEqual(asked, []);
    await open();
    await page.waitForNetworkIdle();
    assert.equal(asked.length, 2);
  });

  await t.test('closing the window changes nothing and returns to the button', async () => {
    const before = await state();
    await find('John 3:16', '.vrow.on');
    await page.keyboard.press('Escape');
    await closed();
    await open();
    await click('#box [data-x-close]');
    await closed();
    const after = await state();
    assert.equal(after.months, before.months);
    assert.equal(after.steps, before.steps);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.a), 'addverse');
  });

  await t.test('typing where it is shows the verse, and only Add to page adds it', async () => {
    const before = await state();
    await open();
    await find('jn 3 16', '.vrow.on');
    await page.keyboard.press('Enter');
    assert.equal(await label(), 'John 3:16');
    assert.equal((await state()).words.length, before.words.length);

    await click('.vfoot [data-bv="more"]');
    assert.equal(await label(), 'John 3:16–17');
    await click('.vfoot [data-bv="add"]');
    await closed();

    const after = await state();
    const added = after.words.at(-1);
    assert.equal(after.words.length, before.words.length + 1);
    assert.equal(after.steps, before.steps + 1);
    assert.deepEqual(after.sel, { k: 'text', id: added.id });
    assert.match(added.text, /^For God so loved the world.*through Him\.\nJohn 3:16–17$/s);
    const r = await box(added.id);
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1100 && r.y + r.h <= 850, JSON.stringify(r));
    assert.ok(r.h <= 420, `leaves room for the picture: ${r.h}`);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.a), 'done');

    await click('#undo');
    assert.equal((await state()).months, before.months);
  });

  await t.test('remembered words find it, and her Bible comes back afterwards', async () => {
    await open();
    await find('still waters', '.vhit');
    assert.match(await text('.vhit'), /^Psalm 23:2.*King James$/s);
    await click('.vhit');
    assert.equal(await text('.verse .seg .on'), 'King James');
    assert.match(await text('.vrow.on'), /still waters/);
    await click('.verse [data-bv="back"]');
    assert.ok(await page.$('.vhit'));
    assert.equal(await page.evaluate(() => document.activeElement.dataset.bv), 'hit', 'back on the result she opened');
    await find('John 3:16', '.vrow.on');
    assert.equal(await text('.verse .seg .on'), 'Berean');

    await find('still waters', '.vhit');
    await click('.vhit');
    await page.$eval('#vq', (el) => { el.value = ''; el.focus(); });
    await page.keyboard.press('Enter');
    await click('.vfoot [data-bv="add"]');
    await closed();
    assert.match((await state()).words.at(-1).text, /still waters/, 'adds the Bible on screen');
    await click('#undo');
  });

  await t.test('letters stay readable on paper, on a photo, and across both', async () => {
    const looks = await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      const { verseLook } = await import('/js/render/verse-fit.js');
      const { hardToRead } = await import('/js/render/readable.js');
      const S = structuredClone(app.S);
      S.months[12].bg = 'none';
      return [[], [[100, 100, 900, 600]], [[100, 100, 130, 130]], [[100, 100, 400, 600]]].map((slots) => {
        S.months[12].slots = slots.map(([x, y, w, h]) => ({ on: 'top', img: 'x', x, y, w, h }));
        const t = { on: 'top', text: 'x', x: 200, y: 200, w: 600 };
        const look = verseLook(S, 12, t, 300);
        return [look.color, !!look.bg, hardToRead(S, 12, { ...t, ...look }, look.w || t.w, 300)];
      });
    });
    assert.deepEqual(looks, [['#333333', false, false], ['#ffffff', false, false], ['#333333', false, false], ['#333333', true, false]]);
  });

  await t.test('words on a pale page with no photo yet do not print white on white', async () => {
    const boxed = await page.evaluate(async () => {
      const { app, pal } = await import('/js/state/store.js');
      const { verseLook } = await import('/js/render/verse-fit.js');
      const S = structuredClone(app.S);
      const m = S.months[0];
      const t = { on: 'top', text: 'x', x: 200, y: 200, w: 600 };
      const look = (props) => !!verseLook({ ...S, months: [{ ...m, ...props }] }, 0, t, 200).bg;
      const white = { ...pal(m), fr: '#ffffff' };
      return [look({ top: null, tlay: null, custom: white }), look({ top: 'x', custom: white }), look({ top: null, tlay: null, frame: 'stripes' })];
    });
    assert.deepEqual(boxed, [true, false, true]);
  });

  await t.test('the keyboard goes from the chosen verse straight to the buttons', async () => {
    await open();
    await find('Psalm 119:105', '.vrow.on');
    const at = () => page.evaluate(() => `${document.activeElement.dataset.bv} ${document.activeElement.dataset.n || ''}`.trim());
    for (let i = 0; i < 9 && await at() !== 'verse 105'; i++) await page.keyboard.press('Tab');
    assert.equal(await at(), 'verse 105');
    await page.keyboard.press('ArrowDown');
    assert.equal(await at(), 'verse 106');
    await page.keyboard.press('Enter');
    assert.equal(await label(), 'Psalm 119:105–106');
    await page.keyboard.press('ArrowUp');
    for (let i = 0; i < 9 && await at() !== 'add'; i++) await page.keyboard.press('Tab');
    assert.equal(await at(), 'add');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => !!document.activeElement.closest('#box')), true);
    await click('#box [data-x-close]');
  });

  await t.test('browsing goes book, chapter, verse', async () => {
    await open();
    await click('#box [data-bv="books"]');
    await click('.vbooks [data-n="39"]');
    await page.waitForSelector('.vchapters');
    await click('.vchapters [data-n="18"]');
    assert.match(await text('.vrow.gone'), /Left out of the Berean Bible/);
    await click('.vrow[data-n="10"]');
    await click('.vfoot [data-bv="more"]');
    assert.equal(await label(), 'Matthew 18:10–12');
    await click('.vrow[data-n="13"]');
    assert.equal(await label(), 'Matthew 18:10–13');
    await click('.vrow[data-n="10"]');
    assert.equal(await label(), 'Matthew 18:12–13');
    await click('.vrow[data-n="13"]');
    await click('.vrow[data-n="12"]');
    assert.equal(await label(), 'Matthew 18:12', 'the only chosen verse stays chosen');
    await click('.vrow.gone .btn');
    assert.equal(await label(), 'Matthew 18:11');
    assert.equal(await text('.verse .seg .on'), 'King James');
    await find('Matthew 17:20-21', '.vrow.on');
    assert.equal(await label(), 'Matthew 17:20', 'a verse Berean leaves out is not named');
    await click('.verse [data-bv="tr"][data-n="kjv"]');
    assert.equal(await label(), 'Matthew 17:20–21', 'and comes back in King James');
    await click('.verse [data-bv="tr"][data-n="bsb"]');
    await click('#box [data-x-close]');
  });

  await t.test('a well-loved verse is one click away, and a short chapter can go on whole', async () => {
    await open();
    const refs = await page.$$eval('.vloved .btn', (all) => all.map((b) => b.dataset.n));
    for (const ref of refs) {
      await click(`.vloved [data-n="${ref}"]`);
      assert.equal(await label(), ref.replace('-', '–'));
      assert.equal(await page.$eval('.vfoot [data-bv="add"]', (b) => b.disabled), false);
      await click('.verse [data-bv="back"]');
    }
    await find('Psalm 23', '.verse [data-bv="whole"]');
    await click('.verse [data-bv="whole"]');
    assert.equal(await label(), 'Psalm 23');
    await click('#box [data-x-close]');
  });

  await t.test('she can keep just the part of a verse she wants', async () => {
    await open();
    await click('.vloved [data-n="Psalm 118:24"]');
    await click('.verse [data-bv="tr"][data-n="kjv"]');
    await click('.vfoot [data-bv="part"]');
    const canAdd = () => page.$eval('.vfoot [data-bv="add"]', (b) => !b.disabled);
    assert.equal(await canAdd(), false);
    await click('.vword[data-n="0"]');
    await click('.vword[data-n="0"]');
    assert.equal((await page.$$('.vword.on')).length, 1);
    assert.equal(await canAdd(), false);
    assert.match(await text('.vhead h4'), /last word/);
    await click('.vword[data-n="7"]');
    await click('.vword[data-n="9"]');
    await click('.vword[data-n="9"]');
    assert.equal(await canAdd(), true);
    assert.equal(await page.$$eval('.vword.on', (all) => all.map((w) => w.textContent).join(' ')), 'This is the day which the LORD hath made;');
    await click('.vfoot [data-bv="add"]');
    await closed();
    const words = (await state()).words;
    assert.equal(words.at(-1).text, 'This is the day which the LORD hath made\nPsalm 118:24');
    await click('#undo');
    await open();
    await find('Psalm 118:24', '.vrow.on');
    await click('.verse [data-bv="tr"][data-n="bsb"]');

    await find('Psalm 23:1-4', '.vrow.on');
    await click('.vfoot [data-bv="part"]');
    await click('.vword[data-n="9"]');
    await click('.vword[data-n="16"]');
    assert.equal(await label(), 'Psalm 23:2');
    await click('.vword[data-n="12"]');
    assert.equal((await page.$$('.vword.on')).length, 8, 'a stray click inside changes nothing');
    await click('.vfoot [data-bv="add"]');
    await closed();
    assert.equal((await state()).words.at(-1).text, 'He makes me lie down in green pastures\nPsalm 23:2');
    await click('#undo');
  });

  await t.test('zoomed far in, the verses and the buttons can both be reached', async () => {
    for (const [width, height] of [[911, 433], [683, 325], [546, 260], [390, 500], [620, 448]]) {
      await page.setViewport({ width, height });
      await open();
      await find('Psalm 119:60-160', '.vrow.on');
      const seen = await page.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect();
        const row = r('.vrow.on'), add = r('.vfoot .main');
        const spot = document.elementFromPoint(row.x + 30, row.y + 20);
        return { row: !!spot?.closest('.vrow.on'), add: add.bottom <= innerHeight && add.top >= 0 };
      });
      assert.deepEqual(seen, { row: true, add: true }, `${width}x${height}`);
      await click('#box [data-x-close]');
    }
    await page.setViewport({ width: 1366, height: 650 });
  });

  await t.test('a passage too long for a page cannot be added', async () => {
    await open();
    await find('Psalm 119', '.vrow');
    assert.equal(await page.$('.verse [data-bv="whole"]'), null);
    await find('Psalm 119:1-60', '.vrow.on');
    assert.match(await text('.vfoot'), /Too long for one page/);
    assert.equal(await page.$eval('.vfoot [data-bv="add"]', (b) => b.disabled), true);
    await click('#box [data-x-close]');
  });

  await t.test('on the calendar page the verse lands in the picture column', async () => {
    await click('[data-pv="bot"]');
    await open();
    await find('Philippians 4:13', '.vrow.on');
    await click('.vfoot [data-bv="add"]');
    await closed();
    const added = (await state()).words.at(-1);
    assert.equal(added.on, 'bot');
    const r = await box(added.id);
    const column = await page.evaluate(async () => (await import('/js/state/store.js')).CW());
    assert.ok(r.x >= 34 && r.x + r.w <= 34 + column && r.y >= 34 && r.y + r.h <= 816, JSON.stringify(r));
  });

  await t.test('one Bible failing still leaves the other', async () => {
    const half = await browser.newPage();
    half.on('pageerror', (e) => errors.push(e.message));
    await half.setRequestInterception(true);
    half.on('request', (r) => (r.url().endsWith('kjv.json') ? r.abort() : r.continue()));
    await half.goto(srv.url, { waitUntil: 'networkidle0' });
    const press = async (s) => {
      await half.waitForSelector(s);
      await half.$eval(s, (b) => b.click());
    };
    await press('#home [data-open]:not([data-open^="ex:"])');
    await press('#side [data-a="addverse"]');
    await press('.vloved [data-n="John 3:16"]');
    await press('[data-bv="tr"][data-n="kjv"]');
    await press('[data-bv="instead"]');
    await half.waitForSelector('.vrow.on');
    assert.match(await half.$eval('.vrow.on', (el) => el.textContent), /His one and only Son/);
    assert.notEqual(await half.evaluate(() => localStorage.getItem('calmaker-bible')), 'kjv');
  });

  await t.test('a stalled download does not hold up a word search', async () => {
    const slow = await browser.newPage();
    slow.on('pageerror', (e) => errors.push(e.message));
    await slow.setRequestInterception(true);
    let held;
    slow.on('request', (r) => { if (r.url().endsWith('kjv.json')) held = r; else r.continue(); });
    await slow.goto(srv.url, { waitUntil: 'networkidle0' });
    await slow.waitForSelector('#home [data-open]');
    await slow.$eval('#home [data-open]:not([data-open^="ex:"])', (b) => b.click());
    await slow.waitForSelector('#side [data-a="addverse"]');
    await slow.$eval('#side [data-a="addverse"]', (b) => b.click());
    await slow.type('#vq', 'Jesus wept');
    await slow.keyboard.press('Enter');
    await slow.waitForSelector('.vhit', { timeout: 10000 });
    assert.match(await slow.$eval('.vpane', (el) => el.textContent), /still loading/);
    await held.abort();
    await slow.close();
  });

  await t.test('a failed download says so and can be tried again', async () => {
    const offline = await browser.newPage();
    await offline.setViewport({ width: 1366, height: 650 });
    offline.on('pageerror', (e) => errors.push(e.message));
    await offline.setRequestInterception(true);
    let down = true;
    offline.on('request', (r) => (down && r.url().includes('/bible/') ? r.abort() : r.continue()));
    await offline.goto(srv.url, { waitUntil: 'networkidle0' });
    await offline.waitForSelector('#home [data-open]');
    await offline.$eval('#home [data-open]:not([data-open^="ex:"])', (b) => b.click());
    await offline.waitForSelector('#side [data-a="addverse"]');
    await offline.$eval('#side [data-a="addverse"]', (b) => b.click());
    await offline.type('#vq', 'John 3:16');
    await offline.keyboard.press('Enter');
    await offline.waitForSelector('[data-bv="retry"]');
    down = false;
    await offline.$eval('[data-bv="retry"]', (b) => b.click());
    await offline.waitForSelector('.vrow.on');
  });

  assert.deepEqual(errors, []);
});
