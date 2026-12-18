import { $, FREE, MN, esc, loadScript } from '../core/util.js';
import { ui } from '../core/icons.js';
import { app, PAGES } from '../state/store.js';
import { makeBackup } from '../state/persistence.js';
import { fit, setPV } from '../ui/panels.js';
import { printCheck } from './check.js';

export const PROFILES = {
  home: { name: 'Print at home', scale: 3, quality: .92 },
  shop: { name: 'Send to a print shop', scale: 4, quality: .95 }
};

let profile = 'home';

// The printed sheets in order: one per cover or letter page, two per month.
export function pdfSheets(pages, order, cur) {
  const list = pages === 'one' ? [cur] : order;
  const sheets = list.flatMap((i) => (FREE(i) ? [[i, '#top']] : [[i, '#top'], [i, '#bot']]));
  return pages === 'test' ? sheets.slice(0, 3) : sheets;
}

// pages: 'all', 'test' (the first 3 printed pages), or 'one' (the open page).
export async function makePDF(pages = 'all', prof = profile) {
  const S = app.S;
  const P = PROFILES[prof] || PROFILES.home;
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
    if (!window.jspdf) {
      await loadScript('lib/jspdf.umd.min.js').catch(() => loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'));
    }

    const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'in', format: 'letter' });
    const ORD = PAGES();
    const sheets = pdfSheets(pages, ORD, S.cur);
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
      const c = await window.html2canvas($(id), { scale: P.scale, backgroundColor: '#ffffff', logging: false, width: 1100, height: 850, windowWidth: 1400 });
      if (pg > 1) pdf.addPage('letter', 'landscape');
      // The 0.6in binding margin sits outside her page: picture pages bind at their bottom edge, calendar pages and the cover at their top.
      const G = 0.6, E = 0.2, h = 8.5 - G - E, w = h * 1100 / 850, x = (11 - w) / 2;
      const yy = (id === '#top' && mi !== 12 && mi !== 15) ? E : G;
      pdf.addImage(c.toDataURL('image/jpeg', P.quality), 'JPEG', x, yy, w, h, undefined, 'FAST');
    }

    const blob = pdf.output('blob');
    const what = pages === 'all' ? '' : pages === 'test' ? ' - test pages' : ' - ' + MN(keep.cur);
    const name = `Calendar ${S.year}${what}${prof === 'shop' ? ' - print shop' : ''}.pdf`;
    const url = URL.createObjectURL(blob);
    app.hooks.openDlg(
      `<h3>Your PDF is ready</h3><p style="margin:0">${total} ${total === 1 ? 'page' : 'pages'}, letter size.</p>` +
      `<a class="btn main wide" href="${url}" download="${esc(name)}" target="_blank" rel="noopener" style="text-decoration:none">Keep the PDF</a>` +
      (prof === 'shop'
        ? `<p style="margin:0">At the print shop, ask for: <b>letter size, landscape, printed on both sides and flipped on the long edge, with a spiral on the long edge</b>. The file has ${total} pages.</p>`
        : pages === 'test'
          ? `<p style="margin:0">Print these 3 pages on both sides, choosing <b>Flip on long edge</b>. Hold them up like a calendar to check that nothing is upside down.</p>`
          : `<p style="margin:0">Print on both sides and choose <b>Flip on long edge</b>.</p>`) +
      `<div class="demo" style="background:var(--soft);border-color:var(--line)"><b>Save the calendar too.</b><span>A saved file lets you open this calendar again on any computer or iPad.</span><button class="btn wide" data-x="bk">Save this calendar</button></div>` +
      `<button class="btn wide" data-x="close">Close</button>`
    );
    $('#box').onclick = (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      if (b.dataset.x === 'bk') return makeBackup();
      if (b.dataset.x === 'close') app.hooks.closeDlg();
    };
  } catch (err) {
    app.hooks.openDlg(
      `<h3>Something went wrong</h3><p>The PDF could not be made this time. Nothing was lost. Please close this page, open it again, and press Print once more. If it still doesn't work, ask Daniel for help.</p>` +
      `<button class="btn main wide" data-x="close">OK</button>`
    );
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
    const verdict = fx.length
      ? `<div class="verdict v-fix">${ui('close', 22)}${fx.length === 1 ? '1 thing' : fx.length + ' things'} to fix before printing</div>`
      : nt.length
        ? `<div class="verdict v-look">${ui('check', 22)}Ready, with ${nt.length === 1 ? 'one thing' : 'a few things'} worth a look</div>`
        : `<div class="verdict v-ok">${ui('check', 22)}Ready to print</div>`;
    const d = cl.dpi || {};
    const pics = (d.ex || 0) + (d.good || 0) + (d.ok || 0) + (d.low || 0);
    const N = PAGES().reduce((a, i) => a + (FREE(i) ? 1 : 2), 0);
    app.hooks.openDlg(
      `<h3>Make a PDF to print</h3>` +
      `<div class="pchoose" role="radiogroup" aria-label="Where you will print">` +
      `<button class="pc${profile === 'home' ? ' on' : ''}" data-x="prof" data-v="home" role="radio" aria-checked="${profile === 'home'}"><b>Print at home</b><small>Room for the spiral, white edges</small></button>` +
      `<button class="pc${profile === 'shop' ? ' on' : ''}" data-x="prof" data-v="shop" role="radio" aria-checked="${profile === 'shop'}"><b>Send to a print shop</b><small>A sharper file, same safe layout</small></button></div>` +
      `<div class="row review-scope" role="group" aria-label="Pages to review"><button class="btn" data-x="scope" data-v="all" aria-pressed="${!single}">Review all pages</button><button class="btn" data-x="scope" data-v="one" aria-pressed="${single}">Review just ${label}</button></div>` +
      verdict +
      `<div class="plist">` +
      order(fx).map((x) => row(x, idx(x))).join('') +
      (nt.length ? (() => {
        const looks = (single ? order(nt).map(x => row(x, idx(x))) : groups.map(grow)).join('');
        const n = single ? nt.length : groups.length;
        if (!fx.length && n <= 3) return `<div class="plh">Worth a look, fine to leave if you meant it</div>` + looks;
        const what = single ? (n === 1 ? '1 thing' : n + ' things') : (n === 1 ? '1 page' : n + ' pages');
        return `<details class="plook"><summary class="plh">Worth a look on ${what}, fine to leave if you meant it</summary><div class="plist">${looks}</div></details>`;
      })() : '') +
      `</div>` +
      (!single && pics ? (d.low ? '' : `<div class="okline">${ui('check', 20)}Every picture is sharp enough to print</div>`) : '') +
      (single ? `<div class="pfoot"><button class="btn main wide" data-x="one">Make a PDF of just ${label}</button><button class="rmlink" data-x="close">Not now</button></div>` :
      `<div class="pfoot"><button class="btn wide" data-x="ov">${ui('pages', 22)}Look over every page</button>` +
      `<div class="row"><button class="btn" data-x="test">Make a 3 page test PDF</button><button class="btn main" data-x="all">The whole calendar (${N} pages)</button></div>` +
      `<div class="plinks"><button class="rmlink" data-x="one">Just ${label}, to check it</button><button class="rmlink" data-x="close">Not now</button></div>` +
      `<p class="note" style="margin:0">${profile === 'shop'
        ? 'Ask the shop for letter size, landscape, both sides flipped on the long edge, with a spiral on the long edge.'
        : 'Print on both sides and choose <b>Flip on long edge</b>. Try the 3 page test first.'}</p></div>`)
    );
    box.classList.add('mid');
    box.onclick = (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      const x = b.dataset.x;
      if (x === 'close') return app.hooks.closeDlg();
      if (x === 'scope') return review(cl, b.dataset.v === 'one');
      if (x === 'prof') { profile = b.dataset.v; return review(cl, single); }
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
        return back();
      }
      if (x === 'ov') { app.hooks.closeDlg(); return app.hooks.openViewer(0); }
      if (app.hooks.inOv()) app.hooks.closeOv();
      $('#dlg').classList.remove('open');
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
