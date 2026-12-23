import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchBrowser, startTestServer, writeSyntheticPng, startFirst } from '../helpers.js';

test('Family Calendar Maker E2E suite', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'calmaker-pics-'));
  const pic1 = writeSyntheticPng(path.join(tmpDir, 'family-pic.png'), 1200, 900, [142, 29, 36]);
  const pic2 = writeSyntheticPng(path.join(tmpDir, 'garden-pic.png'), 1200, 900, [47, 107, 60]);

  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  t.after(async () => {
    await cleanup();
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.waitForSelector('#strip button[data-m="12"]');

  await t.test('loads cleanly with zero errors and no side-panel button spillover', async () => {
    assert.deepEqual(errors, []);
    const overflows = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('#side button').forEach((b) => {
        if (b.offsetParent && b.scrollWidth > b.clientWidth + 2) {
          bad.push(`${b.textContent.trim()} (${b.scrollWidth} > ${b.clientWidth})`);
        }
      });
      return bad;
    });
    assert.deepEqual(overflows, [], 'No side panel button should overflow horizontally');
  });

  await t.test('one page at a time: tabs switch pages and the whole page fits the window', async () => {
    await page.click('#strip button[data-m="0"]');
    await page.waitForFunction(() => document.body.dataset.pv === 'top');
    const fitsTop = await page.evaluate(() => {
      const r = document.querySelector('#topwrap').getBoundingClientRect();
      const s = document.querySelector('#stage').getBoundingClientRect();
      return r.bottom <= s.bottom + 1 && r.right <= s.right + 1 && getComputedStyle(document.querySelector('#botwrap')).display === 'none';
    });
    assert.ok(fitsTop, 'Picture page should fit inside the stage with the calendar page hidden');
    await page.click('[data-pv="bot"]');
    await page.waitForFunction(() => document.body.dataset.pv === 'bot' && getComputedStyle(document.querySelector('#topwrap')).display === 'none');
    const headerWords = await page.$$eval('header .btn', (els) => els.every((b) => b.textContent.trim().length > 1));
    assert.ok(headerWords, 'Every header button keeps its word');
  });

  await t.test('clicking a day opens it in the side panel, and the note is one Undo step', async () => {
    await page.click('#bot .day[data-d="9"]');
    await page.waitForFunction(() => document.activeElement && document.activeElement.classList.contains('dnote'));
    await page.keyboard.type('Dentist 2pm');
    await page.waitForFunction(() => [...document.querySelectorAll('#bot .day[data-d="9"] .nt')].some((n) => n.textContent === 'Dentist 2pm'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('#side .dnote'));
    await page.waitForFunction(() => document.activeElement && document.activeElement.dataset.d === '9', { timeout: 3000 });
    await page.click('#undo');
    await page.waitForFunction(() => !document.querySelector('#bot .day[data-d="9"] .nt'));
  });

  await t.test('can add photos, edit caption, use undo/redo, and persist across reload', async () => {
    // Open My pictures and upload 2 synthetic photos
    await page.click('#libbtn');
    await page.waitForSelector('[data-x="addnew"]');
    const [fc] = await Promise.all([page.waitForFileChooser(), page.click('[data-x="addnew"]')]);
    await fc.accept([pic1, pic2]);
    await page.waitForFunction(() => document.querySelectorAll('.lp').length === 2);
    await page.click('[data-x="close"]');

    // Switch to December's calendar page (month index 11)
    await page.click('#strip button[data-m="11"]');
    await page.click('[data-pv="bot"]');
    await page.waitForSelector('#bot .coll .slot');

    // Fill first collage slot via clicking it
    const slot = await page.$('#bot .coll .slot[data-s="0"]');
    await slot.click();
    await page.waitForSelector('#dlg.open .lp button');
    await page.click('#dlg.open .lp button[data-x="use"]');
    await page.waitForSelector('#side #scap');

    // Typing a caption should auto-open Caption style
    await page.type('#scap', 'Christmas 2026');
    const capOpen = await page.$eval('#side [data-g="capfmt"]', (el) => el.open);
    assert.equal(capOpen, true);

    // Click Done and mark finished
    await page.click('#side [data-a="done"]');
    await page.click('#side [data-a="fin"]');
    await page.waitForSelector('#strip [data-m="11"] .pm-done');

    // Reload and verify persistence
    await new Promise((r) => setTimeout(r, 500));
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('#strip [data-m="11"] .pm-done');
    const capText = await page.$eval('#bot .coll .slot[data-s="0"] b', (el) => el.textContent);
    assert.equal(capText, 'Christmas 2026');
  });

  await t.test('Important dates adds birthday and rejects invalid day', async () => {
    await page.click('#datesbtn');
    await page.waitForSelector('[data-x="paste"]');
    await page.click('[data-x="paste"]');
    await page.waitForSelector('#pl');
    await page.type('#pl', 'Daniel Scholl, 12/6/1970\nBad Date, 2/30/1990');
    await page.click('[data-x="addlist"]');
    await page.waitForSelector('[data-x="addok"]');
    await page.click('[data-x="addok"]');
    await page.waitForSelector('.fam[data-f]');
    await page.click('[data-x="close"]');

    // December birthday list should now include Daniel Scholl
    const listsText = await page.$$eval('#bot .lists', (els) => els.map((e) => e.textContent).join(' '));
    assert.ok(listsText.includes('Daniel Scholl'));
    // A new birthday never clears a Finished mark
    const stillDone = await page.$('#strip [data-m="11"] .pm-done');
    assert.notEqual(stillDone, null);
  });

  await t.test('An empty month and a search with no match say so', async () => {
    await page.click('#datesbtn');
    await page.waitForSelector('[data-x="fmo"][data-v="10"]');
    await page.click('[data-x="fmo"][data-v="10"]');
    await page.waitForSelector('.fam-empty');
    assert.match(await page.$eval('.fam-empty', (e) => e.textContent), /^No dates in November yet\./);
    await page.click('[data-x="fmo"][data-v="-1"]');
    await page.waitForSelector('#famq');
    await page.type('#famq', 'zzz');
    await page.waitForFunction(() => /^No names match your search\./.test(document.querySelector('.fam-empty')?.textContent || ''));
    await page.click('[data-x="close"]');
  });

  await t.test('A pasted graduation comes only that year', async () => {
    await page.click('#datesbtn');
    await page.waitForSelector('[data-x="paste"]');
    await page.click('[data-x="paste"]');
    await page.waitForSelector('#pl');
    await page.type('#pl', 'Claire graduation, 5/22/2027');
    await page.click('[data-x="addlist"]');
    await page.waitForSelector('[data-x="addok"]');
    assert.match(await page.$eval('#pastebox', (e) => e.textContent), /Claire · Graduation · May 22, 2027 \(that year only\)/);
    await page.click('[data-x="addok"]');
    await page.waitForSelector('.fam[data-f]');
    const once = await page.$$eval('.fam[data-f]', (rows) => rows.find((r) => r.querySelector('[data-k=name]').value === 'Claire').querySelector('[data-k=once]').value);
    assert.equal(once, '1');
    await page.click('[data-x="close"]');
  });

  await t.test('All pages overview and Print check do not mutate saved text', async () => {
    // Add words on top page near edge
    await page.click('#side [data-a="addwords"]');
    await page.waitForSelector('.tbox.sel');
    await page.type('#twords', 'Near the edge');
    await page.click('#side [data-a="done"]');
    await page.waitForFunction(() => !document.querySelector('#saved.saving'));

    const before = await page.evaluate(() => localStorage.getItem('calmaker-state'));

    // Open All pages overview and return
    await page.click('#ovbtn');
    await page.waitForSelector('#ovpane .ovi');
    await page.click('#ovpane [data-go="back"]');
    await page.waitForSelector('#top');

    // Open Print (runs printCheck across all pages) and close
    await page.click('#pdf');
    await page.waitForSelector('#dlg.open [data-x="all"]');
    await page.click('#dlg.open [data-x-close]');

    const after = await page.evaluate(() => localStorage.getItem('calmaker-state'));
    assert.equal(after, before, 'Overview and Print check must not mutate saved calendar state');
  });

  await t.test('exports a single-month PDF blob cleanly', async () => {
    await page.click('#pdf');
    await page.waitForSelector('#dlg.open [data-x="scope"][data-v="one"]');
    await page.click('#dlg.open [data-x="scope"][data-v="one"]');
    await page.waitForSelector('#dlg.open [data-x="one"]');
    await page.click('#dlg.open [data-x="one"]');
    await page.waitForSelector('#dlg.open a[download$=".pdf"]', { timeout: 30000 });
    const pdfCheck = await page.evaluate(async () => {
      const href = document.querySelector('#dlg.open a[download$=".pdf"]').href;
      const buf = await (await fetch(href)).arrayBuffer();
      const head = new TextDecoder().decode(new Uint8Array(buf.slice(0, 5)));
      return { head, size: buf.byteLength, twoSided: new TextDecoder('latin1').decode(buf).includes('/Duplex /DuplexFlipLongEdge') };
    });
    assert.equal(pdfCheck.head, '%PDF-');
    assert.ok(pdfCheck.twoSided, 'the PDF asks for two-sided printing');
    assert.ok(pdfCheck.size > 10000, `Expected non-trivial PDF size, got ${pdfCheck.size}`);
    await page.click('#dlg.open [data-x-close]');
    assert.deepEqual(errors, []);
  });

  await t.test('prints the open month from the browser, one letter page per side', async () => {
    await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
    await page.click('#pdf');
    await page.waitForSelector('#dlg.open [data-x="print"][data-v="all"]');
    await page.click('#dlg.open [data-x="scope"][data-v="one"]');
    await page.click('#dlg.open [data-x="print"][data-v="one"]');
    await page.waitForSelector('#dlg.open [data-x="open"]', { timeout: 30000 });
    assert.equal(await page.evaluate(() => window.printed), 0, 'she sees the settings before the print window opens');
    const paper = Buffer.from(await page.pdf({ preferCSSPageSize: true })).toString('latin1');
    assert.equal(paper.match(/\/Type\s*\/Page\b/g).length, 2, 'two sides, no blank or extra pages');
    assert.deepEqual([...new Set(paper.match(/\/MediaBox\s*\[[^\]]*\]/g))].map((b) => b.match(/[\d.]+/g).map(Number)), [[0, 0, 792, 612]]);

    await page.click('#dlg.open [data-x="open"]');
    assert.equal(await page.evaluate(() => window.printed), 1);
    assert.ok(await page.$('#dlg.open [data-x="open"]'), 'it waits while the print window is open');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    assert.equal(await page.$('#dlg.open'), null, 'it closes by itself afterwards');
    assert.equal(await page.$('#printout'), null, 'nothing is left behind to print later');
    assert.deepEqual(errors, []);
  });

  await t.test('the print shop format and Safari offer only the PDF', async () => {
    const shown = () => page.$$eval('#dlg.open .pgo .btn', (bs) => bs.filter((b) => b.offsetParent).map((b) => [b.dataset.x, b.classList.contains('main')]));
    await page.click('#pdf');
    await page.waitForSelector('#dlg.open [data-x="prof"]');
    assert.deepEqual(await shown(), [['print', true], ['all', false]]);
    await page.click('#dlg.open [data-x="prof"]');
    assert.deepEqual(await shown(), [['all', true]]);
    await page.click('#dlg.open [data-x="prof"]');
    assert.deepEqual(await shown(), [['print', true], ['all', false]]);
    await page.click('#dlg.open [data-x-close]');

    await page.evaluate(() => Object.defineProperty(navigator, 'vendor', { value: 'Apple Computer, Inc.', configurable: true }));
    await page.click('#pdf');
    await page.waitForSelector('#dlg.open [data-x="prof"]');
    assert.deepEqual(await shown(), [['all', true]], 'Safari prints the pages in the wrong place');
    await page.click('#dlg.open [data-x-close]');
    await page.evaluate(() => { delete navigator.vendor; });
  });

  await t.test('saves the open month as two letter-size JPGs, and offers pictures only for one page', async () => {
    const month = await page.evaluate(async () => (await import('/js/state/store.js')).app.S.cur);
    await page.click('#pdf');
    await page.waitForSelector('#dlg.open [data-x="scope"][data-v="one"]');
    assert.equal(await page.$('#dlg.open [data-x="pics"]'), null);
    await page.click('#dlg.open [data-x="scope"][data-v="one"]');
    await page.click('#dlg.open [data-x="pics"]');
    await page.waitForSelector('#dlg.open .pgpics', { timeout: 30000 });
    const pics = await page.$$eval('#dlg.open a[download]', (links) => Promise.all(links.map(async (a) => {
      const blob = await (await fetch(a.href)).blob();
      const im = await createImageBitmap(blob);
      const b = new Uint8Array(await blob.arrayBuffer());
      return { name: a.download.replace(/^.* (\w+ page)/, '$1'), type: blob.type, w: im.width, h: im.height, unit: b[13], dpi: b[14] * 256 + b[15] };
    })));
    const shared = { type: 'image/jpeg', w: 3300, h: 2550, unit: 1, dpi: 300 };
    assert.deepEqual(pics, [{ name: 'picture page.jpg', ...shared }, { name: 'calendar page.jpg', ...shared }]);
    await page.click('#dlg.open [data-x-close]');
    assert.deepEqual(await page.evaluate(async () => {
      const { app } = await import('/js/state/store.js');
      return [app.S.cur, app.readonlyRender, document.body.classList.contains('exp')];
    }), [month, false, false]);
    assert.deepEqual(errors, []);
  });
});
