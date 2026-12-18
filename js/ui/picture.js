import { $, esc } from '../core/util.js';
import { ui } from '../core/icons.js';
import { datedFields, takenText } from '../core/photo-meta.js';
import { app, src, tsrc } from '../state/store.js';
import { editPicture, ensureImg, restoreOriginal, save, usedOn } from '../state/persistence.js';
import { idbGet } from '../state/idb.js';

const MIN = 0.06;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function infoLine(it) {
  const when = it.taken ? `Taken ${takenText(it.taken)}` : 'This picture did not say when it was taken. Type the date if you know it.';
  return esc(when + (it.camera ? ` · ${it.camera}` : ''));
}

export async function openPicture(id, back) {
  const it = app.LIB.find((z) => z.id === id) || app.exampleLib.find((z) => z.id === id);
  if (!it) return back();
  await ensureImg(id);
  const hasOrig = !it.example && !!(await idbGet('orig:' + id));
  const used = usedOn(id, 1);
  const box = $('#box');

  app.hooks.openDlg(
    `<h3>${it.example ? esc(it.name) : 'About this picture'}</h3>` +
    `<div class="picv"><img src="${src(id) || tsrc(id)}" alt=""></div>` +
    (it.example
      ? '<p class="note" style="margin:0">This picture comes with the example calendar.</p>'
      : `<label class="fld"><span>Name</span><input type="text" id="pnm" value="${esc(it.name)}" autocomplete="off"></label>` +
        `<div class="grid2 pfl"><label class="fld"><span>Date taken</span><input type="date" id="pdt" value="${esc(it.taken || '')}"></label>` +
        `<label class="fld"><span>Where</span><input type="text" id="ppl" value="${esc(it.place || '')}" placeholder="Like Grandma's house" autocomplete="off"></label></div>` +
        `<p class="note" id="pinfo" style="margin:0">${infoLine(it)}</p>`) +
    `<p class="note" style="margin:0">${used.length ? 'Used on: ' + esc(used.join(', ')) : 'Not used yet'}</p>` +
    (it.example ? '' :
      `<div class="grid2"><button class="btn" data-x="crop">${ui('crop', 18)}Crop or turn</button>` +
      (hasOrig ? `<button class="btn" data-x="orig">${ui('reset', 18)}Back to original</button>` : '') +
      (used.length ? '' : `<button class="btn danger-soft" data-x="rm">${ui('trash', 18)}Remove from My pictures</button>`) + '</div>') +
    `<button class="btn main wide" data-x="back">Back to My pictures</button>`,
    { noAutoFocus: true }
  );
  box.classList.add('mid');

  box.onchange = null;
  box.oninput = (e) => {
    const t = e.target;
    if (t.id === 'pnm') it.name = t.value.trim() || 'Picture';
    else if (t.id === 'ppl') { if (t.value.trim()) it.place = t.value.trim(); else delete it.place; }
    else if (t.id === 'pdt') {
      delete it.taken;
      if (t.value) Object.assign(it, datedFields(t.value));
      else { delete it.takenMonth; delete it.takenYear; }
      $('#pinfo').innerHTML = infoLine(it);
    } else return;
    save('lib');
  };
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'back') return back();
    if (x === 'crop') return openCrop(id, () => openPicture(id, back));
    if (x === 'orig') {
      if (await restoreOriginal(id)) app.hooks.toast('The original picture is back');
      else app.hooks.toast('The original could not be brought back', { warn: true });
      return openPicture(id, back);
    }
    if (x === 'rm') {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Yes, remove it'; b.classList.add('danger'); return; }
      app.LIB = app.LIB.filter((z) => z.id !== id);
      save('lib');
      app.hooks.toast('Picture removed from My pictures');
      return back();
    }
  };
}

function loadImage(d) {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = d;
  });
}

const TILT = 20;
const ZMAX = 5;

// How much a w×h picture tilted by t degrees must grow to leave no empty corners in its own frame.
export function coverScale(w, h, t) {
  const a = Math.abs(t) * Math.PI / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return Math.max(cos + (h / w) * sin, cos + (w / h) * sin);
}

// Draws the turned and tilted picture, then cuts out the crop box, at the given scale.
function render(im, st, scale, c = document.createElement('canvas')) {
  const W0 = im.naturalWidth * scale;
  const H0 = im.naturalHeight * scale;
  const side = st.rot % 180;
  const sw = side ? H0 : W0;
  const sh = side ? W0 : H0;
  const tilt = st.tilt || 0;
  c.width = Math.max(1, Math.round(st.w * sw));
  c.height = Math.max(1, Math.round(st.h * sh));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(-st.x * sw + sw / 2, -st.y * sh + sh / 2);
  ctx.rotate((st.rot + tilt) * Math.PI / 180);
  const k = tilt ? coverScale(sw, sh, tilt) : 1;
  ctx.drawImage(im, -W0 * k / 2, -H0 * k / 2, W0 * k, H0 * k);
  return c;
}

export async function openCrop(id, back) {
  const it = app.LIB.find((z) => z.id === id);
  const orig = await idbGet('orig:' + id);
  const base = orig || app.imgs[id] || await idbGet('img:' + id);
  const im = base && await loadImage(base);
  if (!it || !im) { app.hooks.toast('That picture could not be opened', { warn: true }); return back(); }
  const type = base.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
  let st = orig && it.edit ? { tilt: 0, ...it.edit } : { rot: 0, tilt: 0, x: 0, y: 0, w: 1, h: 1 };
  let ratio = 0;
  const box = $('#box');
  const shapes = [['0', 'Any shape'], ['1', 'Square'], ['1.3333', 'Wide'], ['0.75', 'Tall']];

  app.hooks.openDlg(
    `<h3>Crop or turn</h3>` +
    `<p style="margin:0">Drag the box to move it, or a corner to resize it. Pinch or scroll on the picture to zoom. Twist with two fingers, or slide Straighten, to level it.</p>` +
    `<div class="cropwrap"><div class="cropstage"><canvas id="cimg"></canvas><div class="cbox" data-c="move"><i data-c="nw"></i><i data-c="ne"></i><i data-c="sw"></i><i data-c="se"></i></div></div></div>` +
    `<div class="row cturn"><button class="btn" data-x="zout" aria-label="Zoom out">${ui('zoomOut', 20)}</button>` +
    `<label class="tilt"><span>Zoom</span><input type="range" id="czoom" min="1" max="${ZMAX}" step="0.05" value="1" aria-label="Zoom"><b id="czoomv"></b></label>` +
    `<button class="btn" data-x="zin" aria-label="Zoom in">${ui('zoomIn', 20)}</button></div>` +
    `<div class="row cturn"><button class="btn" data-x="rl" aria-label="Turn left">${ui('rotL', 20)}</button>` +
    `<label class="tilt"><span>Straighten</span><input type="range" id="ctilt" min="-${TILT}" max="${TILT}" step="0.5" value="${st.tilt}" aria-label="Straighten"><b id="ctiltv"></b></label>` +
    `<button class="btn" data-x="rr" aria-label="Turn right">${ui('rotR', 20)}</button></div>` +
    `<div class="row cshape">${shapes.map(([v, l]) => `<button class="btn${v === '0' ? ' on' : ''}" data-x="shape" data-v="${v}">${l}</button>`).join('')}<button class="btn" data-x="whole">Whole</button></div>` +
    `<div class="grid2"><button class="btn" data-x="cancel">Cancel</button><button class="btn main" data-x="ok">${ui('check', 18)}Save</button></div>`,
    { noAutoFocus: true }
  );
  box.classList.add('mid');
  box.oninput = null;
  box.onchange = null;

  const stage = box.querySelector('.cropstage');
  const cb = box.querySelector('.cbox');
  const cimg = $('#cimg');
  const tiltIn = $('#ctilt');
  const zoomIn = $('#czoom');
  let gest = null;
  const dims = () => (st.rot % 180 ? [im.naturalHeight, im.naturalWidth] : [im.naturalWidth, im.naturalHeight]);
  // Zoom 1 is the biggest box of the current shape; zooming shrinks the box around a fixed point.
  const fullBox = () => { const a = st.w / st.h; return [Math.min(1, a), Math.min(1, 1 / a)]; };
  const zoomOf = () => fullBox()[0] / st.w;
  const draw = () => {
    cb.style.left = st.x * 100 + '%';
    cb.style.top = st.y * 100 + '%';
    cb.style.width = st.w * 100 + '%';
    cb.style.height = st.h * 100 + '%';
    const z = zoomOf();
    zoomIn.value = z;
    $('#czoomv').textContent = (Math.round(z * 10) / 10) + '×';
  };
  const zoomTo = (z, fx = st.x + st.w / 2, fy = st.y + st.h / 2) => {
    const [W1, H1] = fullBox();
    z = clamp(z, 1, ZMAX);
    const w = W1 / z;
    const h = H1 / z;
    if (w < MIN || h < MIN) return;
    const rx = clamp((fx - st.x) / st.w, 0, 1);
    const ry = clamp((fy - st.y) / st.h, 0, 1);
    st = { ...st, w, h, x: clamp(fx - rx * w, 0, 1 - w), y: clamp(fy - ry * h, 0, 1 - h) };
    draw();
  };
  const preview = () => {
    const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight));
    render(im, { ...st, x: 0, y: 0, w: 1, h: 1 }, k, cimg);
    tiltIn.value = st.tilt;
    $('#ctiltv').textContent = (st.tilt > 0 ? '+' : '') + st.tilt + '°';
    cb.classList.toggle('grid', !!st.tilt || gest?.mode === 'tilt');
    draw();
  };
  const setTilt = (t) => {
    st.tilt = Math.round(clamp(t, -TILT, TILT) * 2) / 2;
    preview();
  };
  tiltIn.oninput = () => setTilt(+tiltIn.value);
  zoomIn.oninput = () => zoomTo(+zoomIn.value);
  // Largest box of the chosen shape, centered where the box is now.
  const fitShape = () => {
    if (!ratio) return;
    const [W, H] = dims();
    const k = W / H / ratio;
    let w = Math.min(1, 1 / k);
    let h = w * k;
    const cx = st.x + st.w / 2;
    const cy = st.y + st.h / 2;
    st = { ...st, w, h, x: clamp(cx - w / 2, 0, 1 - w), y: clamp(cy - h / 2, 0, 1 - h) };
  };
  preview();

  const at = (x, y) => {
    const r = stage.getBoundingClientRect();
    return [(x - r.left) / r.width, (y - r.top) / r.height];
  };
  // A two-finger gesture zooms or straightens, whichever it clearly starts doing, never both.
  const gestStart = (x, y) => { drag = null; gest = { t: st.tilt, z: zoomOf(), f: at(x, y), mode: null }; };
  const gestMove = (rotation, scale) => {
    if (!gest.mode) {
      if (Math.abs(rotation) > 4) gest.mode = 'tilt';
      else if (Math.abs(Math.log(scale)) > 0.06) gest.mode = 'zoom';
      else return;
    }
    if (gest.mode === 'tilt') setTilt(gest.t + rotation);
    else zoomTo(gest.z * scale, ...gest.f);
  };
  const gestEnd = () => { gest = null; preview(); };

  const native = 'ongesturechange' in window;
  if (native) {
    stage.addEventListener('gesturestart', (e) => { e.preventDefault(); gestStart(e.clientX, e.clientY); });
    stage.addEventListener('gesturechange', (e) => { e.preventDefault(); if (gest) gestMove(e.rotation, e.scale); });
    stage.addEventListener('gestureend', (e) => { e.preventDefault(); gestEnd(); });
  }
  // A mouse wheel zooms toward the pointer; a trackpad pinch arrives as a wheel with ctrlKey.
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const dy = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
    zoomTo(zoomOf() * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.002)), ...at(e.clientX, e.clientY));
  }, { passive: false });

  const touches = new Map();
  const pair = () => {
    const [a, b] = [...touches.values()];
    return { ang: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, dist: Math.hypot(b.x - a.x, b.y - a.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };

  let drag = null;
  stage.onpointerdown = (e) => {
    if (e.pointerType === 'touch' && !native) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const p = pair();
        gestStart(p.mx, p.my);
        Object.assign(gest, { a: p.ang, d: p.dist });
        return;
      }
    }
    const c = e.target.dataset.c;
    if (!c || gest) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    drag = { c, o: { ...st }, r: stage.getBoundingClientRect(), sx: e.clientX, sy: e.clientY };
  };
  stage.onpointermove = (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gest && touches.size === 2) {
      const p = pair();
      return gestMove(p.ang - gest.a, p.dist / gest.d);
    }
    if (!drag) return;
    const { c, o, r } = drag;
    if (c === 'move') {
      st.x = clamp(o.x + (e.clientX - drag.sx) / r.width, 0, 1 - o.w);
      st.y = clamp(o.y + (e.clientY - drag.sy) / r.height, 0, 1 - o.h);
      return draw();
    }
    const left = c.includes('w');
    const up = c.includes('n');
    const ax = left ? o.x + o.w : o.x;
    const ay = up ? o.y + o.h : o.y;
    const px = clamp((e.clientX - r.left) / r.width, 0, 1);
    const py = clamp((e.clientY - r.top) / r.height, 0, 1);
    let w = Math.max(MIN, Math.abs(px - ax));
    let h = Math.max(MIN, Math.abs(py - ay));
    const [W, H] = dims();
    if (ratio) h = w * W / H / ratio;
    const maxW = left ? ax : 1 - ax;
    const maxH = up ? ay : 1 - ay;
    if (w > maxW) { if (ratio) h *= maxW / w; w = maxW; }
    if (h > maxH) { if (ratio) w *= maxH / h; h = maxH; }
    st = { ...st, w, h, x: left ? ax - w : ax, y: up ? ay - h : ay };
    draw();
  };
  stage.onpointerup = stage.onpointercancel = (e) => {
    touches.delete(e.pointerId);
    if (gest && touches.size < 2 && !native) gestEnd();
    drag = null;
  };

  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'cancel') return back();
    if (x === 'zin' || x === 'zout') return zoomTo(zoomOf() * (x === 'zin' ? 1.25 : 0.8));
    if (x === 'rr') { st = { ...st, rot: (st.rot + 90) % 360, x: 1 - st.y - st.h, y: st.x, w: st.h, h: st.w }; return preview(); }
    if (x === 'rl') { st = { ...st, rot: (st.rot + 270) % 360, x: st.y, y: 1 - st.x - st.w, w: st.h, h: st.w }; return preview(); }
    if (x === 'shape' || x === 'whole') {
      ratio = x === 'whole' ? 0 : +b.dataset.v;
      if (x === 'whole') st = { ...st, x: 0, y: 0, w: 1, h: 1 };
      box.querySelectorAll('.cshape .btn').forEach((z) => z.classList.toggle('on', z.dataset.x === 'shape' && +z.dataset.v === ratio));
      fitShape();
      return draw();
    }
    if (x === 'ok') {
      const whole = !st.rot && !st.tilt && st.x < .001 && st.y < .001 && st.w > .999 && st.h > .999;
      let ok;
      if (whole) ok = orig ? await restoreOriginal(id) : true;
      else ok = await editPicture(id, render(im, st, 1).toDataURL(type, .92), st);
      if (!ok) return app.hooks.toast('This browser has no room to keep the change', { warn: true });
      app.hooks.toast(whole ? 'The whole picture is back' : 'Picture changed everywhere it is used');
      return back();
    }
  };
}
