import { $ } from '../core/util.js';
import { TILT_MAX } from '../core/steps.js';
import { isCollage, moveWords, swapPictures } from '../state/collage.js';
import { app, M, lay, replacePicture, src } from '../state/store.js';
import { btns, change, snap } from '../state/history.js';
import { loadImg, save } from '../state/persistence.js';
import { TH, TW, compose, needImg, topBg } from '../render/compose.js';
import { gripInner, gripTop, keepIn } from '../render/sheet.js';
import { selectStrip } from './strip.js';
import { scale, setZoom } from './panels.js';

export function clearGuides() {
  document.querySelectorAll('.guide').forEach((x) => x.remove());
}

export function showGuides(par, g) {
  par.querySelectorAll('.guide').forEach((x) => x.remove());
  g.forEach(([t, c]) => {
    par.insertAdjacentHTML('beforeend', `<i class="guide ${t}" style="${t === 'v' ? 'left' : 'top'}:${c}px"></i>`);
  });
}

export function snapTo(el, s, others, PW, PH) {
  const best = (pos, size, cands) => {
    let b = null;
    for (const c of cands) {
      for (const o of [0, size / 2, size]) {
        const d = c - (pos + o);
        if (Math.abs(d) < 7 && (!b || Math.abs(d) < Math.abs(b.d))) b = { d, c };
      }
    }
    return b;
  };
  const xs = [0, PW / 2, PW];
  const ys = [0, PH / 2, PH];
  others.forEach((o) => {
    xs.push(o.x, o.x + o.w / 2, o.x + o.w);
    ys.push(o.y, o.y + o.h / 2, o.y + o.h);
  });
  const g = [];
  const bx = best(s.x, s.w, xs);
  const by = best(s.y, s.h, ys);
  if (bx) { s.x = Math.round(s.x + bx.d); g.push(['v', bx.c]); }
  if (by) { s.y = Math.round(s.y + by.d); g.push(['h', by.c]); }
  showGuides(el.parentElement, g);
}

export function focusText() {
  setTimeout(() => {
    const el = document.querySelector('.tbox.sel');
    if (!el) return;
    el.focus();
    const r = document.createRange();
    r.selectNodeContents(el);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  }, 30);
}

export function dropOn(el, cb, max) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.style.filter = 'brightness(1.1)'; });
  el.addEventListener('dragleave', () => { el.style.filter = ''; });
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    el.style.filter = '';
    const f = e.dataTransfer.files[0];
    if (f) loadImg(f, cb, max);
  });
}

export function dpPos(key, el) {
  const m = M();
  const a = key.split(':');
  let o;
  if (a[0] === 'f') {
    m.fpos = m.fpos || {};
    o = m.fpos[a[1]] || (m.fpos[a[1]] = {});
  } else {
    o = (m.days[a[1]] || [])[+a[2]];
  }
  if (o && o.x == null) {
    o.x = parseFloat(el.style.left);
    o.y = parseFloat(el.style.top);
    o.w = parseFloat(el.style.width);
    o.h = parseFloat(el.style.height);
  }
  return o;
}

export function bindDayPics() {
  document.querySelectorAll('.dp').forEach((el) => {
    el.addEventListener('click', (e) => e.stopPropagation());
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const key = el.dataset.pk;
      const rs = e.target.tagName === 'I';
      const before = JSON.stringify(app.S);
      const o = dpPos(key, el);
      if (!o) return;
      const cell = el.parentElement;
      const cw = cell.clientWidth;
      const ch = cell.clientHeight;
      const k = scale();
      const sx = e.clientX, sy = e.clientY;
      const O = { ...o };
      let moved = false;
      el.setPointerCapture(e.pointerId);

      const mv = (ev) => {
        const dx = (ev.clientX - sx) / k;
        const dy = (ev.clientY - sy) / k;
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 12) return;
        moved = true;
        if (rs) {
          o.w = Math.round(Math.max(14, Math.min(cw - o.x, O.w + dx)));
          o.h = Math.round(Math.max(14, Math.min(ch - o.y, O.h + dy)));
        } else {
          o.x = Math.round(Math.max(-o.w / 2, Math.min(cw - o.w / 2, O.x + dx)));
          o.y = Math.round(Math.max(-o.h / 2, Math.min(ch - o.h / 2, O.y + dy)));
        }
        el.style.left = o.x + 'px';
        el.style.top = o.y + 'px';
        el.style.width = o.w + 'px';
        el.style.height = o.h + 'px';
      };

      const up = () => {
        el.removeEventListener('pointermove', mv);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        if (moved) { app.hist.push(before); app.fut = []; save(); }
        app.sel = { k: 'dp', key };
        app.hooks.render();
      };
      el.addEventListener('pointermove', mv);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  });
}

function startTextDrag(handle, t, el, e) {
  e.preventDefault();
  const k = scale();
  const sx = e.clientX, sy = e.clientY;
  const ox = t.x, oy = t.y;
  const before = JSON.stringify(app.S);
  let moved = false;
  const g = document.querySelector(`.grip[data-g="${t.id}"]`);
  handle.setPointerCapture(e.pointerId);

  const mv = (ev) => {
    const dx = (ev.clientX - sx) / k;
    const dy = (ev.clientY - sy) / k;
    if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
    moved = true;
    t.x = Math.round(Math.min(1060, Math.max(-200, ox + dx)));
    t.y = Math.round(Math.min(820, Math.max(0, oy + dy)));
    const w = el.offsetWidth;
    const c = t.on === 'bot' && $('#coll') ? $('#coll').offsetLeft + $('#coll').offsetWidth / 2 : 550;
    const gs = [];
    if (Math.abs(t.x + w / 2 - c) < 8) {
      t.x = Math.round(c - w / 2);
      gs.push(['v', c]);
    }
    showGuides(el.parentElement, gs);
    el.style.left = t.x + 'px';
    el.style.top = t.y + 'px';
    if (g) {
      g.style.left = t.x + 'px';
      g.style.top = gripTop(t, el) + 'px';
    }
  };

  const up = () => {
    clearGuides();
    keepIn(el, t);
    handle.removeEventListener('pointermove', mv);
    handle.removeEventListener('pointerup', up);
    handle.removeEventListener('pointercancel', up);
    if (moved) { app.hist.push(before); app.fut = []; save(); btns(); }
  };
  handle.addEventListener('pointermove', mv);
  handle.addEventListener('pointerup', up);
  handle.addEventListener('pointercancel', up);
  return () => moved;
}

export function bindGrips() {
  document.querySelectorAll('.grip').forEach((g) => {
    if (g.dataset.b) return;
    g.dataset.b = 1;
    g.addEventListener('pointerdown', (e) => {
      const t = M().texts.find((x) => x.id === g.dataset.g);
      const el = document.querySelector(`.tbox[data-t="${t.id}"]`);
      if (t && el) startTextDrag(g, t, el, e);
    });
  });
}

// A small twist tilts the photo frame; past TURN degrees it becomes a quarter turn of the picture.
const TURN = 60;

function twistResult(tilt0, rot0, d) {
  if (Math.abs(d) >= TURN) {
    const r = (((rot0 || 0) + (d > 0 ? 90 : 270)) % 360);
    return { tilt: tilt0 || 0, rot90: r };
  }
  let t = Math.round(Math.max(-TILT_MAX, Math.min(TILT_MAX, (tilt0 || 0) + d)) * 2) / 2;
  if (Math.abs(t) < 2) t = 0;
  return { tilt: t, rot90: rot0 || 0 };
}

// Touches on the stage, shared with the photo drag so a second finger stops it.
const pts = new Map();
let pairs = 0;

// Two fingers on the stage: twist a selected photo, zoom a photo being cropped, or zoom the page.
let pinchBound = false;
function bindPinch() {
  if (pinchBound) return;
  const stage = $('#stage');
  if (!stage) return;
  pinchBound = true;
  let startDist = 0;
  let startAng = 0;
  let startZoom = 1;
  let mode = null;
  let snapped = false;
  let tw = null;

  const dist2 = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const ang2 = () => {
    const [a, b] = [...pts.values()];
    return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  };

  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY, s: e.target.closest?.('.slot')?.dataset.s });
    if (pts.size === 2) {
      pairs++;
      startDist = dist2();
      startAng = ang2();
      snapped = false;
      tw = null;
      const m = M();
      const si = app.sel?.k === 'slot' ? app.sel.i : -1;
      const onSel = [...pts.values()].some((p) => p.s !== undefined && +p.s === si);
      if (!app.cropMode && onSel && m.slots[si]?.img) {
        const s = m.slots[si];
        mode = 'pending';
        tw = { i: si, tilt: s.tilt || 0, rot: s.rot90 || 0, d: 0 };
        startZoom = app.ZOOM || 1;
      } else if (app.cropMode && app.sel?.k === 'slot' && m.slots[app.sel.i]) {
        mode = 'slot';
        startZoom = m.slots[app.sel.i].zoom || 1;
      } else if (app.cropMode && app.sel?.k === 'top' && m.top) {
        mode = 'top';
        startZoom = m.tz || 1;
      } else {
        mode = 'page';
        startZoom = app.ZOOM || 1;
      }
    }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { ...pts.get(e.pointerId), x: e.clientX, y: e.clientY });
    if (pts.size !== 2 || !startDist) return;
    const ratio = dist2() / startDist;
    if (mode === 'pending') {
      const d = ((ang2() - startAng + 540) % 360) - 180;
      if (Math.abs(d) > 6) mode = 'twist';
      else if (Math.abs(Math.log(ratio)) > 0.08) mode = 'page';
      else return;
    }
    if (mode === 'twist') {
      tw.d = ((ang2() - startAng + 540) % 360) - 180;
      const el = document.querySelector(`.slot[data-s="${tw.i}"]`);
      if (el) el.style.transform = `rotate(${tw.tilt + tw.d}deg)`;
    } else if (mode === 'page') {
      setZoom(startZoom * ratio);
    } else if (mode === 'slot') {
      const s = M().slots[app.sel?.i];
      if (!s) return;
      if (!snapped) { snap(); snapped = true; }
      s.zoom = Math.max(1, Math.min(5, +(startZoom * ratio).toFixed(3)));
      const el = document.querySelector(`.slot[data-s="${app.sel.i}"]`);
      const u = compose(s);
      if (el && u) el.style.backgroundImage = `url('${u}')`;
    } else if (mode === 'top') {
      const m = M();
      if (!snapped) { snap(); snapped = true; }
      m.tz = Math.max(1, Math.min(5, +(startZoom * ratio).toFixed(3)));
      const tp = $('#tp');
      const u = src(m.top);
      if (tp && u) tp.style.cssText = `background-image:url('${u}');${topBg(m, u)}outline:4px solid var(--focus)`;
    }
  });

  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size < 2 && mode === 'twist' && tw) {
      const s = M().slots[tw.i];
      const r = twistResult(tw.tilt, tw.rot, tw.d);
      tw = null;
      mode = null;
      if (s) change(() => {
        if (r.tilt) s.tilt = r.tilt; else delete s.tilt;
        if (r.rot90) s.rot90 = r.rot90; else delete s.rot90;
      }, true);
      return;
    }
    if (pts.size < 2 && snapped) {
      snapped = false;
      save();
      btns();
    }
    if (pts.size < 2) mode = null;
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
}

export function createSheetBinder({ pickFile, openDay }) {
  return function bindSheet() {
    bindPinch();
    const m = M();

    // Floating quick-action bar clicks forward to sidebar actions.
    document.querySelectorAll('.qbar').forEach((bar) => {
      bar.addEventListener('pointerdown', (e) => e.stopPropagation());
      bar.addEventListener('click', (e) => {
        e.stopPropagation();
        const b = e.target.closest('[data-qa]');
        if (!b) return;
        const target = document.querySelector(`#side [data-a="${b.dataset.qa}"]`);
        if (target) target.click();
      });
    });

    // Floating birthday list box
    const fl = $('#flist');
    if (fl && m.lbox) {
      fl.addEventListener('click', (e) => e.stopPropagation());
      fl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const k = scale();
        const sx = e.clientX, sy = e.clientY;
        const ox = m.lbox.x, oy = m.lbox.y;
        let moved = false;
        fl.setPointerCapture(e.pointerId);
        const mv = (ev) => {
          if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
          if (!moved) { snap(); moved = true; }
          m.lbox.x = Math.round(Math.max(0, Math.min(1100 - m.lbox.w, ox + (ev.clientX - sx) / k)));
          m.lbox.y = Math.round(Math.max(0, Math.min(820, oy + (ev.clientY - sy) / k)));
          fl.style.left = m.lbox.x + 'px';
          fl.style.top = m.lbox.y + 'px';
        };
        const up = () => {
          fl.removeEventListener('pointermove', mv);
          fl.removeEventListener('pointerup', up);
          fl.removeEventListener('pointercancel', up);
          if (moved) save();
          app.sel = { k: 'lists' };
          app.hooks.render(1);
        };
        fl.addEventListener('pointermove', mv);
        fl.addEventListener('pointerup', up);
        fl.addEventListener('pointercancel', up);
      });
    }

    document.querySelectorAll('#bot .lists:not(.flist)').forEach((l) => {
      if (l.textContent.trim()) {
        l.addEventListener('click', (e) => {
          e.stopPropagation();
          app.sel = { k: 'lists' };
          app.hooks.render(1);
        });
      } else if (l.dataset.run) {
        l.addEventListener('click', (e) => {
          e.stopPropagation();
          selectStrip(0);
        });
      }
    });

    // Top big picture
    const tp = $('#tp');
    if (tp) {
      tp.addEventListener('click', () => {
        if (!m.top) pickFile((id) => change(() => { m.top = id; app.sel = { k: 'top' }; }));
        else if (!(app.sel && app.sel.k === 'top')) { app.sel = { k: 'top' }; app.hooks.render(); }
      });
      tp.addEventListener('dblclick', () => {
        if (!m.top) return;
        app.sel = { k: 'top' };
        app.cropMode = !app.cropMode;
        app.hooks.render();
      });
      dropOn(tp, (id) => change(() => { m.top = id; delete m.tz; delete m.tpx; delete m.tpy; }));
      if (m.top && app.cropMode && app.sel && app.sel.k === 'top') {
        tp.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          const u = src(m.top);
          const im = needImg(u);
          if (!im) return;
          const k = scale();
          const sx = e.clientX, sy = e.clientY;
          const sc = Math.max(TW / im.naturalWidth, TH / im.naturalHeight) * (m.tz || 1);
          const span = [im.naturalWidth * sc - TW, im.naturalHeight * sc - TH];
          const o = { px: m.tpx ?? .5, py: m.tpy ?? .5 };
          const before = JSON.stringify(app.S);
          let moved = false;
          tp.setPointerCapture(e.pointerId);
          const mv = (ev) => {
            const dx = (ev.clientX - sx) / k;
            const dy = (ev.clientY - sy) / k;
            if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
            moved = true;
            if (span[0] > 1) m.tpx = Math.min(1, Math.max(0, o.px - dx / span[0]));
            if (span[1] > 1) m.tpy = Math.min(1, Math.max(0, o.py - dy / span[1]));
            if (m.tpx == null) m.tpx = .5;
            tp.style.cssText = `background-image:url('${u}');${topBg(m, u)}outline:4px solid var(--focus)`;
          };
          const up = () => {
            tp.removeEventListener('pointermove', mv);
            tp.removeEventListener('pointerup', up);
            tp.removeEventListener('pointercancel', up);
            if (moved) {
              app.hist.push(before);
              if (app.hist.length > 150) app.hist.shift();
              app.fut = [];
              btns();
              save();
            }
          };
          tp.addEventListener('pointermove', mv);
          tp.addEventListener('pointerup', up);
          tp.addEventListener('pointercancel', up);
        });
      }
    }

    // Top caption band
    const cap = $('#cap');
    let cb = null;
    if (cap) {
      cap.addEventListener('focus', () => {
        cb = JSON.stringify(app.S);
        if (cap.textContent.startsWith('Click here')) {
          const r = document.createRange();
          r.selectNodeContents(cap);
          getSelection().removeAllRanges();
          getSelection().addRange(r);
        }
      });
      cap.addEventListener('input', () => { m.cap = cap.textContent; save(); });
      cap.addEventListener('blur', () => {
        if (cb && cb !== JSON.stringify(app.S)) { app.hist.push(cb); app.fut = []; btns(); }
      });
    }

    // Text boxes: clear other selections on select; on touch, 1st tap selects & allows dragging anywhere, 2nd tap edits.
    document.querySelectorAll('.sheet .tbox').forEach((el) => {
      const t = m.texts.find((x) => x.id === el.dataset.t);
      let before = null;
      const selectBox = () => {
        app.sel = { k: 'text', id: t.id };
        document.querySelectorAll('.sheet .sel').forEach((x) => x.classList.remove('sel'));
        document.querySelectorAll('.grip,.qbar').forEach((x) => x.remove());
        el.classList.add('sel');
        if (!t.lock) {
          el.insertAdjacentHTML('afterend', `<div class="grip on" data-g="${t.id}" style="left:${t.x}px;top:${gripTop(t, el)}px">${gripInner}</div>`);
        }
        bindGrips();
        app.hooks.renderSide();
      };
      el.addEventListener('pointerdown', (e) => {
        // Stacked letters can't take focus, so a mouse selects and drags them here too.
        if (e.pointerType !== 'touch' && (!t.vert || e.button !== 0)) return;
        const alreadySel = app.sel && app.sel.k === 'text' && app.sel.id === t.id;
        if (!alreadySel) {
          e.preventDefault();
          selectBox();
          if (t.vert && !t.lock && e.pointerType !== 'touch') startTextDrag(el, t, el, e);
          return;
        }
        if (!t.lock && document.activeElement !== el) {
          const wasMoved = startTextDrag(el, t, el, e);
          const onUp = () => {
            el.removeEventListener('pointerup', onUp);
            if (!wasMoved() && !t.vert) el.focus();
          };
          el.addEventListener('pointerup', onUp);
        }
      });
      el.addEventListener('focus', () => {
        before = JSON.stringify(app.S);
        if (!(app.sel && app.sel.k === 'text' && app.sel.id === t.id)) {
          selectBox();
        }
      });
      el.addEventListener('input', () => { t.text = el.innerText; keepIn(el, t); save(); });
      el.addEventListener('blur', () => {
        if (before && before !== JSON.stringify(app.S)) { app.hist.push(before); app.fut = []; btns(); }
        before = null;
      });
    });

    bindGrips();
    bindDayPics();

    // Photo slots
    document.querySelectorAll('.sheet .slot').forEach((el) => {
      const i = +el.dataset.s;
      const s = m.slots[i];
      dropOn(el, (id) => change(() => { replacePicture(s, id); app.sel = { k: 'slot', i }; }), 900);
      el.addEventListener('dblclick', (e) => {
        if (!s.img || e.target.classList.contains('rsz')) return;
        e.stopPropagation();
        app.sel = { k: 'slot', i };
        app.cropMode = !app.cropMode;
        app.hooks.render();
      });
      el.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch' && pts.size) return;
        const rs = e.target.classList.contains('rsz');
        e.preventDefault();
        const k = scale();
        const sx = e.clientX, sy = e.clientY;
        const o = { x: s.x, y: s.y, w: s.w, h: s.h, px: s.px ?? .5, py: s.py ?? .5 };
        const before = JSON.stringify(app.S);
        let moved = false;
        let swapTarget = null;
        const pan = app.cropMode && app.sel && app.sel.k === 'slot' && app.sel.i === i && s.img && !rs;
        const canSwap = !pan && !rs && !s.lock && s.img && isCollage(s);
        let span = null;
        if (pan) {
          const im = needImg(src(s.img));
          if (im) {
            const sc = (s.contain ? Math.min : Math.max)(s.w / im.naturalWidth, s.h / im.naturalHeight) * (s.zoom || 1);
            span = [im.naturalWidth * sc - s.w, im.naturalHeight * sc - s.h];
          }
        }
        el.setPointerCapture(e.pointerId);

        const clearSwapMark = () => {
          document.querySelectorAll('.slot.swap-over').forEach((x) => x.classList.remove('swap-over'));
        };

        const pair0 = pairs;
        const mv = (ev) => {
          if (pairs !== pair0) return;
          const dx = (ev.clientX - sx) / k;
          const dy = (ev.clientY - sy) / k;
          const dist = Math.hypot(ev.clientX - sx, ev.clientY - sy);
          if (!moved && dist < 12) return;
          moved = true;
          if (pan) {
            if (span) {
              if (span[0] > 1) s.px = Math.min(1, Math.max(0, o.px - dx / span[0]));
              if (span[1] > 1) s.py = Math.min(1, Math.max(0, o.py - dy / span[1]));
            }
            const u = compose(s);
            if (u) el.style.backgroundImage = `url('${u}')`;
            return;
          }
          if (s.lock) { moved = false; return; }
          if (rs) {
            s.w = Math.max(40, Math.round(o.w + dx));
            s.h = Math.max(40, Math.round(o.h + dy));
          } else {
            const PW = el.parentElement.clientWidth;
            const PH = el.parentElement.clientHeight;
            const old = { ...s };
            s.x = Math.round(Math.min(PW - 20, Math.max(-s.w + 20, o.x + dx)));
            s.y = Math.round(Math.min(PH - 20, Math.max(-s.h + 20, o.y + dy)));
            if (ev.altKey) clearGuides();
            else snapTo(el, s, m.slots.filter(z => z !== s && lay(z) === lay(s)), PW, PH);
            moveWords(m.texts, old, s);
            for (const id of s.labels || []) {
              const word = m.texts.find(t => t.id === id);
              const label = document.querySelector(`#bot .tbox[data-t="${id}"]`);
              if (word && label) { label.style.left = word.x + 'px'; label.style.top = word.y + 'px'; }
            }
            // Check drag-to-swap target when dragging > 32px onto inner zone of another collage photo.
            swapTarget = null;
            clearSwapMark();
            if (canSwap && dist > 32) {
              const parRect = el.parentElement.getBoundingClientRect();
              const px = (ev.clientX - parRect.left) / k;
              const py = (ev.clientY - parRect.top) / k;
              const hitIdx = m.slots.findIndex((other, j) => {
                if (j === i || !other.img || other.lock || !isCollage(other)) return false;
                const mx = other.w * 0.18, my = other.h * 0.18;
                return px >= other.x + mx && px <= other.x + other.w - mx && py >= other.y + my && py <= other.y + other.h - my;
              });
              if (hitIdx >= 0) {
                swapTarget = hitIdx;
                document.querySelector(`.slot[data-s="${hitIdx}"]`)?.classList.add('swap-over');
              }
            }
          }
          el.style.left = s.x + 'px';
          el.style.top = s.y + 'px';
          el.style.width = s.w + 'px';
          el.style.height = s.h + 'px';
        };

        const up = () => {
          el.removeEventListener('pointermove', mv);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
          clearGuides();
          clearSwapMark();
          if (pairs !== pair0) {
            Object.assign(s, { x: o.x, y: o.y, w: o.w, h: o.h });
            Object.assign(el.style, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' });
            return;
          }
          if (!(app.sel && app.sel.k === 'slot' && app.sel.i === i)) app.cropMode = false;
          if (swapTarget != null && m.slots[swapTarget]) {
            // Restore original dragged frame position, then cleanly swap pictures!
            const oldS = { ...s };
            s.x = o.x; s.y = o.y; s.w = o.w; s.h = o.h;
            moveWords(m.texts, oldS, s);
            app.hist.push(before);
            app.fut = [];
            swapPictures(m, s, m.slots[swapTarget]);
            save();
            app.sel = { k: 'slot', i: swapTarget };
            app.hooks.toast('Swapped photos. Press Undo to go back.');
            app.hooks.render();
          } else if (moved) {
            app.hist.push(before);
            app.fut = [];
            save();
            app.sel = { k: 'slot', i };
            app.hooks.render();
          } else if (!s.img) {
            app.sel = { k: 'slot', i };
            pickFile((id) => change(() => { replacePicture(s, id); }), 900);
            app.hooks.render();
          } else {
            app.sel = { k: 'slot', i };
            app.hooks.render();
          }
        };
        el.addEventListener('pointermove', mv);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
      });
    });

    document.querySelectorAll('.strip-frame').forEach(el => {
      el.onclick = () => selectStrip(+el.dataset.pic);
      el.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
      };
    });

    // Day cells
    document.querySelectorAll('.day').forEach((el) => {
      const d = +el.dataset.d;
      let lastTouch = false;
      el.addEventListener('pointerdown', (e) => { lastTouch = e.pointerType === 'touch'; });
      el.addEventListener('click', (e) => { if (!e.target.closest('.dp')) openDay(d, lastTouch); });
      dropOn(el, (id) => change(() => (m.days[d] = m.days[d] || []).push({ t: 'photo', v: id })), 300);
    });
  };
}
