import { $ } from '../core/util.js';
import { moveWords } from '../state/collage.js';
import { app, M, lay, replacePicture, src } from '../state/store.js';
import { btns, change, snap } from '../state/history.js';
import { loadImg, save } from '../state/persistence.js';
import { TH, TW, compose, needImg, topBg } from '../render/compose.js';
import { gripInner, gripTop, keepIn } from '../render/sheet.js';
import { selectStrip } from './strip.js';
import { scale } from './panels.js';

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

export function bindGrips() {
  document.querySelectorAll('.grip').forEach((g) => {
    if (g.dataset.b) return;
    g.dataset.b = 1;
    g.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const t = M().texts.find((x) => x.id === g.dataset.g);
      const el = document.querySelector(`.tbox[data-t="${t.id}"]`);
      const k = scale();
      const sx = e.clientX, sy = e.clientY;
      const ox = t.x, oy = t.y;
      const before = JSON.stringify(app.S);
      let moved = false;
      g.setPointerCapture(e.pointerId);

      const mv = (ev) => {
        const dx = (ev.clientX - sx) / k;
        const dy = (ev.clientY - sy) / k;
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
        g.style.left = t.x + 'px';
        g.style.top = gripTop(t, el) + 'px';
      };

      const up = () => {
        clearGuides();
        keepIn(el, t);
        g.removeEventListener('pointermove', mv);
        g.removeEventListener('pointerup', up);
        if (moved) { app.hist.push(before); app.fut = []; save(); btns(); }
      };
      g.addEventListener('pointermove', mv);
      g.addEventListener('pointerup', up);
    });
  });
}

export function createSheetBinder({ pickFile, openDay }) {
  return function bindSheet() {
    const m = M();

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
          if (moved) save();
          app.sel = { k: 'lists' };
          app.hooks.render(1);
        };
        fl.addEventListener('pointermove', mv);
        fl.addEventListener('pointerup', up);
      });
    }

    document.querySelectorAll('#bot .lists:not(.flist)').forEach((l) => {
      if (l.textContent.trim()) {
        l.addEventListener('click', (e) => {
          e.stopPropagation();
          app.sel = { k: 'lists' };
          app.hooks.render(1);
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
            tp.style.cssText = `background-image:url('${u}');${topBg(m, u)}outline:4px solid #1a73e8`;
          };
          const up = () => {
            tp.removeEventListener('pointermove', mv);
            tp.removeEventListener('pointerup', up);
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

    // Text boxes
    document.querySelectorAll('.sheet .tbox').forEach((el) => {
      const t = m.texts.find((x) => x.id === el.dataset.t);
      let before = null;
      el.addEventListener('focus', () => {
        before = JSON.stringify(app.S);
        if (!(app.sel && app.sel.k === 'text' && app.sel.id === t.id)) {
          app.sel = { k: 'text', id: t.id };
          document.querySelectorAll('.tbox.sel').forEach((x) => x.classList.remove('sel'));
          document.querySelectorAll('.grip').forEach((x) => x.remove());
          el.classList.add('sel');
          if (!t.lock) {
            el.insertAdjacentHTML('afterend', `<div class="grip on" data-g="${t.id}" style="left:${t.x}px;top:${gripTop(t, el)}px">${gripInner}</div>`);
          }
          bindGrips();
          app.hooks.renderSide();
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
      el.addEventListener('pointerdown', (e) => {
        const rs = e.target.classList.contains('rsz');
        e.preventDefault();
        const k = scale();
        const sx = e.clientX, sy = e.clientY;
        const o = { x: s.x, y: s.y, w: s.w, h: s.h, px: s.px ?? .5, py: s.py ?? .5 };
        const before = JSON.stringify(app.S);
        let moved = false;
        const pan = app.cropMode && app.sel && app.sel.k === 'slot' && app.sel.i === i && s.img && !rs;
        let span = null;
        if (pan) {
          const im = needImg(src(s.img));
          if (im) {
            const sc = (s.contain ? Math.min : Math.max)(s.w / im.naturalWidth, s.h / im.naturalHeight) * (s.zoom || 1);
            span = [im.naturalWidth * sc - s.w, im.naturalHeight * sc - s.h];
          }
        }
        el.setPointerCapture(e.pointerId);

        const mv = (ev) => {
          const dx = (ev.clientX - sx) / k;
          const dy = (ev.clientY - sy) / k;
          if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 12) return;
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
          if (!(app.sel && app.sel.k === 'slot' && app.sel.i === i)) app.cropMode = false;
          if (moved) {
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
      el.addEventListener('click', (e) => { if (!e.target.closest('.dp')) openDay(d); });
      dropOn(el, (id) => change(() => (m.days[d] = m.days[d] || []).push({ t: 'photo', v: id })), 300);
    });
  };
}
