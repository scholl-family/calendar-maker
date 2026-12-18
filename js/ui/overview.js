import { $, FREE, MN } from '../core/util.js';
import { ui } from '../core/icons.js';
import { app, PAGES, STN, pageState } from '../state/store.js';
import { warm } from '../render/compose.js';
import { setPV } from './panels.js';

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
  c.querySelectorAll('.grip,.rsz,.qbar').forEach((x) => x.remove());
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
    `<button class="btn" data-go="look">${ui('pages', 20)}Look over every page</button>` +
    `<button class="btn" data-go="back">${ui('left', 20)}Back to ${MN(app.S.cur)}</button></div>` +
    `<p style="margin:0;font-size:17px;color:var(--muted)">Your whole calendar in the order it prints. Tap any spread to work on it.</p>` +
    `<div class="ov">${[...byPage].map(([i, html]) => {
      const st = pageState(i);
      return `<button class="ovi" data-go="${i}">${html}<b>${MN(i)}</b><small class="st-${st}">${st === 'done' ? '✓ ' : ''}${STN[st]}</small></button>`;
    }).join('')}</div>`;
  document.body.classList.add('ovmode');
  $('#ovbtn').setAttribute('aria-pressed', 'true');
  $('#stage').scrollTop = 0;
}

// Full-screen viewer: single-page proofread OR Hanging Wall-Spread preview with keyboard + touch swipe.
export async function openViewer(start = 0, startMode = 'single') {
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
  let k = Math.max(0, Math.min(sheets.length - 1, start));
  let sk = Math.max(0, spreads.findIndex((sp) => sp.i === sheets[k].i));

  const label = (s) => FREE(s.i) ? MN(s.i) : `${MN(s.i)}: ${s.which === 'top' ? 'picture page' : 'calendar page'}`;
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
    const idx = curIdx();
    const total = curLen();
    const hdr = mode === 'wall' ? MN(spreads[sk].i) : label(sheets[k]);
    const countTxt = mode === 'wall' ? `Spread ${sk + 1} of ${spreads.length}` : `Page ${k + 1} of ${sheets.length}`;
    let stageHTML = '';
    if (mode === 'wall') {
      const sp = spreads[sk];
      if (sp.bot) {
        const sc = Math.min((window.innerWidth - 56) / 1100, (window.innerHeight - 134) / 1726);
        stageHTML =
          `<div class="vwall">` +
          `<span class="ovw" style="--s:${sc.toFixed(4)}">${sp.top.html}</span>` +
          `<div class="vrings" style="width:${Math.round(1100 * sc)}px"></div>` +
          `<span class="ovw" style="--s:${sc.toFixed(4)}">${sp.bot.html}</span>` +
          `</div>`;
      } else {
        const sc = Math.min((window.innerWidth - 56) / 1100, (window.innerHeight - 130) / 850);
        stageHTML = `<span class="ovw" style="--s:${sc.toFixed(4)}">${sp.top.html}</span>`;
      }
    } else {
      // Bigger fills the width so small notes can be proofread; the page then scrolls.
      const fitW = (window.innerWidth - 48) / 1100;
      const sc = big ? fitW : Math.min(fitW, (window.innerHeight - 120) / 850);
      stageHTML = `<span class="ovw" style="--s:${sc.toFixed(4)}">${sheets[k].html}</span>`;
    }
    v.innerHTML =
      `<div class="vbar"><b>${hdr}</b><span class="vcount">${countTxt}</span>` +
      `<div class="vmode" role="group" aria-label="Viewer mode">` +
      `<button class="btn${mode === 'single' ? ' on' : ''}" data-v="mode-single" aria-pressed="${mode === 'single'}">Single page</button>` +
      `<button class="btn${mode === 'wall' ? ' on' : ''}" data-v="mode-wall" aria-pressed="${mode === 'wall'}">${ui('wall', 18)}On the wall</button>` +
      `</div>` +
      (mode === 'single' ? `<button class="btn" data-v="big">${big ? 'Whole page' : 'Bigger'}</button>` : '') +
      `<span class="grow"></span>` +
      `<button class="btn" data-v="prev"${idx ? '' : ' disabled'}>${ui('left', 20)}Previous</button>` +
      `<button class="btn" data-v="next"${idx < total - 1 ? '' : ' disabled'}>Next${ui('right', 20)}</button>` +
      `<button class="btn" data-v="edit">Edit page</button>` +
      `<button class="btn main" data-v="close">Close</button></div>` +
      `<div class="vpage${big && mode === 'single' ? ' big' : ''}">${stageHTML}</div>`;
  };

  let swipeX = null;
  const onPointerDown = (e) => {
    if (e.target.closest('.vbar')) return;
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
    document.removeEventListener('keydown', onKey, true);
  };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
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
  document.addEventListener('keydown', onKey, true);
  v.classList.add('open');
  show();
  const f = v.querySelector('[data-v="next"]');
  if (f) f.focus({ preventScroll: true });
}

export function bindOverview(go) {
  goFn = go;
  $('#ovpane').addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    if (b.dataset.go === 'back') { closeOv(); app.hooks.render(); return; }
    if (b.dataset.go === 'look') { openViewer(0, 'single'); return; }
    if (b.dataset.go === 'wall') { openViewer(0, 'wall'); return; }
    go(+b.dataset.go);
  });
  $('#ovbtn').onclick = () => {
    if (inOv()) { closeOv(); app.hooks.render(); }
    else openOverview();
  };
}
