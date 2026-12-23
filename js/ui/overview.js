import { $, FREE, MN, sheetLabel, tapWords } from '../core/util.js';
import { ui } from '../core/icons.js';
import { app, PAGES, STN, pageState } from '../state/store.js';
import { warm } from '../render/compose.js';
import { setFullscreen, setPV } from './panels.js';

export const inOv = () => document.body.classList.contains('ovmode');

let goFn = () => {};

export function closeOv() {
  document.body.classList.remove('ovmode');
  $('#ovbtn').setAttribute('aria-pressed', 'false');
  $('#ovpane').innerHTML = '';
}

const cloneSheet = (q) => {
  const c = $(q).cloneNode(true);
  c.removeAttribute('id');
  c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  c.querySelectorAll('[contenteditable]').forEach((x) => x.removeAttribute('contenteditable'));
  c.querySelectorAll('[tabindex]').forEach((x) => x.removeAttribute('tabindex'));
  c.querySelectorAll('.grip,.rsz').forEach((x) => x.remove());
  c.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'));
  return c.outerHTML;
};

// Draw every page read-only, in print order, without changing anything she made.
async function drawAll(msg) {
  const busy = $('#busy');
  $('#busyt').textContent = msg;
  $('#busyb').style.width = '0';
  busy.classList.add('open');
  await warm();
  const keep = { cur: app.S.cur, sel: app.sel, pv: app.PV };
  const sheets = [];
  app.sel = null;
  app.skipSide = true;
  app.readonlyRender = true;
  setPV('both');
  try {
    for (const i of PAGES()) {
      app.S.cur = i;
      app.hooks.render(1);
      sheets.push({ i, which: 'top', html: cloneSheet('#top') });
      if (!FREE(i)) sheets.push({ i, which: 'bot', html: cloneSheet('#bot') });
    }
  } finally {
    app.readonlyRender = false;
    app.S.cur = keep.cur;
    app.sel = keep.sel;
    app.skipSide = false;
    setPV(keep.pv);
    app.hooks.render(1);
    busy.classList.remove('open');
  }
  return sheets;
}

export async function openOverview() {
  const sheets = await drawAll('Getting all the pages…');
  const byPage = new Map();
  sheets.forEach((s) => byPage.set(s.i, (byPage.get(s.i) || '') + `<span class="ovw">${s.html}</span>`));
  const n = PAGES().filter((i) => pageState(i) === 'done').length;
  $('#ovpane').innerHTML =
    `<div class="ovhead"><h2>All pages</h2><span class="stt st-${n === PAGES().length ? 'done' : 'part'}">${n} of ${PAGES().length} finished</span><span class="grow"></span>` +
    `<button class="btn" data-go="wall">${ui('wall', 20)}Preview on the wall</button>` +
    `<button class="btn" data-go="look">${ui('flip', 20)}Page through</button>` +
    `<button class="btn" data-go="back">${ui('left', 20)}Back to ${MN(app.S.cur)}</button></div>` +
    `<p style="margin:0;font-size:17px;color:var(--muted)">Your whole calendar in the order it prints. ${tapWords('Click')} any page to work on it.</p>` +
    `<div class="ov">${[...byPage].map(([i, html]) => {
      const st = pageState(i);
      return `<button class="ovi" data-go="${i}">${html}<b>${MN(i)}</b><small class="st-${st}">${st === 'done' ? '✓ ' : ''}${STN[st]}</small></button>`;
    }).join('')}</div>`;
  document.body.classList.add('ovmode');
  $('#ovbtn').setAttribute('aria-pressed', 'true');
  $('#stage').scrollTop = 0;
}

// Page through the calendar read-only, one page at a time or as it hangs on the wall.
// start is a sheet index, or { i, which } to open on that page.
export async function openViewer(start = 0, startMode = 'single') {
  const opener = document.activeElement;
  const sheets = await drawAll('Getting the pages ready…');
  const spreads = [];
  for (let idx = 0; idx < sheets.length; idx++) {
    const s = sheets[idx];
    if (!FREE(s.i) && sheets[idx + 1] && sheets[idx + 1].i === s.i) {
      spreads.push({ i: s.i, top: s, bot: sheets[idx + 1] });
      idx++;
    } else {
      spreads.push({ i: s.i, top: s, bot: null });
    }
  }

  const v = $('#viewer');
  let mode = startMode === 'wall' ? 'wall' : 'single';
  let big = false;
  let ownFs = false;
  const at = typeof start === 'object' && start ? sheets.findIndex((s) => s.i === start.i && (FREE(s.i) || s.which === start.which)) : start;
  let k = Math.max(0, Math.min(sheets.length - 1, at || 0));
  let sk = Math.max(0, spreads.findIndex((sp) => sp.i === sheets[k].i));

  const curLen = () => (mode === 'wall' ? spreads.length : sheets.length);
  const curIdx = () => (mode === 'wall' ? sk : k);
  const step = (delta) => {
    if (mode === 'wall') {
      const next = Math.max(0, Math.min(spreads.length - 1, sk + delta));
      if (next !== sk) { sk = next; k = Math.max(0, sheets.findIndex((s) => s.i === spreads[sk].i)); show(); }
    } else {
      const next = Math.max(0, Math.min(sheets.length - 1, k + delta));
      if (next !== k) { k = next; sk = Math.max(0, spreads.findIndex((sp) => sp.i === sheets[k].i)); show(); }
    }
  };

  const show = () => {
    const focused = document.activeElement && v.contains(document.activeElement) ? document.activeElement.dataset.v : null;
    const idx = curIdx();
    const total = curLen();
    const hdr = mode === 'wall' ? MN(spreads[sk].i) : sheetLabel(sheets[k].i, sheets[k].which);
    const countTxt = mode === 'wall' ? `${sk + 1} of ${spreads.length}` : `Page ${k + 1} of ${sheets.length}`;
    const what = mode === 'wall' ? 'month' : 'page';
    const fs = !!document.fullscreenElement;
    v.innerHTML =
      `<div class="vbar"><b>${hdr}</b><span class="vcount">${countTxt}</span>` +
      `<span class="vmlab" aria-hidden="true">Show</span><div class="vmode" role="group" aria-label="How to show the pages">` +
      `<button class="btn${mode === 'single' ? ' on' : ''}" data-v="mode-single" aria-pressed="${mode === 'single'}">${ui('page', 22)}One page</button>` +
      `<button class="btn${mode === 'wall' ? ' on' : ''}" data-v="mode-wall" aria-pressed="${mode === 'wall'}">${ui('wall', 22)}On the wall</button>` +
      `</div>` +
      (mode === 'single' ? `<button class="btn" data-v="big">${big ? 'Whole page' : 'Bigger'}</button>` : '') +
      `<span class="grow"></span>` +
      (document.fullscreenEnabled ? `<button class="btn" data-v="fs">${ui('expand', 18)}${fs ? 'Leave full screen' : 'Full screen'}</button>` : '') +
      `<button class="btn" data-v="edit">Edit this page</button>` +
      `<button class="btn main" data-v="close">${ui('close', 18)}Close</button></div>` +
      `<div class="vstage">` +
      `<button class="vnav" data-v="prev" aria-label="Previous ${what}"${idx ? '' : ' disabled'}>${ui('left', 44)}<span>Back</span></button>` +
      `<div class="vpage${big && mode === 'single' ? ' big' : ''}"></div>` +
      `<button class="vnav" data-v="next" aria-label="Next ${what}"${idx < total - 1 ? '' : ' disabled'}>${ui('right', 44)}<span>Next</span></button>` +
      `</div>`;
    const pg = v.querySelector('.vpage');
    const cs = getComputedStyle(pg);
    const W = pg.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const H = pg.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const wrap = (html, sc) => `<span class="ovw" style="--s:${sc.toFixed(4)}">${html}</span>`;
    if (mode === 'wall') {
      const sp = spreads[sk];
      if (sp.bot) {
        const sc = Math.min(W / 1100, (H - 6) / 1700);
        pg.innerHTML = `<div class="vwall">${wrap(sp.top.html, sc)}<div class="vrings" style="width:${Math.round(1100 * sc)}px"></div>${wrap(sp.bot.html, sc)}</div>`;
      } else {
        pg.innerHTML = wrap(sp.top.html, Math.min(W / 1100, H / 850));
      }
    } else {
      // Bigger fills the width so small notes can be read; the page then scrolls.
      const sc = big ? (W - 14) / 1100 : Math.min(W / 1100, H / 850);
      pg.innerHTML = wrap(sheets[k].html, sc);
    }
    const back = focused && v.querySelector(`[data-v="${focused}"]:not([disabled])`);
    (back || v.querySelector('[data-v="next"]:not([disabled])') || v.querySelector('[data-v="close"]')).focus({ preventScroll: true });
  };

  let swipeX = null;
  const onPointerDown = (e) => {
    if (e.target.closest('.vbar, .vnav')) return;
    swipeX = e.clientX;
  };
  const onPointerUp = (e) => {
    if (swipeX == null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 55) step(dx < 0 ? 1 : -1);
  };
  const onResize = () => show();
  const close = () => {
    v.classList.remove('open');
    v.innerHTML = '';
    v.onclick = null;
    v.removeEventListener('pointerdown', onPointerDown);
    v.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('fullscreenchange', onResize);
    document.removeEventListener('keydown', onKey, true);
    if (ownFs && document.fullscreenElement) setFullscreen(false);
    if (opener && opener.isConnected && opener.focus) opener.focus({ preventScroll: true });
  };
  // The editor's own keys (nudge, delete, undo) must not reach the page underneath.
  const onKey = (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); step(-1); }
    else if (e.key === 'Home') { e.preventDefault(); step(-curLen()); }
    else if (e.key === 'End') { e.preventDefault(); step(curLen()); }
    else if (e.key === 'Escape') close();
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') e.preventDefault();
  };
  v.onclick = (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    const act = b.dataset.v;
    if (act === 'prev') step(-1);
    if (act === 'next') step(1);
    if (act === 'mode-single') { mode = 'single'; show(); }
    if (act === 'mode-wall') { mode = 'wall'; show(); }
    if (act === 'big') { big = !big; show(); }
    if (act === 'fs') { ownFs = !document.fullscreenElement; setFullscreen(ownFs); }
    if (act === 'close') close();
    if (act === 'edit') {
      const target = mode === 'wall' ? spreads[sk].top : sheets[k];
      close();
      setPV(target.which);
      goFn(target.i);
    }
  };
  v.addEventListener('pointerdown', onPointerDown);
  v.addEventListener('pointerup', onPointerUp);
  window.addEventListener('resize', onResize);
  document.addEventListener('fullscreenchange', onResize);
  document.addEventListener('keydown', onKey, true);
  v.classList.add('open');
  show();
}

export function bindOverview(go) {
  goFn = go;
  $('#ovpane').addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    if (b.dataset.go === 'back') { closeOv(); app.hooks.render(); return; }
    const here = { i: app.S.cur, which: app.PV === 'bot' ? 'bot' : 'top' };
    if (b.dataset.go === 'look') { openViewer(here, 'single'); return; }
    if (b.dataset.go === 'wall') { openViewer(here, 'wall'); return; }
    const side = [...b.querySelectorAll('.ovw')].map((w) => w.getBoundingClientRect()).findIndex((r) => e.clientY >= r.top && e.clientY <= r.bottom);
    if (side >= 0 && !FREE(+b.dataset.go)) setPV(side ? 'bot' : 'top');
    go(+b.dataset.go);
  });
  $('#ovbtn').onclick = () => {
    if (inOv()) { closeOv(); app.hooks.render(); }
    else openOverview();
  };
}
