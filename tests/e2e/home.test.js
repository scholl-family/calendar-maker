import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('My calendars is home: start, leave, save, bring back, rename, remove and hide lessons and examples', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calmaker-home-'));
  t.after(async () => { await cleanup(); await srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 680 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const click = s => page.$eval(s, el => el.click());
  const atHome = () => page.evaluate(() => document.body.classList.contains('homeview'));
  const cards = () => page.evaluate(() => [...document.querySelector('#home .cards').querySelectorAll('.ccard[data-card]')].map(e => e.dataset.card));
  const keys = () => page.evaluate(async () => (await (await import('/js/state/idb.js')).idbAllKeys()).filter(k => k.startsWith('cal:')).length);
  const saveFile = async () => {
    await page.waitForSelector('#box a[download]');
    const text = await page.$eval('#box a[download]', async a => (await fetch(a.href)).text());
    await click('#box [data-x=dl]');
    await page.waitForFunction(() => /Backup copy saved/.test(document.querySelector('#box h3')?.textContent || ''));
    await click('#box [data-x=close]');
    return text;
  };

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#home .hside h2');
  assert.ok(await atHome(), 'the app opens on My calendars');
  assert.equal(await page.$eval('#home .hside h2', h => h.textContent), 'Welcome');
  assert.ok(await page.$('#home .lband .ltile'), 'the lessons band shows on a first visit');
  assert.ok(await page.$eval('#home .lb-intro', e => e.getBoundingClientRect().width) > 250, 'the lessons intro keeps room to read on an iPad-wide screen');
  assert.equal(await keys(), 0, 'nothing is kept until she starts a calendar');
  assert.equal(await page.$eval('#calbtn', b => getComputedStyle(b).display), 'none');

  await startFirst(page);
  const id = await page.evaluate(() => localStorage.getItem('calmaker-cur'));
  assert.match(await page.$eval('#calbtn', b => b.textContent), /My calendars.*2027 calendar/);
  assert.equal(await page.$eval('#savebtn', b => b.hidden), false);
  assert.match(await page.$eval('#saved', s => s.textContent), /Changes kept/);

  // The button and the browser's Back both lead home; Forward goes back in.
  await click('#calbtn');
  await page.waitForFunction(() => document.body.classList.contains('homeview'));
  assert.deepEqual(await cards(), [id]);
  assert.match(await page.$eval(`#home [data-card="${id}"]`, c => c.textContent), /no backup copy yet/);
  await click(`#home [data-open="${id}"]`);
  await page.waitForFunction(() => !document.body.classList.contains('homeview'));
  await page.goBack();
  await page.waitForFunction(() => document.body.classList.contains('homeview'));
  await page.goForward();
  await page.waitForFunction(() => !document.body.classList.contains('homeview'));

  // A reload in the editor comes back to the same calendar.
  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal(await atHome(), false);
  await click('#calbtn');
  await page.waitForFunction(() => document.body.classList.contains('homeview'));

  // Saving marks the card; the file holds the calendar and its pictures.
  await click('#home [data-h=save]');
  const text = await saveFile();
  const file = JSON.parse(text);
  assert.equal(file.v, 3);
  assert.equal(file.complete, true);
  assert.deepEqual(file.calendars.map(c => c.id), [id]);
  assert.match(await page.$eval(`#home [data-card="${id}"]`, c => c.textContent), /✓ Backup copy made/);
  const saved = path.join(dir, 'mine.json');
  fs.writeFileSync(saved, text);

  // Opening the same file again finds nothing new.
  const input = await page.$('#bfile');
  await input.uploadFile(saved);
  await page.waitForFunction(() => /already here/.test(document.querySelector('#box h3')?.textContent || ''));
  await click('#box [data-x=close]');

  // After a change here, the older copy in the file is offered beside it, never over it.
  await page.evaluate(async () => {
    const { app } = await import('/js/state/store.js');
    const { save, saveNow } = await import('/js/state/persistence.js');
    app.S.months[0].cap = 'Changed after saving';
    save();
    await saveNow();
  });
  await page.$eval('#bfile', i => { i.value = ''; });
  await input.uploadFile(saved);
  await page.waitForSelector('#home .rrow input[data-row]');
  assert.equal(await page.$eval('#home .rrow input[data-row]', i => i.checked), false, 'an older copy waits to be ticked');
  assert.ok(await page.$('#home [data-h=bring][disabled]'));
  await click('#home .rrow input[data-row]');
  await page.waitForSelector('#home [data-h=bring]:not([disabled])');
  await click('#home [data-h=bring]');
  await page.waitForFunction(() => document.querySelector('#home .cards').querySelectorAll('.ccard[data-card]').length === 2);
  const both = await cards();
  const copy = both.find(c => c !== id);
  assert.match(await page.$eval(`#home [data-card="${copy}"]`, c => c.textContent), /brought back from the file/);
  assert.equal(await keys(), 2);

  // Rename with Undo.
  await click(`#home [data-pick="${copy}"]`);
  await click('#home [data-h=rename]');
  await page.waitForSelector('#hname');
  await page.$eval('#hname', i => { i.value = 'Spare copy'; });
  await click('#home [data-h=renameok]');
  await page.waitForFunction(c => /Spare copy/.test(document.querySelector(`#home [data-card="${c}"]`).textContent), {}, copy);
  await click('#home [data-h=undo]');
  await page.waitForFunction(c => !/Spare copy/.test(document.querySelector(`#home [data-card="${c}"]`).textContent), {}, copy);

  // Remove asks first, then takes it off this computer.
  await click('#home [data-h=remove]');
  await page.waitForSelector('#home .warn');
  assert.match(await page.$eval('#home .warn', w => w.textContent), /Remove the 2027 calendar\?/);
  await click('#home [data-h=rmyes]');
  await page.waitForFunction(() => document.querySelector('#home .cards').querySelectorAll('.ccard[data-card]').length === 1);
  assert.deepEqual(await cards(), [id]);
  assert.equal(await keys(), 1);

  // Help's switches take lessons and examples off My calendars; the lessons stay in Help.
  const sw = async (k) => {
    await click('#help');
    await page.waitForSelector(`#box .hb-sw[data-show=${k}]`);
    await click(`#box .hb-sw[data-show=${k}]`);
    const on = await page.$eval(`#box .hb-sw[data-show=${k}]`, b => b.getAttribute('aria-checked'));
    await click('#box [data-x-close]');
    return on;
  };
  assert.equal(await sw('lessons'), 'false');
  assert.equal(await page.$('#home .lband'), null);
  await click('#help');
  await page.waitForSelector('#box .hb-sw');
  assert.ok(await page.$('#box [data-tab=lessons]'), 'Help keeps the lessons');
  assert.ok(await page.$('#box .hb-watch'));
  await click('#box [data-x-close]');
  assert.equal(await sw('examples'), 'false');
  assert.equal(await page.$('#home [data-pick^="ex:"]'), null);
  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal(await page.$('#home .lband'), null, 'hidden lessons stay hidden');
  assert.equal(await page.$('#home [data-pick^="ex:"]'), null, 'hidden examples stay hidden');
  assert.equal(await sw('lessons'), 'true');
  assert.equal(await sw('examples'), 'true');
  assert.ok(await page.$('#home .lband'));
  assert.ok(await page.$('#home [data-pick^="ex:"]'));

  // Start a new calendar from this one.
  await click('#home [data-pick=new]');
  await page.select('#hyear', '2028');
  await click('#home [data-h=copy]');
  await page.waitForFunction(() => !document.body.classList.contains('homeview') && /2028 calendar/.test(document.querySelector('#calbtn').textContent));
  await click('#calbtn');
  await page.waitForFunction(() => document.body.classList.contains('homeview'));
  assert.equal((await cards()).length, 2);
  assert.deepEqual(errors, []);
});

test('removing the only calendar keeps it gone after a refresh', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => { await cleanup(); await srv.close(); });
  const page = await browser.newPage();
  const click = s => page.$eval(s, el => el.click());
  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.waitForFunction(() => localStorage.getItem('calmaker-cur'));
  // A calendar from the first version of the app also leaves its old copy behind.
  await page.evaluate(async () => (await import('/js/state/idb.js')).idbPut('state', localStorage.getItem('calmaker-state')));
  await click('#calbtn');
  await page.waitForSelector('#home [data-h=remove]');
  await click('#home [data-h=remove]');
  await page.waitForSelector('#home [data-h=rmyes]');
  await click('#home [data-h=rmyes]');
  await page.waitForSelector('#home [data-h=first]');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('#home .hside h2');
  assert.equal(await page.$eval('#home .hside h2', h => h.textContent), 'Welcome');
  assert.equal(await page.$('#home [data-h=remove]'), null);
});
