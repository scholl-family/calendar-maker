import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('Help opens on Ben\'s tips, plays a lesson beside June\'s notes and opens its page to try', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => { await cleanup(); await srv.close(); });
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  const click = s => page.$eval(s, el => el.click());

  await click('#help');
  await page.waitForSelector('#box.helpbox .hb-tp');
  assert.equal(await page.$eval('#box .hb-hd h3', h => h.textContent), "Ben's tips");
  assert.ok(await page.$('#box .hb-ft [data-tab=lessons]'), 'Video lessons sit one click away in the footer');
  assert.equal((await page.$$('#box .hb-tp')).length, 8);
  await click('#box .hb-qs summary');
  await page.waitForSelector('#box details[open] [data-lesson]');
  const id = await page.$eval('#box details[open] [data-lesson]', b => b.dataset.lesson);

  await click('#box details[open] [data-lesson]');
  await page.waitForSelector('#lpv');
  const player = await page.evaluate(() => ({
    src: document.querySelector('#lpv').getAttribute('src'),
    track: document.querySelector('#lpv track')?.getAttribute('src'),
    notes: document.querySelectorAll('#box .recipe li').length,
    turn: document.querySelector('#box .hb-turn')?.textContent,
    clutter: document.querySelectorAll('#box .lp-ch, #box .lp-tools, #box .lp-read').length
  }));
  assert.match(player.src, new RegExp(`lessons/${id}/lesson\\.mp4$`));
  assert.match(player.track, /captions\.vtt$/);
  assert.ok(player.notes >= 3, 'June\'s notes sit beside the video');
  assert.match(player.turn, /^Your turn/);
  assert.equal(player.clutter, 0, 'no speed, chapter or read-along controls');

  await page.keyboard.press('Escape');
  await page.waitForSelector('#box details[open] [data-lesson]');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.lesson), id, 'Escape goes back to the same tip');

  await click('#box [data-tab=lessons]');
  await page.waitForSelector('#box .hb-start');
  const { LESSONS } = await import('../../js/core/lessons.js');
  assert.equal((await page.$$('#box .hb-start')).length, LESSONS.filter(l => l.ready).length);
  assert.equal((await page.$$('#box .hb-sc')).length, LESSONS.filter(l => !l.ready).length);

  await click(`#box .hb-start[data-lesson="${id}"]`);
  await page.waitForSelector('#lpv');
  await click('#box [data-x=try]');
  await page.waitForFunction(() => !document.querySelector('#busy.open') && document.querySelector('#side .demo'), { timeout: 60000 });
  await page.waitForSelector('.turnnote');
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('calmaker-state')));
  assert.equal(state.cur, LESSONS.find(l => l.id === id).page);

  await click('#help');
  await page.waitForSelector('#box.helpbox');
  assert.equal(await page.$('.turnnote'), null, 'opening Help again tidies the note away');
  assert.equal(await page.$eval('#box .hb-hd h3', h => h.textContent), "Ben's tips", 'Help always reopens on Ben\'s tips');
  await page.mouse.click(6, 6);
  assert.equal(await page.$('#dlg.open'), null, 'clicking outside closes Help');

  // From My calendars, a lesson opens over the shelf and Back returns to it.
  await click('#calbtn');
  await page.waitForSelector(`#home [data-play="${id}"]`);
  await click(`#home [data-play="${id}"]`);
  await page.waitForSelector('#lpv');
  assert.equal(await page.$eval('#box [data-x=back]', b => b.textContent), '← Back to My calendars');
  await click('#box [data-x=back]');
  assert.equal(await page.$('#dlg.open'), null);
  assert.ok(await page.evaluate(() => document.body.classList.contains('homeview')));
  assert.deepEqual(errors, []);
});
