import { DIM, FREE, MN, MONTHS } from '../core/util.js';
import { SAMPLE } from '../core/sample.js';
import { app, PAGES, isDone, src } from '../state/store.js';
import { TH, TW, imEl, needImg, warm } from '../render/compose.js';
import { scale, setPV } from '../ui/panels.js';
import { getFeatures } from '../features/registry.js';

export function checkList(state = app.S) {
  const out = [];
  state.family
    .filter((f) => (f.name || '').trim() && !(f.d >= 1 && f.d <= DIM[f.m]))
    .forEach((f) => out.push(['dates', `Important dates: ${f.name} is on ${MONTHS[f.m]} ${f.d}, which doesn't exist`]));

  for (const i of PAGES(state)) {
    const m = state.months[i];
    const nm = MN(i);
    if (i < 12 && !m.top && !m.tlay) out.push([i, nm + ': no big picture yet']);
    const e = m.slots.filter((x) => !x.img).length;
    if (e) out.push([i, `${nm}: ${e} empty photo spot${e > 1 ? 's' : ''} (they will print blank)`]);
    if (i < 12 && !m.texts.some((t) => t.on === 'top' && t.text.trim())) out.push([i, nm + ': no title words']);
  }

  const nf = PAGES(state).filter((i) => !isDone(state.months[i], state));
  if (nf.length && nf.length < PAGES(state).length) out.push([nf[0], `Not marked finished yet: ${nf.map(MN).join(', ')}`]);
  if (state.demo) out.unshift([null, 'This is still the example calendar']);
  return out;
}

export async function printCheck() {
  const S = app.S;
  const notes = checkList(S);
  const out = notes.filter((x) => x[0] === 'dates');
  const extra = [];
  const dpi = { ex: 0, good: 0, ok: 0, low: 0 };

  await warm();
  const keep = { cur: S.cur, sel: app.sel };
  const keepPV = app.PV;
  app.sel = null;
  app.skipSide = true;
  app.readonlyRender = true;
  setPV('both');

  const PXIN = 7.7 / 850;
  const broken = (u) => !u || (imEl[u] && imEl[u].complete && !imEl[u].naturalWidth);

  try {
    for (const i of PAGES()) {
      S.cur = i;
      app.hooks.render(1);
      const nm = MN(i);
      const m = S.months[i];

      const over = document.querySelectorAll('#bot .day.over').length;
      if (over) out.push([i, `${nm}: ${over === 1 ? '1 day has' : over + ' days have'} more writing than fits`]);
      if (document.querySelector('#bot .lists.over')) out.push([i, nm + ': the birthday list is too long for its space']);

      let off = 0;
      document.querySelectorAll('.tbox').forEach((el) => {
        if (!(el.textContent || '').trim()) return;
        const a = el.getBoundingClientRect();
        const b = el.closest('.sheet').getBoundingClientRect();
        const t = 4 * scale();
        if (a.left < b.left - t || a.right > b.right + t || a.top < b.top - t || a.bottom > b.bottom + t) off++;
      });
      if (off) out.push([i, nm + ': some words run off the edge of the page']);

      let low = 0;
      const chk = (u, w, h, z) => {
        const im = u && needImg(u);
        if (!im) return;
        const sc = Math.max(w / im.naturalWidth, h / im.naturalHeight) * (z || 1);
        const d = 1 / (sc * PXIN);
        if (d >= 300) dpi.ex++;
        else if (d >= 200) dpi.good++;
        else if (d >= 150) dpi.ok++;
        else { dpi.low++; low++; }
      };
      if (!FREE(i) && m.top && !SAMPLE[m.top]) chk(src(m.top), TW, TH, m.tz);
      m.slots.forEach((x) => x.img && !SAMPLE[x.img] && chk(src(x.img), x.w, x.h, x.zoom));
      if (low) out.push([i, `${nm}: ${low === 1 ? '1 picture is' : low + ' pictures are'} too small and may look blurry when printed`]);

      const refs = [];
      if (!FREE(i) && m.top) refs.push(m.top);
      m.slots.forEach((x) => x.img && refs.push(x.img));
      Object.values(m.days || {}).forEach((a) => a.forEach((it) => it.t === 'photo' && refs.push(it.v)));
      if (i < 12) S.family.filter((f) => f.m === i && f.img).forEach((f) => refs.push(f.img));
      const miss = refs.filter((id) => broken(src(id))).length;
      if (miss) out.push([i, `${nm}: ${miss === 1 ? '1 picture is' : miss + ' pictures are'} missing (it will print empty). Choose ${miss === 1 ? 'it' : 'them'} again.`]);

      let cap = 0;
      document.querySelectorAll('.slot b').forEach((b) => {
        const p = b.parentElement;
        if (b.offsetHeight > p.clientHeight * .45 || b.scrollWidth > p.clientWidth + 2) cap++;
      });
      if (cap) extra.push([i, `${nm}: ${cap === 1 ? 'a photo has' : cap + ' photos have'} long words that cover much of the photo`]);

      let ov = 0;
      document.querySelectorAll('#bot .day').forEach((d) => {
        const r = [...d.querySelectorAll('.dp')].map((x) => x.getBoundingClientRect());
        for (let a = 0; a < r.length; a++) {
          for (let c = a + 1; c < r.length; c++) {
            const w = Math.min(r[a].right, r[c].right) - Math.max(r[a].left, r[c].left);
            const h = Math.min(r[a].bottom, r[c].bottom) - Math.max(r[a].top, r[c].top);
            if (w > 4 && h > 4) { ov++; return; }
          }
        }
      });
      if (ov) extra.push([i, `${nm}: pictures overlap on ${ov === 1 ? '1 day' : ov + ' days'}`]);

      for (const f of getFeatures()) {
        if (f.checkPrint) f.checkPrint(i, m, out, extra);
      }
    }
  } finally {
    app.readonlyRender = false;
    S.cur = keep.cur;
    app.sel = keep.sel;
    app.skipSide = false;
    setPV(keepPV);
    app.hooks.render(1);
  }

  out.forEach((x) => { x.fix = 1; });
  const all = [...out, ...extra, ...notes.filter((x) => x[0] !== 'dates')];
  all.dpi = dpi;
  return all;
}
