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
    save();
  };
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'back') return back();
    if (x === 'crop') return openCrop(id, () => openPicture(id, back));
    if (x === 'orig') {
      if (await restoreOriginal(id)) app.hooks.toast('The original picture is back');
      else app.hooks.toast('The original could not be brought back');
      return openPicture(id, back);
    }
    if (x === 'rm') {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Yes, remove it'; b.classList.add('danger'); return; }
      app.LIB = app.LIB.filter((z) => z.id !== id);
      save();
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

// Draws the turned picture, then cuts out the crop box, at the given scale.
function render(im, st, scale, type) {
  const W0 = im.naturalWidth;
  const H0 = im.naturalHeight;
  const side = st.rot % 180;
  const sw = (side ? H0 : W0) * scale;
  const sh = (side ? W0 : H0) * scale;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(st.w * sw));
  c.height = Math.max(1, Math.round(st.h * sh));
  const ctx = c.getContext('2d');
  ctx.translate(-st.x * sw + sw / 2, -st.y * sh + sh / 2);
  ctx.rotate(st.rot * Math.PI / 180);
  ctx.drawImage(im, -W0 * scale / 2, -H0 * scale / 2, W0 * scale, H0 * scale);
  return c.toDataURL(type, .92);
}

export async function openCrop(id, back) {
  const it = app.LIB.find((z) => z.id === id);
  const orig = await idbGet('orig:' + id);
  const base = orig || app.imgs[id] || await idbGet('img:' + id);
  const im = base && await loadImage(base);
  if (!it || !im) { app.hooks.toast('That picture could not be opened'); return back(); }
  const type = base.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
  let st = orig && it.edit ? { ...it.edit } : { rot: 0, x: 0, y: 0, w: 1, h: 1 };
  let ratio = 0;
  const box = $('#box');
  const shapes = [['0', 'Any shape'], ['1', 'Square'], ['1.3333', 'Wide'], ['0.75', 'Tall']];

  app.hooks.openDlg(
    `<h3>Crop or turn</h3>` +
    `<p style="margin:0">Drag the box to choose what shows. Drag a corner to make it bigger or smaller.</p>` +
    `<div class="cropwrap"><div class="cropstage"><img id="cimg" alt=""><div class="cbox" data-c="move"><i data-c="nw"></i><i data-c="ne"></i><i data-c="sw"></i><i data-c="se"></i></div></div></div>` +
    `<div class="grid2"><button class="btn" data-x="rl">${ui('rotL', 18)}Turn left</button><button class="btn" data-x="rr">${ui('rotR', 18)}Turn right</button></div>` +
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
  const dims = () => (st.rot % 180 ? [im.naturalHeight, im.naturalWidth] : [im.naturalWidth, im.naturalHeight]);
  const draw = () => {
    cb.style.left = st.x * 100 + '%';
    cb.style.top = st.y * 100 + '%';
    cb.style.width = st.w * 100 + '%';
    cb.style.height = st.h * 100 + '%';
  };
  const preview = () => {
    const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight));
    cimg.src = render(im, { rot: st.rot, x: 0, y: 0, w: 1, h: 1 }, k, 'image/jpeg');
    draw();
  };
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

  let drag = null;
  stage.onpointerdown = (e) => {
    const c = e.target.dataset.c;
    if (!c) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    drag = { c, o: { ...st }, r: stage.getBoundingClientRect(), sx: e.clientX, sy: e.clientY };
  };
  stage.onpointermove = (e) => {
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
  stage.onpointerup = stage.onpointercancel = () => { drag = null; };

  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'cancel') return back();
    if (x === 'rr') { st = { rot: (st.rot + 90) % 360, x: 1 - st.y - st.h, y: st.x, w: st.h, h: st.w }; return preview(); }
    if (x === 'rl') { st = { rot: (st.rot + 270) % 360, x: st.y, y: 1 - st.x - st.w, w: st.h, h: st.w }; return preview(); }
    if (x === 'shape' || x === 'whole') {
      ratio = x === 'whole' ? 0 : +b.dataset.v;
      if (x === 'whole') st = { ...st, x: 0, y: 0, w: 1, h: 1 };
      box.querySelectorAll('.cshape .btn').forEach((z) => z.classList.toggle('on', z.dataset.x === 'shape' && +z.dataset.v === ratio));
      fitShape();
      return draw();
    }
    if (x === 'ok') {
      const whole = !st.rot && st.x < .001 && st.y < .001 && st.w > .999 && st.h > .999;
      let ok;
      if (whole) ok = orig ? await restoreOriginal(id) : true;
      else ok = await editPicture(id, render(im, st, 1, type), st);
      if (!ok) return app.hooks.toast('This browser has no room to keep the change');
      app.hooks.toast(whole ? 'The whole picture is back' : 'Picture changed everywhere it is used');
      return back();
    }
  };
}
