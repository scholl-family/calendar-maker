import { $, FREE, MN, esc, loadScript } from '../core/util.js';
import { ui } from '../core/icons.js';
import { app, PAGES } from '../state/store.js';
import { fit, setPV } from '../ui/panels.js';
import { printCheck } from './check.js';

export async function makePDF(all) {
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
    if (!window.jspdf) {
      await loadScript('lib/jspdf.umd.min.js').catch(() => loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'));
    }

    const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'in', format: 'letter' });
    const list = all ? PAGES() : [S.cur];
    const total = list.reduce((a, i) => a + (FREE(i) ? 1 : 2), 0);

    app.sel = null;
    app.skipSide = true;
    app.readonlyRender = true;
    setPV('both');
    document.body.classList.add('exp');
    stage.style.setProperty('--s', '1');

    let pg = 0;
    for (const mi of list) {
      S.cur = mi;
      app.hooks.render(1);
      await document.fonts.ready;
      await new Promise((r) => setTimeout(r, 120));
      for (const id of (FREE(mi) ? ['#top'] : ['#top', '#bot'])) {
        pg++;
        $('#busyt').textContent = `Making page ${pg} of ${total}…`;
        $('#busyb').style.width = (pg / total * 100) + '%';
        const c = await window.html2canvas($(id), { scale: 3, backgroundColor: '#ffffff', logging: false, width: 1100, height: 850, windowWidth: 1400 });
        if (pg > 1) pdf.addPage('letter', 'landscape');
        // Binding edge gets 0.6in: picture pages are bound at their bottom edge, calendar pages and cover at their top edge.
        const G = 0.6, E = 0.2, h = 8.5 - G - E, w = h * 1100 / 850, x = (11 - w) / 2;
        const yy = (id === '#top' && mi !== 12) ? E : G;
        pdf.addImage(c.toDataURL('image/jpeg', .95), 'JPEG', x, yy, w, h, undefined, 'FAST');
      }
    }

    const blob = pdf.output('blob');
    const name = `Calendar ${S.year}${all ? '' : ' - ' + MN(keep.cur)}.pdf`;
    const url = URL.createObjectURL(blob);
    app.hooks.openDlg(
      `<h3>Your PDF is ready</h3><p style="margin:0">${total} pages, letter size.</p>` +
      `<a class="btn main wide" href="${url}" download="${esc(name)}" target="_blank" rel="noopener" style="text-decoration:none">Save the PDF</a>` +
      `<button class="btn wide" data-x="close">Close</button>`
    );
  } catch (err) {
    app.hooks.openDlg(
      `<h3>Something went wrong</h3><p>The PDF could not be made this time. Nothing was lost. Please close this page, open it again, and press Make PDF once more. If it still doesn't work, ask Daniel for help.</p>` +
      `<button class="btn main wide" data-x="close">OK</button>`
    );
  } finally {
    document.body.classList.remove('exp');
    app.readonlyRender = false;
    app.skipSide = false;
    S.cur = keep.cur;
    app.sel = keep.sel;
    if (keep.scale) stage.style.setProperty('--s', keep.scale);
    else stage.style.removeProperty('--s');
    setPV(keep.pv);
    app.hooks.render();
    fit();
    busy.classList.remove('open');
  }
}

export function bindPrint({ go, openFamily, openOverview }) {
  $('#pdf').onclick = async () => {
    const busy = $('#busy');
    const dlg = $('#dlg');
    const box = $('#box');
    $('#busyt').textContent = 'Checking your calendar…';
    $('#busyb').style.width = '0';
    busy.classList.add('open');
    let cl = [];
    try { cl = await printCheck(); } finally { busy.classList.remove('open'); }

    const row = ([i, t]) =>
      `<div style="display:flex;gap:8px;align-items:center;justify-content:space-between"><span>${esc(t)}</span>` +
      (i != null ? `<button class="btn" data-x="goto" data-v="${i}" style="min-height:40px;padding:4px 12px;font-size:16px">Go there</button>` : '') +
      `</div>`;
    const fx = cl.filter((x) => x.fix);
    const nt = cl.filter((x) => !x.fix);
    const summary =
      (fx.length
        ? `<div class="demo" style="background:#fde2e2;border-color:#e3a0a0;color:#5c1010"><b>Please fix before printing:</b>${fx.map(row).join('')}</div>`
        : '<p style="margin:0;color:#2e7d4f"><b>No problems found: all words fit, no pictures are missing, and they are sharp enough to print.</b></p>') +
      (nt.length ? `<div class="demo" style="max-height:220px;overflow:auto"><b>Just so you know</b> (fine to leave if you meant it):${nt.map(row).join('')}</div>` : '') +
      (cl.dpi && (cl.dpi.ex + cl.dpi.good + cl.dpi.ok + cl.dpi.low)
        ? `<p style="margin:0;font-size:16px">How sharp your pictures will print: <b>${cl.dpi.ex}</b> excellent, <b>${cl.dpi.good}</b> good, <b>${cl.dpi.ok}</b> acceptable, <b>${cl.dpi.low}</b> may look blurry.</p>`
        : '');

    app.hooks.openDlg(
      `<h3>Make a PDF to print</h3>${summary}` +
      `<p style="margin:0">Pages are letter size (11 × 8.5, sideways) with extra room on the edge that gets bound, so nothing is lost to the spiral or holes.</p>` +
      `<button class="btn wide" data-x="ov">${ui('pages')}Look over every page first</button>` +
      `<button class="btn main wide" data-x="all">The whole calendar, ready to print and bind (${PAGES().reduce((a, i) => a + (FREE(i) ? 1 : 2), 0)} pages)</button>` +
      `<button class="btn wide" data-x="one">Just ${FREE(app.S.cur) ? 'the ' + MN(app.S.cur).toLowerCase() : MN(app.S.cur)}, to check how it looks</button>` +
      `<p class="note" style="margin:0">The whole calendar comes in wall-calendar order: cover, each month's picture followed by its calendar, then the back page. To print it at home, choose double-sided and <b>"Flip on long edge"</b>. Print just the first 3 pages first and hold the sheets up like a calendar to check that nothing is upside down. Or give the PDF to a print shop and ask for a wall calendar with spiral binding.</p>` +
      `<button class="btn wide" data-x="close">Cancel</button>`
    );

    box.onclick = (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      if (b.dataset.x === 'close') return app.hooks.closeDlg();
      if (b.dataset.x === 'goto') {
        app.hooks.closeDlg();
        return b.dataset.v === 'dates' ? openFamily() : go(+b.dataset.v);
      }
      if (b.dataset.x === 'ov') { app.hooks.closeDlg(); return openOverview(); }
      if (app.hooks.inOv()) app.hooks.closeOv();
      dlg.classList.remove('open');
      makePDF(b.dataset.x === 'all');
    };
  };
}
