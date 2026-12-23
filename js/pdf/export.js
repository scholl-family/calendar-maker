import { $, FREE, MN, esc, loadScript } from '../core/util.js';
import { parseColor } from '../core/contrast.js';
import { ui } from '../core/icons.js';
import { app, PAGES, gapsOf } from '../state/store.js';
import { fit, setPV } from '../ui/panels.js';
import { printCheck } from './check.js';

export const PROFILES = {
  home: { name: 'Print at home', scale: 3, quality: .92 },
  shop: { name: 'Send to a print shop', scale: 4, quality: .95 }
};

// White paper around each printed page, in inches. The far edge is wide enough for a 1/4in hanging hole drilled 1/4in in.
export const MARGIN = { spiral: 0.6, far: 0.5, side: 0.5 };

export const SHOP_NOTE = 'Wall calendar. Put the coil on the top long (11 inch) edge so the pages flip up. ' +
  'Please drill one 1/4 inch hanging hole through all pages, centered on the bottom long edge, 1/4 inch in from the edge.';

const FEDEX_URL = 'https://www.office.fedex.com/default/copies.html';

let profile = 'home';

// Where one printed design of the given width/height ratio sits on the letter sheet, in inches.
// Picture pages bind at their bottom edge; calendar pages, the cover and the letter's facing page at their top.
export function placement(id, mi, ratio = 1100 / 850) {
  const H = 8.5 - MARGIN.spiral - MARGIN.far, W = 11 - 2 * MARGIN.side;
  const h = Math.min(H, W / ratio), w = h * ratio;
  const top = (id === '#top' && mi !== 12 && mi !== 15) ? MARGIN.far : MARGIN.spiral;
  return { x: (11 - w) / 2, y: top + (H - h) / 2, w, h };
}

// The page's design without the plain paper-colored band around it, in canvas pixels.
// A light paper color can't print to the edge of real paper, so the band would show as a tinted strip inside the white margin.
// A page colored to its edges is a deliberate panel and prints whole.
export function trimBox(px, w, h, bg, tol = 8) {
  if (Math.min(bg[0], bg[1], bg[2]) < 230) return { x: 0, y: 0, w, h };
  const ink = (i) => Math.abs(px[i] - bg[0]) > tol || Math.abs(px[i + 1] - bg[1]) > tol || Math.abs(px[i + 2] - bg[2]) > tol;
  const row = (y) => { for (let x = 0, i = y * w * 4; x < w; x++, i += 4) if (ink(i)) return true; return false; };
  const col = (x, t, b) => { for (let y = t; y <= b; y++) if (ink((y * w + x) * 4)) return true; return false; };
  let t = 0;
  while (t < h && !row(t)) t++;
  if (t === h) return { x: 0, y: 0, w, h };
  let b = h - 1;
  while (b > t && !row(b)) b--;
  let l = 0;
  while (l < w && !col(l, t, b)) l++;
  let r = w - 1;
  while (r > l && !col(r, t, b)) r--;
  return { x: l, y: t, w: r - l + 1, h: b - t + 1 };
}

function trimmed(c, bg) {
  const box = trimBox(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width, c.height, bg);
  if (box.w === c.width && box.h === c.height) return c;
  const out = document.createElement('canvas');
  out.width = box.w;
  out.height = box.h;
  out.getContext('2d').drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  return out;
}

// Print shop upload forms drop spaces and most punctuation from file names.
export function pdfName(year, what, prof) {
  if (prof !== 'shop') return `Calendar ${year}${what ? ' - ' + what : ''}.pdf`;
  return `Calendar ${year} ${what} print shop`.replace(/[^A-Za-z0-9()_-]+/g, '_') + '.pdf';
}

// The printed sheets in order: one per cover or letter page, two per month.
export function pdfSheets(pages, order, cur) {
  const list = pages === 'one' ? [cur] : order;
  return list.flatMap((i) => (FREE(i) ? [[i, '#top']] : [[i, '#top'], [i, '#bot']]));
}

export const pictureName = (year, mi, id) =>
  `Calendar ${year} - ${MN(mi)}${FREE(mi) ? '' : id === '#bot' ? ' calendar page' : ' picture page'}.jpg`;

// Browsers save canvas JPEGs with no print size, so some programs would open a letter page several feet wide.
export function setDpi(bytes, dpi) {
  const jfif = bytes[2] === 0xff && bytes[3] === 0xe0 && String.fromCharCode(...bytes.subarray(6, 10)) === 'JFIF';
  if (jfif) bytes.set([1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255], 13);
  return bytes;
}

const touch = () => matchMedia('(pointer: coarse)').matches;

// Safari shifts the pages up and cuts off their tops when its print window redraws, and every iPad browser is Safari inside.
const safari = () => navigator.vendor.startsWith('Apple');

const saveTo = () => (touch() ? 'Files' : 'Downloads');

const saveLink = (url, name, label) =>
  `<a class="btn main wide" href="${url}" download="${esc(name)}" target="_blank" rel="noopener" style="text-decoration:none">${label}</a>`;

const failed = (what) => {
  app.hooks.openDlg(
    `<h3>Something went wrong</h3><p>The ${what} could not be made this time. Nothing was lost. Please close this page, open it again, and press Print once more. If it still doesn't work, ask Daniel for help.</p>` +
    `<button class="btn main wide" data-x="close">OK</button>`
  );
};

// Draws each sheet and hands it to use(canvas, spot, mi, id), then calls done() before the editor comes back.
async function drawSheets(sheets, P, what, use, done) {
  const S = app.S;
  const busy = $('#busy');
  const stage = $('#stage');
  $('#busyt').textContent = 'Getting ready…';
  $('#busyb').style.width = '0';
  busy.classList.add('open');

  const keep = { cur: S.cur, sel: app.sel, pv: app.PV, scale: stage.style.getPropertyValue('--s') };
  try {
    if (!window.html2canvas) {
      await loadScript('lib/html2canvas.min.js').catch(() => loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'));
    }
    const total = sheets.length;

    app.sel = null;
    app.skipSide = true;
    app.readonlyRender = true;
    setPV('both');
    document.body.classList.add('exp');
    stage.style.setProperty('--s', '1');

    let pg = 0;
    let at = null;
    for (const [mi, id] of sheets) {
      if (at !== mi) {
        S.cur = mi;
        app.hooks.render(1);
        await document.fonts.ready;
        await new Promise((r) => setTimeout(r, 120));
        at = mi;
      }
      pg++;
      $('#busyt').textContent = `Making page ${pg} of ${total}…`;
      $('#busyb').style.width = (pg / total * 100) + '%';
      const el = $(id);
      const [r, g, b, a] = parseColor(getComputedStyle(el).backgroundColor) || [255, 255, 255, 1];
      // A light paper color would show as a tinted box on the white sheet, so the page prints on the sheet's own white.
      const light = !a || Math.min(r, g, b) >= 230;
      const bg = light ? [255, 255, 255] : [r, g, b];
      const was = el.style.background;
      if (light) el.style.background = '#fff';
      const c = trimmed(await window.html2canvas(el, { scale: P.scale, backgroundColor: `rgb(${bg})`, logging: false, width: 1100, height: 850, windowWidth: 1400 }), bg);
      el.style.background = was;
      await use(c, placement(id, mi, c.width / c.height), mi, id);
    }
    await done();
  } catch (err) {
    failed(what);
  } finally {
    document.body.classList.remove('exp');
    app.readonlyRender = false;
    app.skipSide = false;
    S.cur = keep.cur;
    app.sel = keep.sel;
    setPV(keep.pv);
    app.hooks.render();
    fit();
    busy.classList.remove('open');
  }
}

// pages: 'all', or 'one' (the open page).
export async function makePDF(pages = 'all', prof = profile) {
  const P = PROFILES[prof] || PROFILES.home;
  const cur = app.S.cur;
  const sheets = pdfSheets(pages, PAGES(), cur);
  let pdf = null;
  await drawSheets(sheets, P, 'PDF', async (c, spot) => {
    if (pdf) pdf.addPage('letter', 'landscape');
    else {
      if (!window.jspdf) {
        await loadScript('lib/jspdf.umd.min.js').catch(() => loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'));
      }
      pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'in', format: 'letter' });
      // Print programs that read this turn on two-sided printing by themselves.
      if (sheets.length > 1) pdf.viewerPreferences({ Duplex: 'DuplexFlipLongEdge' });
    }
    pdf.addImage(c.toDataURL('image/jpeg', P.quality), 'JPEG', spot.x, spot.y, spot.w, spot.h, undefined, 'FAST');
  }, () => {
    const blob = pdf.output('blob');
    const what = pages === 'all' ? '' : MN(cur);
    const name = pdfName(app.S.year, what, prof);
    const url = URL.createObjectURL(blob);
    const keepBtn = saveLink(url, name, `Save to ${saveTo()}`);
    const set = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
    app.hooks.openDlg(
      `<h3>Your PDF is ready</h3><p class="pready">${sheets.length} ${sheets.length === 1 ? 'page' : 'pages'}${prof === 'shop' ? ', print shop format' : ''}</p>` +
      (prof === 'shop'
        ? `<ol class="fxsteps">` +
          `<li>${keepBtn}</li>` +
          `<li><span>Ask the print shop for:</span><dl class="fxset">` +
          set('Paper', '80 lb laser, white') + set('Color', 'Full color') + set('Sides', 'Both sides') +
          set('Binding', 'Coil on the long edge') + set('Covers', 'None') + set('Hanging hole', 'One, in the middle') +
          `</dl></li>` +
          `<li><span>Ordering online? Upload the PDF, pick the settings above, and paste this note in the instructions box.</span>` +
          `<div class="row"><button class="btn" data-x="copy">Copy the note</button>` +
          `<a class="btn" href="${FEDEX_URL}" target="_blank" rel="noopener" style="text-decoration:none;color:var(--ink)">Order at FedEx Office</a></div></li></ol>`
        : keepBtn + `<div class="fxtip"><b>When you print it</b><span>If it asks, choose <b>Landscape</b>.</span>` +
          (sheets.length > 1 ? `<span>Choose <b>Print on both sides</b>. Leave it on <b>Flip on long edge</b>.</span>` : '') + `</div>`),
      { noAutoFocus: true }
    );
    $('#box a[download]').focus({ preventScroll: true });
    $('#box').onclick = (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      if (b.dataset.x === 'copy') {
        return Promise.resolve().then(() => navigator.clipboard.writeText(SHOP_NOTE)).then(
          () => app.hooks.toast('Note copied. Paste it into Additional Print Instructions.'),
          () => { b.replaceWith(Object.assign(document.createElement('span'), { className: 'shopnote', textContent: SHOP_NOTE })); });
      }
    };
  });
}

let clearPrintout = () => {};

// Pictures in the page itself, because not every browser lets a script print an embedded PDF.
async function addPrintout(pics) {
  clearPrintout();
  const out = document.createElement('div');
  out.id = 'printout';
  out.innerHTML = '<style>@page { size: letter landscape; margin: 0; }</style>';
  const urls = [];
  clearPrintout = () => {
    out.remove();
    urls.forEach((u) => URL.revokeObjectURL(u));
    clearPrintout = () => {};
  };
  await Promise.all(pics.map(({ blob, spot }) => new Promise((ok, no) => {
    const sheet = document.createElement('div');
    const im = new Image();
    urls.push(im.src = URL.createObjectURL(blob));
    im.alt = '';
    im.onload = ok;
    im.onerror = no;
    im.style.cssText = `left:${spot.x}in;top:${spot.y}in;width:${spot.w}in;height:${spot.h}in`;
    sheet.append(im);
    out.append(sheet);
  })));
  document.body.append(out);
}

// Gets the pages ready, then opens the browser's own print window from a button, so she sees what to choose there first.
export async function makePrint(pages = 'all') {
  const P = PROFILES.home;
  const sheets = pdfSheets(pages, PAGES(), app.S.cur);
  const pics = [];
  await drawSheets(sheets, P, 'pages', async (c, spot) => {
    pics.push({ blob: await new Promise((r) => c.toBlob(r, 'image/jpeg', P.quality)), spot });
  }, async () => {
    await addPrintout(pics);
    const many = sheets.length > 1;
    app.hooks.openDlg(
      `<h3>Ready to print</h3><p class="pready">${sheets.length} ${many ? 'pages' : 'page'}</p>` +
      `<p style="margin:0">Check these in the next window:</p>` +
      `<dl class="fxset"><dt>Layout</dt><dd>Landscape</dd>` +
      (many ? `<dt>Two-sided</dt><dd>Print on both sides</dd><dt>Flip</dt><dd>On long edge</dd>` : '') + `</dl>` +
      (many ? `<p class="note" style="margin:0">Don't see them? Look under <b>More settings</b>.</p>` : '') +
      `<button class="btn main wide" data-x="open">${ui('print', 22)}Print</button>` +
      `<div class="plinks"><button class="rmlink" data-x="pdf">Didn't print right? Save as PDF</button></div>`,
      { noAutoFocus: true, onCancel: () => clearPrintout() }
    );
    $('#box .btn.main').focus({ preventScroll: true });
    $('#box').onclick = (e) => {
      const x = e.target.closest('[data-x]')?.dataset.x;
      if (x === 'open') {
        // The pages must stay in the document until the browser's print window closes.
        window.addEventListener('afterprint', () => { if ($('#dlg.open [data-x="open"]')) app.hooks.closeDlg(true); }, { once: true });
        window.print();
      }
      if (x === 'pdf') {
        app.hooks.closeDlg(true);
        makePDF(pages, 'home');
      }
    };
  });
}

// The open page as JPGs: each one a whole letter sheet with the same white margins as the PDF.
export async function makePictures() {
  const DPI = 300;
  const cur = app.S.cur;
  const pics = [];
  await drawSheets(pdfSheets('one', PAGES(), cur), PROFILES.home, FREE(cur) ? 'picture' : 'pictures', async (c, spot, mi, id) => {
    const sheet = document.createElement('canvas');
    sheet.width = 11 * DPI;
    sheet.height = 8.5 * DPI;
    const x = sheet.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, sheet.width, sheet.height);
    x.imageSmoothingQuality = 'high';
    x.drawImage(c, spot.x * DPI, spot.y * DPI, spot.w * DPI, spot.h * DPI);
    const blob = await new Promise((r) => sheet.toBlob(r, 'image/jpeg', PROFILES.home.quality));
    const bytes = setDpi(new Uint8Array(await blob.arrayBuffer()), DPI);
    pics.push({
      url: URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })),
      name: pictureName(app.S.year, mi, id),
      label: FREE(mi) ? MN(mi) : id === '#bot' ? 'Calendar page' : 'Picture page'
    });
  }, () => {
    const many = pics.length > 1;
    app.hooks.openDlg(
      `<h3>Your ${many ? 'pictures are' : 'picture is'} ready</h3>` +
      `<div class="pgpics">` +
      pics.map((p) => `<figure><img src="${p.url}" alt="${esc(p.label)}"><figcaption>${esc(p.label)}</figcaption>${saveLink(p.url, p.name, `Save to ${saveTo()}`)}</figure>`).join('') +
      `</div>`,
      { noAutoFocus: true }
    );
    $('#box').classList.add('mid');
    $('#box a[download]').focus({ preventScroll: true });
  });
}

export function bindPrint({ go, openFamily, openOverview }) {
  let last = [];
  const back = () => {
    const bb = $('#backbar');
    bb.innerHTML = `<button class="btn main" data-k="review">${ui('left', 20)}Back to print review</button>`;
    bb.onclick = (e) => {
      if (!e.target.closest('[data-k=review]')) return;
      bb.innerHTML = '';
      bb.onclick = null;
      $('#pdf').click();
    };
  };

  const review = (cl, single = false) => {
    const current = app.S.cur;
    const label = FREE(current) ? 'the ' + MN(current).toLowerCase() : MN(current);
    const results = single ? cl.filter(x => !x.whole && (x[0] === current || x.month === current || x[0] == null)) : cl;
    const box = $('#box');
    const fx = results.filter((x) => x.fix);
    const nt = results.filter((x) => !x.fix);
    const order = (a) => a.slice().sort((p, q) => PAGES().indexOf(p[0]) - PAGES().indexOf(q[0]));
    const row = (x, k) =>
      `<div class="item prow"><span>${esc(x[1])}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>` +
      (x[0] != null ? `<button class="btn" data-x="goto" data-k="${k}">Show me</button>` : '') + `</div>`;
    const idx = (x) => cl.indexOf(x);
    // Worth-a-look items are grouped into one row per page.
    const groups = [];
    order(nt).forEach((x) => {
      const g = groups.find((q) => q.i === x[0] && q.first.pv === x.pv && x[0] != null);
      const msg = x[0] != null && typeof x[0] === 'number' ? x[1].replace(new RegExp('^' + MN(x[0]) + ':\\s*'), '') : x[1];
      const part = msg.replace(/^./, (c) => c.toUpperCase());
      if (g) {
        if (!g.parts.includes(part)) g.parts.push(part);
      } else groups.push({ i: x[0], first: x, parts: [part] });
    });
    const grow = (g) => {
      if (g.parts.length === 1) return row(g.first, idx(g.first));
      const r = [g.i, MN(g.i)];
      r.sub = g.parts.join('. ');
      return `<div class="item prow"><span>${esc(MN(g.i))}<small>${esc(r.sub)}</small></span><button class="btn" data-x="goto" data-k="${idx(g.first)}">Show me</button></div>`;
    };
    const gaps = (single ? [current] : PAGES()).map((i) => gapsOf(i));
    const bigs = gaps.filter((g) => g.big).length;
    const spots = gaps.reduce((a, g) => a + g.spots, 0);
    const n = (k, what) => k && `${k} ${what}${k === 1 ? '' : 's'}`;
    const missing = [n(bigs, 'big picture'), n(spots, 'photo spot')].filter(Boolean).join(' and ');
    const looks = single ? nt.length : groups.length;
    const verdict = fx.length
      ? `<div class="verdict v-fix">${ui('close', 22)}${fx.length === 1 ? '1 thing' : fx.length + ' things'} to fix before printing</div>`
      : missing
        ? `<div class="verdict v-look">${ui('warn', 22)}<span>Not everything is filled in<small>${missing} ${bigs + spots === 1 ? 'is' : 'are'} empty. You can still print.</small></span></div>`
        : looks
          ? `<div class="verdict v-look">${ui('warn', 22)}<span>${looks === 1 ? '1 thing' : looks + (single ? ' things' : ' pages')} to look at first<small>You can still print.</small></span></div>`
          : `<div class="verdict v-ok">${ui('check', 22)}Ready to print</div>`;
    const saveOnly = () => profile === 'shop' || touch() || safari();
    const goRow = (scope, words) =>
      `<div class="pgo"><button class="btn main" data-x="print" data-v="${scope}">${ui('print', 22)}${words}</button>` +
      `<button class="btn" data-x="${scope}">Save as PDF</button></div>`;
    const setGo = () => {
      const [print, pdf] = box.querySelectorAll('.pgo .btn');
      print.hidden = saveOnly();
      pdf.classList.toggle('main', saveOnly());
    };
    const N = PAGES().reduce((a, i) => a + (FREE(i) ? 1 : 2), 0);
    app.hooks.openDlg(
      `<h3>${single ? `Print just ${label}` : 'Print your calendar'}</h3>` +
      verdict +
      `<div class="plist">` +
      order(fx).map((x) => row(x, idx(x))).join('') +
      (nt.length ? (() => {
        const rows = single ? order(nt).map(x => row(x, idx(x))) : groups.map(grow);
        const fold = (a, words) => `<details class="plook"><summary class="plh">${words}</summary><div class="plist">${a.join('')}</div></details>`;
        const count = (n, more = '') => n + more + (single ? ' thing' : ' page') + (n === 1 ? '' : 's');
        if (fx.length) return fold(rows, single ? `Worth a look: ${count(looks)}` : `Worth a look on ${count(looks)}`);
        const first = looks <= 4 ? 4 : 3;
        return rows.slice(0, first).join('') + (looks > first ? fold(rows.slice(first), `Show ${count(looks - first, ' more')}`) : '');
      })() : '') +
      `</div>` +
      `<div class="pfoot">` +
      (single ? '' : `<button class="btn wide" data-x="ov">${ui('pages', 22)}Page through</button>`) +
      `<label class="pshop"><input type="checkbox" data-x="prof"${profile === 'shop' ? ' checked' : ''}><span><b>Print shop format</b><small>Spiral bound, ready to hang</small></span></label>` +
      (single
        ? goRow('one', `Print just ${label}`) +
          `<div class="plinks"><button class="rmlink" data-x="scope" data-v="all">All pages</button><button class="rmlink" data-x="pics">PDF won't print? Save as ${FREE(current) ? 'a picture' : 'pictures'}</button></div>`
        : goRow('all', `Print ${N} pages`) +
          `<div class="plinks"><button class="rmlink" data-x="scope" data-v="one">Just ${label}${FREE(current) ? '' : ' (2 pages)'}</button></div>`) +
      `</div>`,
      { noAutoFocus: true }
    );
    setGo();
    box.querySelector('.btn.main:not([hidden])').focus({ preventScroll: true });
    box.classList.add('mid');
    box.onclick = (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      const x = b.dataset.x;
      if (x === 'scope') return review(cl, b.dataset.v === 'one');
      if (x === 'prof') { profile = b.checked ? 'shop' : 'home'; return setGo(); }
      if (x === 'goto') {
        const it = cl[+b.dataset.k];
        app.hooks.closeDlg();
        if (it[0] === 'dates') return openFamily();
        setPV(it.pv || 'top');
        go(+it[0]);
        if (it.lists) { app.sel = { k: 'lists' }; app.hooks.render(); }
        if (it.strip) { app.sel = { k: 'strip', i: document.querySelectorAll('#bot .strip-frame').length }; app.hooks.render(); }
        if (it.slot != null) { app.sel = { k: 'slot', i: it.slot }; app.hooks.render(); }
        if (it.d) { app.sel = { k: 'day', d: it.d }; app.hooks.render(); }
        if (it.words) { app.sel = { k: 'text', id: it.words }; app.hooks.render(); }
        return back();
      }
      if (x === 'ov') { app.hooks.closeDlg(); return app.hooks.openViewer(0); }
      if (app.hooks.inOv()) app.hooks.closeOv();
      $('#dlg').classList.remove('open');
      if (x === 'pics') return makePictures();
      if (x === 'print') return makePrint(b.dataset.v);
      makePDF(x, profile);
    };
  };

  $('#pdf').onclick = async () => {
    if (app.hooks.inOv()) app.hooks.closeOv();
    const busy = $('#busy');
    $('#busyt').textContent = 'Checking your calendar…';
    $('#busyb').style.width = '0';
    busy.classList.add('open');
    const bb = $('#backbar');
    if (bb.querySelector('[data-k=review]')) { bb.innerHTML = ''; bb.onclick = null; }
    try { last = await printCheck(); } finally { busy.classList.remove('open'); }
    review(last);
  };
}
