import { DIM, FREE, MN, MONTHS } from '../core/util.js';
import { SAMPLE } from '../core/sample.js';
import { app, PAGES, gapsOf, isDone, lay, src } from '../state/store.js';
import { TH, TW, imEl, needImg, warm } from '../render/compose.js';
import { scale, setPV } from '../ui/panels.js';
import { getFeatures } from '../features/registry.js';
import { gridOverlap } from '../render/strip.js';
import { hardToRead } from '../render/readable.js';

// 8pt on paper: one sheet pixel prints at about 0.652pt.
const SMALL_PX = 12.3;
const PT = (px) => Math.round(px * 0.652 * 2) / 2;

// A finding: [page, message] plus fix (must be fixed: it would be missing on paper), pv (which page tab), sub.
const F = (i, msg, o = {}) => Object.assign([i, msg], o);

export function checkList(state = app.S) {
  const out = [];
  state.family
    .filter((f) => (f.name || '').trim() && !(f.d >= 1 && f.d <= DIM[f.m]))
    .forEach((f) => out.push(F('dates', `Important dates: ${f.name} is on ${MONTHS[f.m]} ${f.d}, which doesn't exist`, { fix: 1, month: f.m })));

  for (const i of PAGES(state)) {
    const m = state.months[i];
    const nm = MN(i);
    if (gapsOf(i, state).big) out.push(F(i, nm + ': no big picture yet', { pv: 'top' }));
    const empty = m.slots.filter((x) => !x.img);
    if (empty.length) {
      const pv = FREE(i) || empty.every((x) => lay(x) === 'top') ? 'top' : 'bot';
      out.push(F(i, `${nm}: ${empty.length} empty photo spot${empty.length > 1 ? 's' : ''}`, { pv, sub: `${empty.length > 1 ? 'They' : 'It'} will print blank` }));
    }
  }

  const nf = PAGES(state).filter((i) => !isDone(state.months[i]));
  if (nf.length && nf.length < PAGES(state).length) out.push(F(nf[0], `Not marked finished yet: ${nf.map(MN).join(', ')}`, { pv: 'top', whole: true }));
  return out;
}

export async function printCheck() {
  const S = app.S;
  const notes = checkList(S);
  const out = notes.filter((x) => x.fix);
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
  const words = (el) => (el.textContent || '').trim().replace(/\s+/g, ' ');
  const tail = (t) => (t.length > 34 ? '…' + t.slice(-32) : t);

  try {
    for (const i of PAGES()) {
      S.cur = i;
      app.hooks.render(1);
      await document.fonts.ready;
      const nm = MN(i);
      const m = S.months[i];
      const short = i < 12 ? MONTHS[i] : nm;

      const small = [];
      document.querySelectorAll('#bot .day').forEach((d) => {
        const day = +d.dataset.d;
        const its = d.querySelector('.its');
        const txt = its ? words(its) : '';
        if (d.classList.contains('over')) {
          if (m.cutOk && m.cutOk[day]) extra.push(F(i, `${short} ${day}: the note prints cut off, as you chose`, { pv: 'bot', d: day }));
          else out.push(F(i, `${short} ${day}: a note is cut off`, { pv: 'bot', d: day, sub: txt ? `"${tail(txt)}" will not all print` : 'Some words will not print' }));
        } else if (txt && +d.dataset.fs < SMALL_PX) {
          small.push([day, +d.dataset.fs]);
        }
      });
      if (small.length) {
        const min = Math.min(...small.map((x) => x[1]));
        extra.push(F(i, small.length === 1 ? `${short} ${small[0][0]}: the note prints very small` : `${nm}: notes on ${small.length} days print very small`,
          { pv: 'bot', d: small[0][0], sub: `About ${PT(min)}pt on paper${small.length > 1 ? `, on the ${small.map((x) => x[0]).join(', ')}` : ''}` }));
      }
      if (document.querySelector('#bot .lists.over')) out.push(F(i, nm + ': the birthday list is cut off', { pv: 'bot', sub: 'Make it smaller, or move it into a box' }));
      const grid = document.querySelector('#bot .grid');
      const overlap = grid && gridOverlap(grid);
      const behind = overlap?.el;
      const strip = [...document.querySelectorAll('#bot .strip-frame')];
      const waiting = (m.strip?.length || 0) - strip.length;
      if (waiting > 0) out.push(F(i, nm + ': ' + (waiting === 1 ? '1 strip picture is' : waiting + ' strip pictures are') + ' off the page', {
        pv: 'bot', strip: true, sub: 'Open Pictures in empty squares to make room or change the order'
      }));
      if (behind) {
        const day = behind.closest('.day')?.dataset.d;
        if (overlap.index == null) extra.push(F(i, nm + ': the movable list may hide part of day ' + day, {
          pv: 'bot', lists: true, sub: 'Move the list or put it in the empty squares'
        }));
        else extra.push(F(i, nm + ': a picture may hide ' + (day ? 'part of day ' + day : 'a list'), {
          pv: 'bot', slot: overlap.index, sub: 'Check the picture over “' + tail(words(behind)) + '”'
        }));
      }
      const floating = document.querySelector('#bot .flist');
      if (grid && floating) {
        const frame = grid.getBoundingClientRect();
        const crosses = [...floating.querySelectorAll('p,h4')].some((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return [...range.getClientRects()].some((r) =>
            r.left < frame.right && r.right > frame.left && r.top < frame.bottom && r.bottom > frame.bottom);
        });
        if (crosses) extra.push(F(i, nm + ': the bottom calendar line crosses a list', {
          pv: 'bot', lists: true, sub: 'Try moving the list up a little'
        }));
      }
      const cells = [...document.querySelectorAll('#bot .days > *')];
      if (grid && cells.length && Math.max(...cells.map((c) => c.getBoundingClientRect().bottom)) > grid.getBoundingClientRect().bottom + 2) {
        out.push(F(i, nm + ': the calendar runs off the bottom of the page', { pv: 'bot', sub: 'Put the birthday list in a box, or make the notes shorter' }));
      }

      document.querySelectorAll('.tbox').forEach((el) => {
        const t = words(el);
        if (!t) return;
        const a = el.getBoundingClientRect();
        const sheet = el.closest('.sheet');
        const b = sheet.getBoundingClientRect();
        const k = 4 * scale();
        const pv = sheet.id === 'bot' ? 'bot' : 'top';
        if (a.left < b.left - k || a.right > b.right + k || a.top < b.top - k || a.bottom > b.bottom + k) {
          out.push(F(i, nm + ': words run past the edge of the page', { pv, sub: `"${tail(t)}"` }));
        }
        const tx = m.texts.find((x) => x.id === el.dataset.t);
        if (/^type (here|your words)$/i.test(t)) out.push(F(i, `${nm}: words still say "${t}"`, { pv, words: tx?.id, sub: 'Type your own words, or remove them' }));
        if (tx && hardToRead(S, i, tx, el.offsetWidth, el.offsetHeight)) {
          extra.push(F(i, nm + ': some words may be hard to read', { pv, sub: `"${tail(t)}" is close to the color behind it` }));
        }
      });

      let low = 0;
      const chk = (u, w, h, z, contain) => {
        const im = u && needImg(u);
        if (!im) return;
        const sc = (contain ? Math.min : Math.max)(w / im.naturalWidth, h / im.naturalHeight) * (z || 1);
        const d = 1 / (sc * PXIN);
        if (d >= 300) dpi.ex++;
        else if (d >= 200) dpi.good++;
        else if (d >= 150) dpi.ok++;
        else { dpi.low++; low++; }
      };
      if (!FREE(i) && m.top && !SAMPLE[m.top]) chk(src(m.top), TW, TH, m.tz);
      m.slots.forEach((x) => x.img && !SAMPLE[x.img] && chk(src(x.img), x.w, x.h, x.zoom, x.contain));
      strip.forEach((el, j) => {
        const x = m.strip[j];
        if (!SAMPLE[x.img]) chk(src(x.img), el.clientWidth, el.clientHeight, x.zoom, x.contain);
      });
      if (low) extra.push(F(i, `${nm}: ${low === 1 ? '1 picture' : low + ' pictures'} may look blurry`, { pv: 'top', sub: 'The photo is small for its spot' }));

      const refs = (m.strip || []).map(x => x.img);
      if (!FREE(i) && m.top) refs.push(m.top);
      m.slots.forEach((x) => x.img && refs.push(x.img));
      Object.values(m.days || {}).forEach((a) => a.forEach((it) => it.t === 'photo' && refs.push(it.v)));
      if (i < 12) S.family.filter((f) => f.m === i && f.img).forEach((f) => refs.push(f.img));
      const miss = refs.filter((id) => broken(src(id))).length;
      if (miss) out.push(F(i, `${nm}: ${miss === 1 ? 'a picture' : miss + ' pictures'} will not load`, { pv: 'top', sub: `It will print empty. Choose ${miss === 1 ? 'it' : 'them'} again.` }));

      const caption = document.querySelector('#top .capband');
      if (caption && words(caption) &&
          (caption.scrollWidth > caption.clientWidth + 1 || caption.scrollHeight > caption.clientHeight + 1)) {
        out.push(F(i, nm + ': the big picture caption is cut off', {
          pv: 'top', sub: m.capWrap ? 'Shorten the caption or move some words onto the picture' : 'Try Allow two lines under Words under the picture'
        }));
      }
      let capCut = 0, capBig = 0, capPv = 'top';
      document.querySelectorAll('.slot b').forEach((b) => {
        const p = b.parentElement;
        if (b.scrollWidth > p.clientWidth + 2) { capCut++; capPv = p.closest('#bot') ? 'bot' : 'top'; }
        else if (b.offsetHeight > p.clientHeight * .45) capBig++;
      });
      if (capCut) out.push(F(i, `${nm}: ${capCut === 1 ? 'a caption is' : capCut + ' captions are'} cut off`, { pv: capPv, sub: 'Make the words smaller or the photo wider' }));
      if (capBig) extra.push(F(i, `${nm}: ${capBig === 1 ? 'a caption covers' : capBig + ' captions cover'} much of the photo`, { pv: 'top' }));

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
      if (ov) extra.push(F(i, `${nm}: pictures overlap on ${ov === 1 ? '1 day' : ov + ' days'}`, { pv: 'bot' }));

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
  const all = [...out, ...extra, ...notes.filter((x) => !x.fix)];
  all.dpi = dpi;
  return all;
}
