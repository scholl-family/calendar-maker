import { app, PAGES, shp, src } from '../state/store.js';

export const TW = 970;
export const TH = 690;
export const imEl = {};

const comp = {};
let rq = 0;

export function needImg(u) {
  if (imEl[u]) return imEl[u].complete && imEl[u].naturalWidth ? imEl[u] : null;
  const im = new Image();
  im.onload = () => {
    if (!rq) {
      rq = requestAnimationFrame(() => {
        rq = 0;
        const prev = app.skipSide;
        app.skipSide = true;
        app.hooks.render(1);
        app.skipSide = prev;
      });
    }
  };
  im.src = u;
  imEl[u] = im;
  return null;
}

export function shapePath(c, sh, x, y, w, h) {
  c.beginPath();
  if (sh === 'oval') {
    c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (sh === 'rounded') {
    const r = Math.min(w, h) * .14;
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  } else if (sh === 'arch') {
    const r = Math.min(w / 2, h);
    c.moveTo(x, y + h);
    c.lineTo(x, y + r);
    c.ellipse(x + w / 2, y + r, w / 2, r, 0, Math.PI, 0);
    c.lineTo(x + w, y + h);
    c.closePath();
  } else if (sh === 'heart') {
    c.moveTo(x + w / 2, y + h);
    c.bezierCurveTo(x - w * .05, y + h * .62, x - w * .02, y + h * .08, x + w * .27, y + h * .04);
    c.bezierCurveTo(x + w * .4, y + h * .02, x + w * .48, y + h * .1, x + w / 2, y + h * .22);
    c.bezierCurveTo(x + w * .52, y + h * .1, x + w * .6, y + h * .02, x + w * .73, y + h * .04);
    c.bezierCurveTo(x + w * 1.02, y + h * .08, x + w * 1.05, y + h * .62, x + w / 2, y + h);
    c.closePath();
  } else if (sh === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? .42 : 1;
      const px = x + w / 2 + Math.cos(a) * w / 2 * r;
      const py = y + h * .53 + Math.sin(a) * h * .53 * r;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.closePath();
  } else {
    c.rect(x, y, w, h);
  }
}

export function compose(s) {
  const u = src(s.img);
  if (!u) return null;
  const im = needImg(u);
  if (!im) return null;
  const sh = shp(s);
  const z = s.zoom || 1;
  const px = s.px ?? .5;
  const py = s.py ?? .5;
  const nob = !!s.nob;
  const rot90 = ((s.rot90 || 0) % 360 + 360) % 360;
  const bright = !!s.bright;
  const K = document.body.classList.contains('exp') ? 3 : 2;
  const key = [K, s.img, !!s.contain, u.length, u.slice(-48), sh, s.w, s.h, z, px, py, nob, rot90, bright].join('|');
  if (comp[key]) return comp[key];

  const W = s.w * K;
  const H = s.h * K;
  const pad = nob ? 0 : 8;
  const bw = nob ? 0 : 6;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const x = pad, y = pad, w = W - pad * 2, h = H - pad * 2;
  if (!nob) {
    g.save();
    g.shadowColor = 'rgba(0,0,0,.4)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 2;
    g.fillStyle = '#fff';
    shapePath(g, sh, x, y, w, h);
    g.fill();
    g.restore();
  }
  const ix = x + bw, iy = y + bw, iw = w - bw * 2, ih = h - bw * 2;
  g.save();
  shapePath(g, sh, ix, iy, iw, ih);
  g.clip();
  if (bright && 'filter' in g) g.filter = 'brightness(1.14) contrast(1.04)';
  const swapAxes = rot90 === 90 || rot90 === 270;
  const nw = swapAxes ? im.naturalHeight : im.naturalWidth;
  const nh = swapAxes ? im.naturalWidth : im.naturalHeight;
  const sc = (s.contain ? Math.min : Math.max)(iw / nw, ih / nh) * z;
  const dw = nw * sc;
  const dh = nh * sc;
  const dx = ix + (iw - dw) * px;
  const dy = iy + (ih - dh) * py;
  if (rot90) {
    g.translate(dx + dw / 2, dy + dh / 2);
    g.rotate((rot90 * Math.PI) / 180);
    g.drawImage(im, -(im.naturalWidth * sc) / 2, -(im.naturalHeight * sc) / 2, im.naturalWidth * sc, im.naturalHeight * sc);
  } else {
    g.drawImage(im, dx, dy, dw, dh);
  }
  g.restore();
  const out = c.toDataURL('image/png');
  const ks = Object.keys(comp);
  if (ks.length > 200) delete comp[ks[0]];
  comp[key] = out;
  return out;
}

export function topBg(m, u) {
  if (!m.tz && m.tpx == null && m.tpy == null) return '';
  // At native zoom let cover follow the actual frame, including thin mats.
  if (!m.tz || m.tz === 1) return `background-position:${(m.tpx ?? .5) * 100}% ${(m.tpy ?? .5) * 100}%;`;
  const im = needImg(u);
  if (!im) return '';
  const z = m.tz || 1;
  const sc = Math.max(TW / im.naturalWidth, TH / im.naturalHeight) * z;
  const dw = im.naturalWidth * sc;
  const dh = im.naturalHeight * sc;
  return `background-size:${dw.toFixed(1)}px ${dh.toFixed(1)}px;background-position:${((TW - dw) * (m.tpx ?? .5)).toFixed(1)}px ${((TH - dh) * (m.tpy ?? .5)).toFixed(1)}px;`;
}

export function warm() {
  const us = new Set();
  for (const i of PAGES()) {
    const m = app.S.months[i];
    [m.top, ...m.slots.map((x) => x.img), ...(m.strip || []).map(x => x.img)].forEach((id) => {
      const u = src(id);
      if (u) us.add(u);
    });
  }
  return Promise.all([...us].map((u) => new Promise((resolve) => {
    if (needImg(u)) return resolve();
    const e = imEl[u];
    e.addEventListener('load', resolve, { once: true });
    e.addEventListener('error', resolve, { once: true });
    setTimeout(resolve, 5000);
  })));
}
