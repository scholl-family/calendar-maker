import { $ } from '../core/util.js';
import { app } from '../state/store.js';

const ZS = [.4, .5, .65, .8, 1, 1.25, 1.5, 2];

export function scale() {
  return parseFloat(getComputedStyle($('#stage')).getPropertyValue('--s')) || 1;
}

export function fit() {
  const stage = $('#stage');
  if (!stage) return;
  const w = stage.clientWidth - 36;
  const f = Math.min(1, w / 1100);
  const z = app.ZOOM || f;
  stage.style.setProperty('--s', z.toFixed(4));
  document.body.classList.toggle('zoomed', z > f + .002);
  $('#zlab').textContent = Math.round(z * 100) + '%';
  $('#zfit').disabled = !app.ZOOM;
  $('#z100').disabled = Math.abs(z - 1) < .002;
}

export function setPanel(which, open) {
  const cls = which === 'strip' ? 'strip-shut' : 'side-shut';
  const btn = $(which === 'strip' ? '#togstrip' : '#togside');
  document.body.classList.toggle(cls, !open);
  if (btn) btn.setAttribute('aria-pressed', String(!!open));
  setTimeout(fit, 0);
}

export function setPV(v) {
  app.PV = v;
  document.body.dataset.pv = v;
  document.querySelectorAll('[data-pv]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pv === v));
  const stage = $('#stage');
  if (stage) stage.scrollTop = 0;
  if (app.S && !app.skipSide && !app.sel && !app.hooks.inOv()) app.hooks.renderSide();
}

export function bindPanels() {
  $('#zin').onclick = () => { const c = scale(); app.ZOOM = ZS.find((z) => z > c + .01) || 2; fit(); };
  $('#zout').onclick = () => { const c = scale(); app.ZOOM = [...ZS].reverse().find((z) => z < c - .01) || .4; fit(); };
  $('#zfit').onclick = () => { app.ZOOM = null; fit(); };
  $('#z100').onclick = () => { app.ZOOM = 1; fit(); };
  $('#pview').onclick = (e) => { const b = e.target.closest('[data-pv]'); if (b) setPV(b.dataset.pv); };
  $('#togstrip').onclick = () => setPanel('strip', document.body.classList.contains('strip-shut'));
  $('#togside').onclick = () => setPanel('side', document.body.classList.contains('side-shut'));
  const ro = new ResizeObserver(fit);
  ro.observe($('#stage'));
  setPV('both');
}
