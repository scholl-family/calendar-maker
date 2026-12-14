import { $, FREE, MN } from '../core/util.js';
import { ui } from '../core/icons.js';
import { app, PAGES, STN, pageState } from '../state/store.js';
import { warm } from '../render/compose.js';

export const inOv = () => document.body.classList.contains('ovmode');

export function closeOv() {
  document.body.classList.remove('ovmode');
  $('#ovbtn').setAttribute('aria-pressed', 'false');
  $('#ovpane').innerHTML = '';
}

export async function openOverview() {
  const busy = $('#busy');
  $('#busyt').textContent = 'Getting all the pages…';
  $('#busyb').style.width = '0';
  busy.classList.add('open');
  await warm();

  const keep = { cur: app.S.cur, sel: app.sel };
  const parts = [];
  app.sel = null;
  app.skipSide = true;
  app.readonlyRender = true;

  const cloneSheet = (q) => {
    const c = $(q).cloneNode(true);
    c.removeAttribute('id');
    c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    c.querySelectorAll('[contenteditable]').forEach((x) => x.removeAttribute('contenteditable'));
    c.querySelectorAll('.grip,.rsz').forEach((x) => x.remove());
    return `<span class="ovw">${c.outerHTML}</span>`;
  };

  try {
    for (const i of PAGES()) {
      app.S.cur = i;
      app.hooks.render(1);
      parts.push([i, cloneSheet('#top') + (FREE(i) ? '' : cloneSheet('#bot'))]);
    }
  } finally {
    app.readonlyRender = false;
    app.S.cur = keep.cur;
    app.sel = keep.sel;
    app.skipSide = false;
    app.hooks.render(1);
    busy.classList.remove('open');
  }

  const n = PAGES().filter((i) => pageState(i) === 'done').length;
  $('#ovpane').innerHTML =
    `<div class="ovhead"><h2>All pages</h2><span class="stt st-${n === PAGES().length ? 'done' : 'part'}">${n} of ${PAGES().length} sections finished</span><span class="grow"></span><button class="btn" data-go="back">${ui('left', 22)}Back to ${MN(app.S.cur)}</button></div>` +
    `<p style="margin:0;font-size:18px;color:var(--muted)">Your whole calendar in the order it prints. Click a page to work on it.</p>` +
    `<div class="ov">${parts.map(([i, html]) => `<button class="ovi" data-go="${i}">${html}<b>${MN(i)}</b><small class="st-${pageState(i)}">${STN[pageState(i)]}</small></button>`).join('')}</div>`;
  document.body.classList.add('ovmode');
  $('#ovbtn').setAttribute('aria-pressed', 'true');
  $('#stage').scrollTop = 0;
  app.hooks.renderSide();
}

export function bindOverview(go) {
  $('#ovpane').addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    if (b.dataset.go === 'back') { closeOv(); app.hooks.render(); return; }
    go(+b.dataset.go);
  });
  $('#ovbtn').onclick = () => {
    if (inOv()) { closeOv(); app.hooks.render(); }
    else openOverview();
  };
}
