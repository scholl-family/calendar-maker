import { $ } from '../core/util.js';
import { app } from '../state/store.js';

const STEPS = [1.25, 1.5, 1.8, 2.2];

export function scale() {
  return parseFloat(getComputedStyle($('#stage')).getPropertyValue('--s')) || 1;
}

export function setZoom(mult) {
  app.ZOOM = mult && mult > 1.02 ? Math.min(STEPS[STEPS.length - 1], Math.max(1.05, mult)) : null;
  fit();
}

// The scale at which one whole page fits the room left in the stage.
export function wholePage() {
  const stage = $('#stage');
  const bar = $('#stagebar');
  const back = $('#backbar');
  const cs = getComputedStyle(stage);
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const gap = parseFloat(cs.rowGap) || 0;
  const used = (bar ? bar.offsetHeight + gap : 0) + (back && back.childElementCount ? back.offsetHeight + gap : 0);
  const w = (stage.clientWidth - padX - 4) / 1100;
  const stacked = window.innerWidth <= 1024;
  if (stacked) return Math.max(.25, Math.min(1.25, w));
  const h = (stage.clientHeight - padY - used - 4) / 850;
  return Math.max(.2, Math.min(1.25, app.PV === 'both' ? w : Math.min(w, h)));
}

export function fit() {
  const stage = $('#stage');
  if (!stage || !$('#stagebar') || document.body.classList.contains('covergen')) return;
  const f = wholePage();
  const z = app.ZOOM ? f * app.ZOOM : f;
  const inv = Math.max(1, Math.min(2.6, 1 / z));
  stage.style.setProperty('--s', z.toFixed(4));
  stage.style.setProperty('--inv-s', inv.toFixed(4));
  document.body.classList.toggle('zoomed', z > f + .002);
  const zf = $('#zfit');
  if (zf) zf.setAttribute('aria-pressed', String(!app.ZOOM));
  const zo = $('#zout');
  if (zo) zo.disabled = !app.ZOOM;
  const zi = $('#zin');
  if (zi) zi.disabled = (app.ZOOM || 1) >= STEPS[STEPS.length - 1];
}

function keepSelInView() {
  requestAnimationFrame(() => {
    const el = document.querySelector('.sheet .sel');
    if (el) el.scrollIntoView({ block: 'center', inline: 'center' });
  });
}

export function setPV(v) {
  app.PV = v;
  document.body.dataset.pv = v;
  document.querySelectorAll('[data-pv]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pv === v)));
  const stage = $('#stage');
  if (stage) stage.scrollTop = 0;
  fit();
}

export function setFullscreen(on) {
  const d = document;
  if (on && d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {});
  else if (!on && d.fullscreenElement && d.exitFullscreen) d.exitFullscreen().catch(() => {});
}

export function bindPanels() {
  $('#zin').onclick = () => {
    const c = app.ZOOM || 1;
    app.ZOOM = STEPS.find((z) => z > c + .01) || STEPS[STEPS.length - 1];
    fit();
    keepSelInView();
  };
  $('#zout').onclick = () => {
    const c = app.ZOOM || 1;
    const n = [...STEPS].reverse().find((z) => z < c - .01);
    app.ZOOM = n || null;
    fit();
    keepSelInView();
  };
  $('#zfit').onclick = () => { app.ZOOM = null; fit(); };
  $('#pview').onclick = (e) => {
    const b = e.target.closest('[data-pv]');
    if (!b || b.dataset.pv === app.PV) return;
    app.sel = null;
    app.cropMode = false;
    setPV(b.dataset.pv);
    app.hooks.render();
  };
  const tt = $('#toolstog');
  if (tt) {
    tt.onclick = () => {
      const hidden = document.body.classList.toggle('tools-hidden');
      tt.setAttribute('aria-expanded', String(!hidden));
      tt.textContent = hidden ? 'Show tools' : 'Hide tools';
      fit();
    };
  }
  const fs = $('#fsbtn');
  if (fs) {
    fs.onclick = () => setFullscreen(!document.fullscreenElement);
    document.addEventListener('fullscreenchange', () => {
      fs.querySelector('span').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
    });
  }
  const ro = new ResizeObserver(fit);
  ro.observe($('#stage'));
  const bb = $('#backbar');
  if (bb) new MutationObserver(fit).observe(bb, { childList: true });
  setPV(app.PV === 'bot' ? 'bot' : 'top');
}
