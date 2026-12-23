import { $, DIM, DOW, FREE, MN, MN3, MONTHS, esc, famLine } from '../core/util.js';
import { FONTS, JOIN, fade2, floatShadow, joinColor, matStyle, photoStyle, squarePaper } from '../core/palettes.js';
import { icon, ui } from '../core/icons.js';
import { autoEvents, holLabel } from '../core/dates.js';
import { app, calName, CW, GS, M, PAGES, STN, changedSince, lay, pageState, pal, shp, src } from '../state/store.js';
import { btns } from '../state/history.js';
import { drawStrip, reserveListSpace } from './strip.js';
import { compose, topBg } from './compose.js';
import { getFeatures } from '../features/registry.js';

export const gripInner =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4">' +
  '<path d="M12 2v20M2 12h20M12 2l-3 3m3-3 3 3M12 22l-3-3m3 3 3-3M2 12l3-3m-3 3 3 3M22 12l-3-3m3 3-3 3"/>' +
  '</svg>Drag to move';

export const gripTop = (t, el) =>
  t.y < 54 ? Math.min(796, t.y + (el ? el.offsetHeight : Math.round((t.size || 40) * 1.3)) + 6) : t.y - 46;

export function tboxHTML(t) {
  const ow = Math.max(1.5, t.size / 26);
  const O = t.outline
    ? [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]
        .map(([a, b]) => `${(a * ow).toFixed(1)}px ${(b * ow).toFixed(1)}px 0 ${t.outline}`)
    : [];
  if (t.shadow) {
    O.push(
      t.outline
        ? `${(ow * 1.6).toFixed(1)}px ${(ow * 2).toFixed(1)}px ${(ow * 1.5).toFixed(1)}px rgba(0,0,0,.6)`
        : '0 2px 4px rgba(0,0,0,.75),0 0 2px rgba(0,0,0,.9)'
    );
  }
  const sh = O.length ? `text-shadow:${O.join(',')};` : '';
  const it = t.font === 'elegant' ? 'font-style:italic;' : '';
  const F = FONTS[t.font] || FONTS.sans;
  const lightF = ['script', 'fun', 'lobster', 'sketch'].includes(t.font);
  const isSel = app.sel && app.sel.k === 'text' && app.sel.id === t.id;
  return (
    `<div class="tbox${t.bubble ? ' bub' : ''}${isSel ? ' sel' : ''}" data-t="${t.id}" ` +
    `contenteditable="${t.vert ? 'false' : 'plaintext-only'}" spellcheck="false" ` +
    `style="left:${t.x}px;top:${t.y}px;${t.w && !t.vert ? `width:${t.w}px;white-space:pre-wrap;` : ''}${t.vert ? 'line-height:1;' : ''}` +
    `font-family:${F[1]};font-size:${t.size}px;color:${t.color};${sh}${it}font-weight:${lightF ? 400 : 700};` +
    `${t.rot ? `transform:rotate(${t.rot}deg);` : ''}` +
    `${t.bg && !t.bubble ? `background:${t.bg};padding:10px 18px;border-radius:${t.sq ? 0 : 10}px;` : ''}` +
    `text-align:${t.vert ? 'center' : t.align || 'center'}">` +
    `${esc(t.vert ? [...(t.text || '')].map((c) => (c === ' ' ? '' : c)).join('\n') : t.text)}</div>` +
    (isSel && !t.lock ? `<div class="grip on" data-g="${t.id}" style="left:${t.x}px;top:${gripTop(t)}px">${gripInner}</div>` : '')
  );
}

export const qbarPos = (y, h, maxH = 840) =>
  y > 58 ? Math.max(8, y - 54) : Math.min(maxH - 48, y + h + 8);

function photoQbar(s, i, isColl) {
  if (!s.img || app.readonlyRender) return '';
  const btns = [
    `<button type="button" data-qa="scrop" title="Move or zoom photo inside frame">${ui('crop', 16)}${app.cropMode ? 'Done' : 'Crop'}</button>`,
    isColl && !s.lock ? `<button type="button" data-qa="feature" title="Make this the main photo">${ui('layout', 16)}Main</button>` : '',
    `<button type="button" data-qa="srot90" title="Rotate 90 degrees">${ui('rotR', 16)}</button>`,
    `<button type="button" data-qa="scopy" title="Duplicate photo">${ui('copy', 16)}</button>`,
    `<button type="button" class="qdel" data-qa="sdel" title="Remove photo">${ui('trash', 16)}</button>`
  ].filter(Boolean).join('');
  return `<div class="qbar" data-qs="${i}" style="left:${Math.max(4, s.x)}px;top:${qbarPos(s.y, s.h, isColl ? 770 : 840)}px">${btns}</div>`;
}

export function capHTML(s) {
  if (!s.cap) return '';
  return `<b class="${s.capPos === 'bottom' ? 'cb' : ''}${s.capBg || (s.capCol && s.capCol !== '#ffffff') ? ' bx' : ''}" style="font-size:${s.capSize || 16}px;text-align:${s.capAl || 'center'};padding:0 8px;color:${s.capCol || (s.capBg === '#ffffff' ? '#222' : '#fff')}">${s.capBg ? `<span style="background:${s.capBg}">${esc(s.cap)}</span>` : esc(s.cap)}</b>`;
}

export function slotsHTML(m, L, preview = false) {
  return m.slots.map((s, i) => {
    if (L && lay(s) !== L) return '';
    const im0 = src(s.img);
    const im = im0 ? compose(s) : null;
    const isSel = !preview && app.sel && app.sel.k === 'slot' && app.sel.i === i;
    const tilt = s.tilt ? `transform:rotate(${s.tilt}deg);` : '';
    const isColl = L === 'coll';
    return (
      `<div class="slot${s.lock ? ' locked' : ''}${!im0 && shp(s) === 'oval' ? ' round' : ''}${im0 ? ' full' : ' empty'}${isSel ? ' sel' : ''}${isSel && app.cropMode ? ' crop' : ''}" ` +
      `data-s="${i}" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;${tilt}${im ? `background-image:url('${im}');` : ''}z-index:${i + 1};display:${im0 ? 'block' : 'flex'};align-items:center;justify-content:center;text-align:center">` +
      (im0
        ? capHTML(s)
        : `<div>${ui('photo', 36)}Add a photo</div>`) +
      `<span class="rsz" data-r="${i}" aria-label="Resize photo"></span></div>` +
      (isSel && !preview ? photoQbar(s, i, isColl) : '')
    );
  }).join('');
}

export function keepIn(el, t) {
  if (app.readonlyRender) return;
  while (el.offsetWidth > 1084 && t.size > 14) {
    t.size = Math.max(14, Math.floor(t.size * .93));
    el.style.fontSize = t.size + 'px';
  }
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  let x = t.x, y = t.y;
  if (x + w > 1092) x = Math.max(8, 1092 - w);
  if (y + h > 842) y = Math.max(8, 842 - h);
  if (x !== t.x || y !== t.y) {
    t.x = x;
    t.y = y;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
  }
  const g = document.querySelector(`.grip[data-g="${t.id}"]`);
  if (g) {
    g.style.left = t.x + 'px';
    g.style.top = gripTop(t, el) + 'px';
  }
}

export function fitTexts() {
  if (app.readonlyRender) return;
  const m = M();
  document.querySelectorAll('.sheet .tbox').forEach((el) => {
    const t = m.texts.find((x) => x.id === el.dataset.t);
    if (t && (t.text || '').trim()) keepIn(el, t);
  });
}

export const noteStart = (state = app.S) => (state.style && state.style.note) || 12.5;

export function fitDays() {
  const room = (d) => d.clientHeight - 32;
  const start = noteStart();
  document.querySelectorAll('#bot .day').forEach((d) => {
    const its = d.querySelector('.its');
    if (!its) return;
    its.style.fontSize = '';
    let fs = start, n = 0;
    while (its.offsetHeight > room(d) && n < 3) {
      fs -= 1;
      its.style.fontSize = fs + 'px';
      n++;
    }
    d.dataset.fs = fs;
    d.classList.toggle('over', its.offsetHeight > room(d));
  });
  document.querySelectorAll('#bot .lists:not(.flist)').forEach((l) => {
    l.style.fontSize = '';
    let fs = 12.5, n = 0;
    while (l.scrollHeight > l.clientHeight + 1 && n < 3) {
      fs -= 1;
      l.style.fontSize = fs + 'px';
      n++;
    }
    l.classList.toggle('over', l.scrollHeight > l.clientHeight + 1);
  });
}

// True when a list in the empty squares is cut off or had to shrink below a comfortable size.
export function listsCramped() {
  return [...document.querySelectorAll('#bot .lists:not(.flist)')].some((l) =>
    l.textContent.trim() && (l.classList.contains('over') || parseFloat(l.style.fontSize || '12.5') < 11)
  );
}

function extraLayers(m, which) {
  return getFeatures()
    .map((f) => (f.renderLayer ? f.renderLayer(m, which) : ''))
    .join('');
}

export function render(keepSel, bindSheetFn) {
  const S = app.S;
  if (!app.sel || (app.sel.k !== 'slot' && app.sel.k !== 'top')) app.cropMode = false;
  const m = M();
  const p = pal(m);
  const y = S.year;

  $('#calbtn').innerHTML = ui('home', 22) + `<span class="two"><span class="hl">My calendars</span><span class="chev">›</span><span class="nmrow"><span class="nm">${esc(calName(S))}</span>${S.demo ? '<span class="ex">Example</span>' : ''}</span></span>`;
  $('#strip').innerHTML = PAGES().map((i) => {
    const st = pageState(i);
    const chg = st === 'done' && changedSince(S.months[i]);
    const mark = st === 'done'
      ? `✓${chg ? '<span class="dot" title="Changed since you marked it finished"></span>' : ''}`
      : (st === 'part' || st === 'ready' ? '<span class="pdot" title="In progress"></span>' : '');
    const title = st === 'done' ? (chg ? 'Finished (changed since)' : 'Finished') : STN[st];
    return `<button data-m="${i}" aria-current="${i === S.cur}" title="${MN(i)} — ${title}"><i style="background:${pal(S.months[i]).fr}"></i>` +
      `<span class="mnm">${MN3(i)}</span>` +
      `<em class="pm pm-${st}" aria-label="${title}">${mark}</em></button>`;
  }).join('');

  if (!app.readonlyRender) {
    const cb = $('#strip [aria-current="true"]');
    if (cb && cb.scrollIntoView) cb.scrollIntoView({ block: 'nearest' });
  }

  const cov = FREE(S.cur);
  $('#mtitle').textContent = FREE(S.cur) ? MN(S.cur) : `${MONTHS[S.cur]} ${y}`;
  document.body.classList.toggle('cov', !!cov);

  // Top sheet
  const t = $('#top');
  t.style.setProperty('--fr', p.fr);
  t.style.background = p.paper || '#fff';
  $('#bot').style.background = p.paper || '#fff';
  const ts = src(m.top);

  if (FREE(S.cur)) {
    const bg = m.bg || 'none';
    t.style.background = bg === 'full' ? p.fr : (p.paper || '#fff');
    t.innerHTML =
      (bg === 'frame'
        ? `<div class="mat" style="inset:30px;border:14px solid ${p.fr};background:transparent"></div>`
        : bg === 'stripes'
          ? `<div class="mat" style="inset:30px;${matStyle({ frame: 'stripes' }, p)}"></div><div class="mat" style="inset:50px;background:${p.paper || '#fff'}"></div>`
          : '') +
      `<div class="coll freec" id="coll" style="left:0;top:0;width:1100px;height:850px;background:transparent">${slotsHTML(m)}</div>` +
      extraLayers(m, 'top') +
      m.texts.filter((x) => x.on === 'top').map(tboxHTML).join('');
  } else {
    t.innerHTML =
      `<div class="mat" style="${matStyle(m, p)}">${floatShadow(m)}` +
      (m.frame === 'double' ? '<div style="position:absolute;inset:20px 20px 60px 20px;border:3px solid rgba(255,255,255,.92);border-radius:2px"></div>' : '') +
      (m.tlay
        ? `<div class="photo topphoto" id="tpx" style="${photoStyle(m)}background:transparent;border:0;outline:0"></div>`
        : ts
          ? `<div class="photo topphoto${app.sel && app.sel.k === 'top' ? ' sel' : ''}${app.sel && app.sel.k === 'top' && app.cropMode ? ' crop' : ''}" id="tp" style="${photoStyle(m)}background-image:url('${ts}');${topBg(m, ts)}"></div>`
          : `<div class="photo topphoto empty" id="tp" style="${photoStyle(m)}"><div>${ui('photo', 64)}Click here, or drag a picture from your computer,<br>to add the big picture</div></div>`) +
      `<div class="capband${m.capWrap ? ' twolines' : ''}" id="cap" contenteditable="plaintext-only" spellcheck="false" style="text-align:${m.capAlign || 'center'};color:${m.capCol || (p.band === '#ffffff' ? '#fff' : p.band)};justify-content:${{ left: 'flex-start', right: 'flex-end' }[m.capAlign] || 'center'};padding:0 18px${m.frame === 'stripes' ? ';background:rgba(43,38,34,.88);left:28px;right:28px;bottom:14px;height:44px;border-radius:4px' : ''}">${esc(m.cap)}</div></div>` +
      `<div class="coll freec layer" style="left:0;top:0;width:1100px;height:850px;background:transparent">${slotsHTML(m, 'top')}</div>` +
      extraLayers(m, 'top') +
      m.texts.filter((x) => x.on === 'top').map(tboxHTML).join('');
  }
  if (app.sel && app.sel.k === 'top' && $('#tp')) $('#tp').style.outline = '4px solid var(--focus)';

  // Bottom sheet
  if (cov) {
    $('#bot').innerHTML = '';
    fitTexts();
    if (!app.readonlyRender && bindSheetFn) bindSheetFn();
    if (!app.skipSide) app.hooks.renderSide();
    btns();
    return;
  }

  const b = $('#bot');
  b.style.setProperty('--fr', p.fr);
  b.style.setProperty('--ac', p.ac);

  const first = new Date(y, S.cur, 1).getDay();
  const nd = new Date(y, S.cur + 1, 0).getDate();
  const cells = first + nd;
  const rows = Math.ceil(cells / 7) || 4;
  const trail = rows * 7 - cells;
  const ev = autoEvents(y, S.hol);
  const fd = (f) => (f.m === 1 && f.d === 29 && nd === 28 ? 28 : f.d);
  const fam = S.family
    .filter((f) => f.m === S.cur && f.d >= 1 && f.d <= DIM[f.m] && (!f.once || f.y === y))
    .sort((a, c) => a.d - c.d);
  const bl = fam.filter((f) => f.kind === 'b');
  const an = fam.filter((f) => f.kind === 'a');
  const list = (h, a) =>
    a.length ? `<div><h4>${h}:</h4>${a.map((f) => `<p>${esc(famLine(f, y, fd(f)))}</p>`).join('')}</div>` : '';

  const L1 = list('Anniversaries', an);
  const L2 = list('Birthdays', bl) + list('Graduations', fam.filter((f) => f.kind === 'g'));
  const cw = CW();
  const gl = 34 + cw + 16;
  const gs = GS();
  b.dataset.num = gs.num || 'm';
  const line = gs.line || 'gray';
  b.dataset.line = line[0] === '#' ? 'custom' : line;
  b.style.setProperty('--gl', line[0] === '#' ? line : 'transparent');
  b.dataset.nf = (S.style && S.style.num) || 'arial';
  b.style.setProperty('--note', noteStart() + 'px');

  const count = m.stripAt === 'row' ? 0 : m.strip?.length || 0;
  const preferEnd = m.stripAt === 'end';
  const reserve = count && (first >= count || trail >= count)
    ? (preferEnd && trail >= count || first < count ? 'end' : 'start') : '';
  // A list too long for its empty squares gets a full-width row of its own, so the grid never grows past the page.
  const paint = (spill) => {
  let lead = '', tail = '', extra = '';
  if (m.lbox) {
    // rendered in floating box
  } else if (spill || (reserve === 'start' && !trail) || (reserve === 'end' && !first)) {
    extra = L1 + L2;
  } else if (reserve === 'start') {
    tail = L1 + L2;
  } else if (reserve === 'end') {
    lead = L1 + L2;
  } else if (first && trail && L1 && L2 && Math.min(first, trail) > 1) {
    lead = L1;
    tail = L2;
  } else if (first && trail) {
    if (trail >= first) tail = L1 + L2;
    else lead = L1 + L2;
  } else if (first) {
    lead = L1 + L2;
  } else if (trail) {
    tail = L1 + L2;
  } else {
    extra = L1 + L2;
  }

  const stripMode = app.sel?.k === 'strip';
  let days = '';
  if (first) days += `<div class="lists${stripMode && !lead && !(m.strip?.length) ? ' strip-target' : ''}" data-run="start" data-room="${first}"${stripMode && !lead && !(m.strip?.length) ? ` data-hint="${first} open square${first > 1 ? 's' : ''}"` : ''} style="grid-column:span ${first};border-left:0">${lead}</div>`;
  for (let d = 1; d <= nd; d++) {
    const k = `${S.cur}-${d}`;
    const auto = (ev[k] || []).filter((e) => !m.hide[d + '|' + e.label]);
    const dsel = app.sel && app.sel.k === 'day' && app.sel.d === d;
    const items = m.days[d] || [];
    const pics = [];
    fam.filter((f) => fd(f) === d && f.img && src(f.img)).forEach((f) => pics.push({ k: 'f:' + f.id, u: src(f.img), p: m.fpos?.[f.id] }));
    items.forEach((it, i) => {
      if (it.t === 'photo') pics.push({ k: `p:${d}:${i}`, u: src(it.v), p: it.x != null ? it : null, ph: 1 });
    });
    const evs = fam.filter((f) => fd(f) === d && f.kind === 'e');
    days +=
      `<div class="day${dsel ? ' sel' : ''}" data-d="${d}" tabindex="${app.readonlyRender ? -1 : 0}" aria-label="${MONTHS[S.cur]} ${d}"${(first + d - 1) % 7 === 0 ? ' style="border-left:0"' : ''}>` +
      pics.map((q, j) => {
        const F = { s: 26, l: 46 }[GS().face] || 34;
        const P = q.p || (q.ph ? { x: 2 + j * 28, y: 30, w: 40, h: 34 } : { x: 2 + j * (F + 2), y: 2, w: F, h: F });
        return `<span class="dp${app.sel && app.sel.k === 'dp' && app.sel.key === q.k ? ' sel' : ''}" data-pk="${q.k}" style="left:${P.x}px;top:${P.y}px;width:${P.w}px;height:${P.h}px;background-image:url('${q.u}')"><i></i></span>`;
      }).join('') +
      `<span class="n">${d}</span>` +
      `<div class="its"><div class="ic">${auto.filter((e) => e.ic).map((e) => icon(e.ic)).join('')}${items.filter((i) => i.t === 'icon').map((i) => icon(i.v)).join('')}</div>` +
      auto.map((e) => `<div class="hol">${esc(holLabel(e.label, S.style))}</div>`).join('') +
      evs.map((f) => `<div class="nt" style="color:var(--ac);font-weight:700">${esc(f.name)}</div>`).join('') +
      (fam.filter((f) => fd(f) === d && f.kind === 'g').length ? `<div class="ic">${icon('grad')}</div>` : '') +
      items.filter((i) => i.t === 'note').map((i) => `<div class="nt">${esc(i.v)}</div>`).join('') +
      `</div></div>`;
  }
  if (trail) days += `<div class="lists${stripMode && !tail && !(m.strip?.length) ? ' strip-target' : ''}" data-run="end" data-room="${trail}"${stripMode && !tail && !(m.strip?.length) ? ` data-hint="${trail} open square${trail > 1 ? 's' : ''}"` : ''} style="grid-column:span ${trail}">${tail}</div>`;
  if (extra) days += `<div class="lists wide" style="grid-column:span 7;border-left:0">${extra}</div>`;

  const ownRow = m.strip?.length && m.stripAt === 'row';
  if (ownRow) days += '<div class="lists" data-run="row" data-room="7" style="grid-column:span 7"></div>';
  const er = rows + (extra ? 1 : 0) + (ownRow ? 1 : 0);
  b.innerHTML =
    (gs.sides === 'joined' ? `<div class="joined" style="left:${JOIN.x}px;top:${JOIN.y}px;width:${JOIN.w}px;height:${JOIN.h}px;background:${joinColor(p)}"></div>` : '') +
    `<div class="coll" id="coll" style="background:${p.soft};width:${cw}px">${slotsHTML(m, 'coll')}</div>` +
    `<div class="grid" style="left:${gl}px;width:${1066 - gl}px">` +
    `<div class="band" style="background:${m.frame === 'fade' ? `linear-gradient(180deg,${p.fr},${fade2(m, p)})` : p.fr};color:${m.tcol || p.band};${m.tfont ? `font-family:${(FONTS[m.tfont] || FONTS.friendly)[1]};font-weight:${['script', 'fun', 'lobster', 'sketch'].includes(m.tfont) ? 400 : 700};` : ''}">${MN(S.cur)} ${y}</div>` +
    `<div class="dow">${DOW.map((x) => `<span>${x}</span>`).join('')}</div>` +
    `<div class="days" style="grid-template-rows:repeat(${er},minmax(0,1fr));background:${squarePaper(gs.paper, p)}">${days}</div></div>` +
    (m.lbox ? `<div class="lists flist${app.sel && app.sel.k === 'lists' ? ' sel' : ''}" id="flist" style="left:${m.lbox.x}px;top:${m.lbox.y}px;width:${m.lbox.w}px;font-size:${m.lbox.size}px;background:${m.lbox.bg || 'transparent'}">${(L1 + L2) || '<p>No birthdays this month</p>'}</div>` : '') +
    `<div class="coll freec layer" style="left:0;top:0;width:1100px;height:850px;background:transparent">${slotsHTML(m, 'page')}</div>` +
    extraLayers(m, 'bot') +
    m.texts.filter((x) => x.on === 'bot').map(tboxHTML).join('');

  if (m.strip?.length) reserveListSpace(b);
  fitDays();
  };

  paint(false);
  if (!m.lbox && (first || trail) && (L1 || L2) && listsCramped()) paint(true);
  fitTexts();

  const fl = $('#flist');
  if (fl && m.lbox) {
    let fs = m.lbox.size, n = 0;
    while (fl.offsetHeight > 830 && n < 12) {
      fs -= 1;
      fl.style.fontSize = fs + 'px';
      n++;
    }
    const fy = Math.max(4, Math.min(m.lbox.y, 846 - fl.offsetHeight));
    fl.style.top = fy + 'px';
    fl.classList.toggle('over', fl.offsetHeight > 840);
  }

  drawStrip(m, b);
  if (!app.readonlyRender && bindSheetFn) bindSheetFn();
  if (!app.skipSide) app.hooks.renderSide();
  btns();
}
