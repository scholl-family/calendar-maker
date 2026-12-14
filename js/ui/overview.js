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
    `<button class="btn" data-go="look">${ui('pages', 22)}Look over every page</button>` +
    `<button class="btn" data-go="back">${ui('left', 22)}Back to ${MN(app.S.cur)}</button></div>` +
    `<p style="margin:0;font-size:18px;color:var(--muted)">Your whole calendar in the order it prints. Click a page to work on it.</p>` +
    `<div class="ov">${[...byPage].map(([i, html]) => {
      const st = pageState(i);
      return `<button class="ovi" data-go="${i}">${html}<b>${MN(i)}</b><small class="st-${st}">${st === 'done' ? '✓ ' : ''}${STN[st]}</small></button>`;
    }).join('')}</div>`;
  document.body.classList.add('ovmode');
  $('#ovbtn').setAttribute('aria-pressed', 'true');
  $('#stage').scrollTop = 0;
  app.hooks.renderSide();
}

// One page at a time, as large as the screen allows, to proofread before printing.
export async function openViewer(start = 0) {
  const sheets = await drawAll('Getting the pages ready…');
  const v = $('#viewer');
  let k = Math.max(0, Math.min(sheets.length - 1, start));
  const label = (s) => FREE(s.i) ? MN(s.i) : `${MN(s.i)}: ${s.which === 'top' ? 'picture page' : 'calendar page'}`;
  const show = () => {
    const s = sheets[k];
    const sc = Math.min((window.innerWidth - 48) / 1100, (window.innerHeight - 120) / 850);
    v.innerHTML =
      `<div class="vbar"><b>${label(s)}</b><span class="vcount">Page ${k + 1} of ${sheets.length}</span><span class="grow"></span>` +
      `<button class="btn" data-v="prev"${k ? '' : ' disabled'}>${ui('left', 22)}Previous page</button>` +
      `<button class="btn" data-v="next"${k < sheets.length - 1 ? '' : ' disabled'}>Next page${ui('right', 22)}</button>` +
      `<button class="btn" data-v="edit">Change this page</button>` +
      `<button class="btn main" data-v="close">Close</button></div>` +
      `<div class="vpage"><span class="ovw" style="--s:${sc.toFixed(4)}">${s.html}</span></div>`;
  };
  const close = () => {
    v.classList.remove('open');
    v.innerHTML = '';
    v.onclick = null;
    document.removeEventListener('keydown', onKey, true);
  };
  const onKey = (e) => {
    if (e.key === 'ArrowRight' && k < sheets.length - 1) { k++; show(); }
    else if (e.key === 'ArrowLeft' && k) { k--; show(); }
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
  };
  v.onclick = (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    if (b.dataset.v === 'prev' && k) { k--; show(); }
    if (b.dataset.v === 'next' && k < sheets.length - 1) { k++; show(); }
    if (b.dataset.v === 'close') close();
    if (b.dataset.v === 'edit') {
      const s = sheets[k];
      close();
      setPV(s.which);
      goFn(s.i);
    }
  };
  document.addEventListener('keydown', onKey, true);
  v.classList.add('open');
  show();
  const f = v.querySelector('[data-v="next"]');
  if (f) f.focus();
}

export function bindOverview(go) {
  goFn = go;
  $('#ovpane').addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    if (b.dataset.go === 'back') { closeOv(); app.hooks.render(); return; }
    if (b.dataset.go === 'look') { openViewer(0); return; }
    go(+b.dataset.go);
  });
  $('#ovbtn').onclick = () => {
    if (inOv()) { closeOv(); app.hooks.render(); }
    else openOverview();
  };
}
