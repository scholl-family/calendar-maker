import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchBrowser, openExampleFromHome, startFirst, startTestServer, writeSyntheticPng } from '../helpers.js';

test('one clear way to do each thing, and nothing unfinished slips onto paper', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'calmaker-clutter-'));
  t.after(async () => {
    await cleanup();
    await srv.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 660 });
  page.on('pageerror', (e) => errors.push(e.message));
  const click = (s) => page.$eval(s, (el) => el.click());
  const text = (s) => page.$eval(s, (el) => el.textContent);
  const month = () => page.evaluate(async () => (await import('/js/state/store.js')).M());
  const edit = (fn) => page.evaluate(`(async () => { const { app, M } = await import('/js/state/store.js'); (${fn})(app, M()); app.hooks.render(); })()`);

  await page.goto(srv.url, { waitUntil: 'networkidle0' });

  await t.test('the first-calendar card starts the calendar, whatever the panel shows', async () => {
    await click('#home [data-pick^="ex:"]');
    assert.equal(await page.$('#home #hyear'), null);
    await click('#home .ccard.new');
    await page.waitForFunction(() => !document.body.classList.contains('homeview'));
    assert.match(await text('#calbtn'), /2027 calendar/);
  });

  await t.test('words left blank go away, and leave no empty Undo step', async () => {
    await click('#strip [data-m="0"]');
    await click('[data-pv="bot"]');
    const steps = () => page.evaluate(async () => (await import('/js/state/store.js')).app.hist.length);
    const before = [(await month()).texts.length, await steps()];
    await click('#side [data-a="addwords"]');
    await page.waitForFunction(() => document.activeElement?.matches('.tbox.sel'));
    assert.equal(await text('.tbox.sel'), '');
    assert.equal(await page.$eval('.tbox.sel', (el) => getComputedStyle(el, '::before').content), '"Type here"');
    await click('#side [data-a="done"]');
    assert.deepEqual([(await month()).texts.length, await steps()], before);

    await click('#side [data-a="addwords"]');
    await page.waitForFunction(() => document.activeElement?.matches('.tbox.sel'));
    await page.keyboard.type('Happy new year');
    await click('#side [data-a="done"]');
    assert.equal((await month()).texts.at(-1).text, 'Happy new year');
    await click('#undo');
    await click('#undo');
    assert.equal((await month()).texts.length, before[0]);
  });

  await t.test('a day offers Every year only for a note, and repeats the note it sits under', async () => {
    assert.match(await text('#side .hint'), /^Click a day to write on it\.$/);
    await click('#bot .day[data-d="9"]');
    await page.waitForFunction(() => document.activeElement?.classList.contains('dnote'));
    assert.equal(await page.$eval('.day-note-acts', (el) => el.offsetHeight), 0);
    await page.keyboard.type('Dentist');
    assert.ok(await page.$eval('.day-note-acts', (el) => el.offsetHeight) > 0);
    await click('#side [data-a="dayaddnote"]');
    await page.waitForFunction(() => document.activeElement?.id === 'dn1');
    await page.keyboard.type("Ann's birthday");
    await click('#side .dnrow:nth-of-type(3) [data-a="dayrepeat"]');
    const r = await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      return [app.S.family.map((f) => [f.name, f.kind]), app.S.months[0].days[9].map((x) => x.v)];
    });
    assert.deepEqual(r, [[['Ann', 'b']], ['Dentist']]);
    await click('#side [data-a="done"]');
    assert.equal(await page.$('#side .hint'), null, 'the tip goes once she has written on a day');
  });

  await t.test('pictures she just added are picked for her', async () => {
    const pics = [1, 2].map((n) => writeSyntheticPng(path.join(tmp, `p${n}.png`), 3300, 2550, [n * 80, 90, 120]));
    await click('#side [data-a="fill"]');
    await page.waitForSelector('#dlg.open [data-x="addnew"]');
    assert.match(await text('#box'), /You haven't added any pictures yet\./);
    const [fc] = await Promise.all([page.waitForFileChooser(), page.click('[data-x="addnew"]')]);
    await fc.accept(pics);
    await page.waitForFunction(() => document.querySelectorAll('.lp.on').length === 2);
    assert.equal(await text('[data-x="usemany"]'), 'Use these 2 pictures');
    await click('[data-x="usemany"]');
    assert.equal((await month()).slots.filter((s) => s.img).length, 2);
  });

  await t.test('one finished button at the end of the panel says what is still empty', async () => {
    assert.equal(await page.$('#side .sfoot'), null);
    assert.equal(await page.$eval('#side', (s) => s.lastElementChild.dataset.a), 'fin');
    await click('#side > [data-a="fin"]');
    assert.match(await text('#toast'), /^January is marked finished, with no big picture and \d+ empty photo spots\.$/);
    assert.equal(await page.$eval('#side > [data-a="fin"]', (b) => b.textContent + b.getAttribute('aria-pressed')), 'January finishedtrue');
    await page.click('#toast');
    assert.equal(await page.$('#toast.on'), null, 'a click puts the message away');
    await click('#side > [data-a="fin"]');
    assert.equal((await month()).fin, undefined);
  });

  await t.test('the Next card appears only once this side is filled in', async () => {
    assert.equal(await page.$('#side .nextcard'), null);
    assert.ok(await page.$('#side [data-a="fill"]'));
    await edit((app, m) => { m.slots = m.slots.filter((s) => s.img); });
    assert.match(await text('#side .nextcard'), /Next: the picture page/);
  });

  await t.test('the print review says what is missing and is green only when nothing is', async () => {
    await click('#pdf');
    await page.waitForSelector('#dlg.open .verdict');
    assert.ok(await page.$('.verdict.v-look'));
    assert.match(await text('.verdict'), /12 big pictures and \d+ photo spots are empty\. You can still print\./);
    assert.equal(await page.$$eval('#box > .plist > .prow', (r) => r.length), 3);
    assert.match(await text('.plook summary'), /Show \d+ more pages/);
    assert.equal(await text('[data-x="scope"]'), 'Just January (2 pages)');
    await click('#box [data-x-close]');

    await edit((app, m) => {
      m.top = m.slots[0].img;
      m.texts.push({ id: 'old', on: 'bot', text: 'Type here', x: 700, y: 500, size: 30, font: 'sans', color: '#222222', bg: '#ffffff' });
    });
    const verdict = async () => {
      await click('#pdf');
      await page.waitForSelector('#dlg.open [data-x="scope"]');
      await click('#box [data-x="scope"]');
      return page.$eval('#box .verdict', (v) => v.className);
    };
    assert.match(await verdict(), /v-fix/, 'starter words from before are caught');
    await click('#box .prow [data-x="goto"]');
    assert.equal(await page.$eval('#twords', (x) => x.value), 'Type here');
    await click('#side [data-a="tdel"]');
    assert.match(await verdict(), /v-ok/);
    await click('#box [data-x-close]');
  });

  await t.test('an example has no second way to start a calendar, and My calendars opens at its top', async () => {
    await openExampleFromHome(page, 'bennett-2027-v3');
    await page.waitForFunction(() => !document.querySelector('#busy.open') && document.querySelector('#calbtn .ex'), { timeout: 60000 });
    assert.doesNotMatch(await text('#side'), /Start my own calendar|This is an example/);
    await page.$eval('.shelf', (s) => { s.scrollTop = 500; });
    await click('#calbtn');
    await page.waitForFunction(() => document.body.classList.contains('homeview'));
    assert.equal(await page.$eval('.shelf', (s) => s.scrollTop), 0);
  });

  await t.test('a touch screen reads Tap', async () => {
    const ipad = await browser.newPage();
    await ipad.setViewport({ width: 1180, height: 820, hasTouch: true, isMobile: true });
    ipad.on('pageerror', (e) => errors.push(e.message));
    await ipad.goto(srv.url, { waitUntil: 'networkidle0' });
    await ipad.$eval('#home [data-pick=new]', (b) => b.click());
    await ipad.$eval('#home .ccard:not(.new) [data-open]', (b) => b.click());
    await ipad.waitForFunction(() => !document.body.classList.contains('homeview') && !document.querySelector('#calbtn .ex'));
    // Found and clicked in one go: the month list is redrawn as a calendar opens.
    await ipad.evaluate(() => {
      document.querySelector('#strip [data-m="1"]').click();
      document.querySelector('#pview [data-pv="top"]').click();
    });
    assert.match(await ipad.$eval('#tp', (e) => e.textContent), /^Tap here to add the big picture$/);
    await ipad.$eval('#libbtn', (b) => b.click());
    assert.match(await ipad.$eval('#box [data-x=addnew]', (e) => e.textContent), /from my iPad$/);
    await ipad.close();
  });

  assert.deepEqual(errors, []);
});
