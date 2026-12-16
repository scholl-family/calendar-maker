import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('Help opens the For Mom letter and returns', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 700 });
  page.on('pageerror', (err) => errors.push(err.message));
  t.after(async () => { await cleanup(); await srv.close(); });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.click('#help');
  await page.waitForSelector('#dlg.open [data-x="ded"]');
  const seal = await page.$eval('#dlg.open [data-x="ded"]', (b) => ({ env: !!b.querySelector('svg.env'), words: b.querySelector('svg.env').textContent, label: b.querySelector('b').textContent }));
  assert.ok(seal.env, 'For Mom is an envelope');
  assert.ok(seal.words.includes('4') && seal.words.includes('U'), 'sealed with the 4U heart');
  assert.equal(seal.label, 'For Mom');
  await page.$eval('#dlg.open [data-x="ded"]', (b) => b.click());
  await page.waitForSelector('#dlg.open .letter');
  const letter = await page.$eval('#dlg.open .letter', (el) => ({
    title: el.querySelector('h3').textContent,
    verse: el.querySelector('.verse').textContent,
    body: el.textContent,
    dear: el.textContent.includes('Dear Mom'),
    mark: el.querySelector('.seal svg').getAttribute('aria-label'),
    words: el.querySelector('.seal svg').textContent
  }));
  assert.equal(letter.title, 'For Mom');
  assert.ok(letter.verse.includes('Psalm 118:24'), 'Psalm 118:24 sits under the title');
  assert.ok(letter.body.includes('my sister'), 'credits her sister for helping bring every copy into print');
  assert.equal(letter.dear, false);
  assert.ok(['A', 'Scholl', 'ORIGINAL', '4', 'U'].every((w) => letter.words.includes(w)));
  assert.ok(letter.mark);
  assert.ok(await page.$('#dlg.open .letter svg.wax'), 'the letter opens under the same seal');

  assert.equal(await page.$('#dlg.open [data-x="back"]'), null, 'no back button; clicking outside the letter folds it away');
  await page.mouse.click(8, 8);
  await page.waitForFunction(() => document.querySelector('#dlg.open h3')?.textContent === "Ben's tips");
  assert.equal(await page.$('#box.letterbox'), null, 'paper styling is gone once back in Help');
  await page.$eval('#dlg.open [data-x="close"]', (b) => b.click());
  assert.equal(await page.$('#dlg.open'), null);
  assert.deepEqual(errors, []);
});
