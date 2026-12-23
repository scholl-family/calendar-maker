import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
  assert.equal((await page.$$('#box .hb-tp')).length, 9);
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

test('with every lesson ready, My calendars shows four from the next one and Help lists them all', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => { await cleanup(); await srv.close(); });
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 1024 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  // Lessons without a video yet stand in with their example photo as the poster.
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const { LESSONS } = await import('../../js/core/lessons.js');
  await page.setRequestInterception(true);
  page.on('request', r => {
    const { pathname } = new URL(r.url());
    if (pathname === '/js/core/lessons.js') {
      const src = fs.readFileSync(path.join(root, 'js/core/lessons.js'), 'utf8')
        .replace('export const LESSONS = [', 'export const LESSONS = ((all) => all.map(l => ({ ...l, ready: true })))([')
        .replace(/\n\];/, '\n]);');
      return r.respond({ contentType: 'text/javascript', body: src });
    }
    const poster = pathname.match(/^\/lessons\/([^/]+)\/poster\.jpg$/);
    if (poster && !fs.existsSync(path.join(root, pathname))) {
      const l = LESSONS.find(x => x.id === poster[1]);
      return r.respond({ contentType: 'image/jpeg', body: fs.readFileSync(path.join(root, 'examples/bennett/photos', l.pic)) });
    }
    return r.continue();
  });

  const band = () => page.evaluate(() => {
    const el = document.querySelector('#home .lband');
    const tiles = [...el.querySelectorAll('.ltile')];
    return {
      ids: tiles.map(e => e.querySelector('[data-play]').dataset.play),
      introWidth: el.querySelector('.lb-intro').getBoundingClientRect().width,
      posters: tiles.every(e => e.querySelector('img').naturalWidth > 0),
      fits: el.scrollWidth <= el.clientWidth,
      upNext: el.querySelector('.up')?.closest('.ltile').querySelector('[data-play]').dataset.play,
      all: el.querySelector('.lb-see')?.textContent
    };
  });
  const watch = n => page.evaluate(ids => localStorage.setItem('calmaker-lessons-watched', JSON.stringify(ids)), LESSONS.slice(0, n).map(l => l.id));

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  let b = await band();
  assert.deepEqual(b.ids, LESSONS.slice(0, 4).map(l => l.id), 'a first visit starts at lesson 1');
  assert.equal(b.upNext, LESSONS[0].id);
  assert.ok(b.posters, 'every tile has a poster');
  assert.ok(b.fits && b.introWidth > 250, 'the band fits without squeezing the intro');
  assert.equal(b.all, `See all ${LESSONS.length} lessons`);

  await watch(5);
  await page.reload({ waitUntil: 'networkidle0' });
  b = await band();
  assert.deepEqual(b.ids, LESSONS.slice(5, 9).map(l => l.id), 'watched lessons step out of the row');
  assert.equal(b.upNext, LESSONS[5].id);
  assert.equal(await page.$eval('#home .lband .up', e => e.textContent), 'Up next');

  await watch(9);
  await page.reload({ waitUntil: 'networkidle0' });
  assert.deepEqual((await band()).ids, LESSONS.slice(-4).map(l => l.id), 'near the end the row still holds four');

  await page.$eval('#home .lb-see', e => e.click());
  await page.waitForSelector('#box .hb-start');
  assert.equal(await page.$eval('#box .hb-hd h3', h => h.textContent), 'Video lessons');
  assert.equal((await page.$$('#box .hb-start')).length, LESSONS.length);
  assert.deepEqual(errors, []);
});
