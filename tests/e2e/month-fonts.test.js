import test from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startTestServer, startFirst } from '../helpers.js';

test('the month banner offers every word font, on the page and in the PDF', async (t) => {
  const srv = await startTestServer();
  const { browser, cleanup } = await launchBrowser();
  const errors = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  page.on('pageerror', (err) => errors.push(err.message));
  t.after(async () => { await cleanup(); await srv.close(); });

  await page.goto(srv.url, { waitUntil: 'networkidle0' });
  await startFirst(page);
  await page.click('#strip button[data-m="8"]');
  await page.evaluate(async () => {
    const { app } = await import('/js/state/store.js');
    const { setPV } = await import('/js/ui/panels.js');
    setPV('bot');
    app.openSec.add('mtitle');
    app.hooks.render();
  });

  const offered = await page.$$eval('#side [data-a="tfontm"]', (bs) => bs.map((b) => b.dataset.v));
  const all = await page.evaluate(async () => Object.keys((await import('/js/core/palettes.js')).FONTS));
  assert.deepEqual([...offered].sort(), [...all].sort());

  for (const f of ['script', 'fun', 'sketch']) {
    await page.$eval(`#side [data-a="tfontm"][data-v="${f}"]`, (b) => b.click());
    // The PDF pages are drawn by html2canvas, so the banner it draws must match the one on screen.
    const r = await page.evaluate(async () => {
      const { app, M } = await import('/js/state/store.js');
      const { FONTS } = await import('/js/core/palettes.js');
      await document.fonts.ready;
      const band = document.querySelector('#bot .band');
      const fam = FONTS[M().tfont][1].split(',')[0].replace(/['"]/g, '');
      if (!window.html2canvas) await new Promise((res) => { const s = document.createElement('script'); s.src = 'lib/html2canvas.min.js'; s.onload = res; document.head.appendChild(s); });
      const stage = document.querySelector('#stage');
      const was = stage.style.getPropertyValue('--s');
      stage.style.setProperty('--s', '1');
      const sheet = document.querySelector('#bot').getBoundingClientRect();
      const br = band.getBoundingClientRect();
      const rg = document.createRange();
      rg.selectNodeContents(band);
      const text = rg.getBoundingClientRect().width;
      const c = await window.html2canvas(document.querySelector('#bot'), { scale: 1, logging: false, width: 1100, height: 850, windowWidth: 1400 });
      stage.style.setProperty('--s', was);
      const W = Math.round(br.width), H = Math.round(br.height);
      const d = c.getContext('2d').getImageData(Math.round(br.left - sheet.left), Math.round(br.top - sheet.top), W, H).data;
      let lo = W, hi = -1;
      for (let x = 0; x < W; x++) {
        for (let y = 0; y < H; y++) {
          const i = (y * W + x) * 4;
          if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) { lo = Math.min(lo, x); hi = Math.max(hi, x); break; }
        }
      }
      return { tfont: app.S.months[8].tfont, uses: getComputedStyle(band).fontFamily.replace(/['"]/g, '').startsWith(fam), loaded: document.fonts.check(`64px "${fam}"`), ratio: (hi - lo) / text, fits: band.scrollWidth <= band.clientWidth };
    });
    assert.equal(r.tfont, f);
    assert.ok(r.uses && r.loaded, `${f} is the banner's font and has loaded`);
    assert.ok(Math.abs(r.ratio - 1) < .06, `${f} draws the same in the PDF as on screen (${r.ratio.toFixed(3)})`);
    assert.ok(r.fits, `September fits the banner in ${f}`);
  }
  assert.deepEqual(errors, []);
});
