import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer } from '../helpers.js';

test('Help shows the June and Ben lessons, plays one and opens its page to try', async t => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  t.after(async () => { await cleanup(); await srv.close(); });
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  const click = s => page.$eval(s, el => el.click());

  await click('#help');
  await page.waitForSelector('#box .ls-card');
  const cards = await page.$$eval('#box .ls-card', els => els.map(e => ({ id: e.dataset.lesson, ready: !e.disabled })));
  assert.equal(cards.length, 11);
  const first = cards.find(c => c.ready);
  assert.ok(first, 'at least one lesson is ready');

  await click(`#box .ls-card[data-lesson="${first.id}"]`);
  await page.waitForSelector('#lpv');
  const player = await page.evaluate(() => ({
    src: document.querySelector('#lpv').getAttribute('src'),
    track: document.querySelector('#lpv track')?.getAttribute('src'),
    chapters: document.querySelectorAll('.lp-ch [data-t]').length,
    read: document.querySelectorAll('.lp-read p').length
  }));
  assert.match(player.src, new RegExp(`lessons/${first.id}/lesson\\.mp4$`));
  assert.match(player.track, /captions\.vtt$/);
  assert.ok(player.chapters >= 3);
  assert.ok(player.read >= 10);

  await click('#box [data-x=back]');
  await page.waitForSelector('#box .ls-card');
  await click(`#box .ls-card[data-lesson="${first.id}"]`);
  await page.waitForSelector('#lpv');
  await click('#box [data-x=try]');
  await page.waitForFunction(() => !document.querySelector('#busy.open') && document.querySelector('#side .demo'), { timeout: 60000 });
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('calmaker-state')));
  const { LESSONS } = await import('../../js/core/lessons.js');
  assert.equal(state.cur, LESSONS.find(l => l.id === first.id).page);
  assert.deepEqual(errors, []);
});
