import { $, DIM, FREE, MN, esc, uid } from '../core/util.js';
import { FONTS, FRAMES, MONTH_FONTS, SWATCH, fade2 } from '../core/palettes.js';
import { ICON_CATS, ICONS, bgPrev, framePrev, icon, ui } from '../core/icons.js';
import { autoEvents, holLabel } from '../core/dates.js';
import { extractPhotoColors } from '../core/color-extract.js';
import { forgetColor, myColors, rememberColor, toHex } from '../core/my-colors.js';
import { needImg } from '../render/compose.js';
import { capHTML } from '../render/sheet.js';
import { app, CW, GS, M, PAGES, changedSince, curText, isDone, lay, markFinished, pageState, pal, replacePicture, shp, slotPicture, src, tsrc } from '../state/store.js';
import { applyTLayout, dedMonth, facingMonth, pbox } from '../state/model.js';
import { change, snap } from '../state/history.js';
import { save } from '../state/persistence.js';
import { getFeatureActions, getFeatures } from '../features/registry.js';
import { gridWarning, stripActions, stripPanel } from './strip.js';
import { setPV } from './panels.js';
import { dpPos, focusText } from './interact.js';
import { hardToRead, hardToReadEl } from '../render/readable.js';
import { collageOptions, isCollage, linkWords, moveWords, planCollage, removeSlot, swapPictures, wordsOn } from '../state/collage.js';
import { freeSpot } from '../core/arrange.js';
import { stepCapSize, stepTilt, stepWidth, tiltWords } from '../core/steps.js';

const D = (k, title, body, force, ic) =>
  `<details class="grp" data-g="${k}"${app.openSec.has(k) || force ? ' open' : ''}>` +
  `<summary><span class="sl">${ic ? ui(ic, 18) : ''}${title}</span></summary><div class="gb">${body}</div></details>`;

const alignSeg = (act, cur) =>
  `<div class="seg" role="group" aria-label="Alignment">` +
  [['left', 'alignL', 'Align left'], ['center', 'alignC', 'Align center'], ['right', 'alignR', 'Align right']]
    .map(([v, ic, lb]) => `<button class="btn${cur === v ? ' on' : ''}" data-a="${act}" data-v="${v}" aria-label="${lb}" title="${lb}">${ui(ic, 18)}</button>`)
    .join('') +
  `</div>`;

// One visit to a day is one Undo step.
export function daySnap() {
  const d = app.sel && app.sel.d;
  if (!app.dayVisit || app.dayVisit.d !== d || app.dayVisit.m !== app.S.cur) app.dayVisit = { d, m: app.S.cur, snapped: false };
  if (!app.dayVisit.snapped) { snap(); app.dayVisit.snapped = true; }
}

function dayChange(fn) {
  daySnap();
  fn();
  save();
  app.hooks.render(1);
}

export function cleanDay(m, d) {
  if (!m || !m.days[d]) return;
  m.days[d] = m.days[d].filter((it) => it.t !== 'note' || (it.v || '').trim());
  if (!m.days[d].length) delete m.days[d];
}

export function focusDay(d) {
  setTimeout(() => { const c = document.querySelector(`#bot .day[data-d="${d}"]`); if (c) c.focus({ preventScroll: true }); }, 0);
}

const FONT_W = (k) => (['script', 'fun', 'lobster', 'sketch'].includes(k) ? 400 : 700);
const fontBtn = (k, cur, act) =>
  `<button class="btn${cur === k ? ' on' : ''}" data-a="${act}" data-v="${k}" style="font-family:${FONTS[k][1]};font-size:${['script', 'hand', 'sketch'].includes(k) ? 22 : 18}px;font-weight:${FONT_W(k)}">${FONTS[k][0]}</button>`;

export function recentFonts() {
  try { return JSON.parse(localStorage.getItem('calmaker-fonts') || '[]').filter((k) => FONTS[k]); } catch (e) { return []; }
}

export function rememberFont(k) {
  try { localStorage.setItem('calmaker-fonts', JSON.stringify([k, ...recentFonts().filter((x) => x !== k)].slice(0, 6))); } catch (e) {}
}

// The look's own fonts and the ones she used lately come first.
function firstFonts(cur) {
  const m = M();
  const list = [cur, ...recentFonts(), m.tfont, 'elegant', 'sans', 'hand', 'friendly'].filter((k, i, a) => k && FONTS[k] && a.indexOf(k) === i);
  return list.slice(0, 4);
}

const swatches = (act, cur, extra = []) => {
  const first = [...new Set([cur, ...extra, '#ffffff', '#222222', '#8e1d24', '#1f4e8c', '#2f6b3c'].filter(Boolean))].slice(0, 6);
  return `<div class="sw">${first.map((c) => `<button data-a="${act}" data-v="${c}" style="background:${c}" aria-label="Color ${c}" aria-pressed="${cur === c}"></button>`).join('')}</div>`;
};

// Editing my colors belongs to one color row on one selection; anywhere else the chips apply colors again.
const colorEditAt = () => `${app.S.cur}|${app.PV}|${JSON.stringify(app.sel || null)}`;
// Her own picked colors, offered next to every set of ready-made ones.
const mineChips = (act, cur, pre = '') => {
  const h = toHex(cur);
  const mine = myColors();
  if (!mine.length) return '';
  const ed = app.colorEdit;
  if (ed && ed.act === act + pre && ed.at === colorEditAt()) {
    return mine.map((c) => `<button class="rmc" data-a="myrm" data-v="${c}" style="background:${c}" title="Take this color off my list" aria-label="Take my color ${c} off the list">${ui('close', 18)}</button>`).join('') +
      `<button class="btn myed on" data-a="myedit" data-v="${act}${pre}">Done</button>`;
  }
  return mine.map((c) => `<button data-a="${act}" data-v="${pre}${c}" style="background:${c}" title="One of my colors" aria-label="My color ${c}" aria-pressed="${h === c}"></button>`).join('') +
    `<button class="btn myed" data-a="myedit" data-v="${act}${pre}" title="Take colors off my list">Edit my colors</button>`;
};
const anyColor = (key, cur, act, pre = '') =>
  `<div class="anyc">${mineChips(act, cur, pre)}<label class="cpick"><span class="rb" aria-hidden="true"></span>Any color<input type="color" data-cp="${key}" value="${toHex(cur) || '#888888'}"></label></div>`;

// What already sits on a page area, so a new photo can land in open space.
function occupied(m, which) {
  const free = FREE(app.S.cur);
  const on = (x) => free || (which === 'coll' ? lay(x) === 'coll' : which === 'top' ? lay(x) === 'top' : lay(x) !== 'top');
  const rects = m.slots.filter(on).map((x) => [x.x, x.y, x.w, x.h]);
  if (which === 'page') rects.push([CW() + 182, 34, 752 - CW(), 96]);
  const off = which === 'coll' ? 34 : 0;
  m.texts.filter((t) => (t.text || '').trim() && (free || (which === 'top') === (t.on === 'top'))).forEach((t) => {
    const el = document.querySelector(`.tbox[data-t="${t.id}"]`);
    if (el) rects.push([t.x - off, t.y - off, el.offsetWidth, el.offsetHeight]);
  });
  return rects;
}

export const placeNew = (m, which, w, h, area) => freeSpot(occupied(m, which), w, h, area);

// Words already in the collage area keep their spot when the photos are rearranged.
const wordsAt = (m) => {
  const t = m.texts.find((x) => x.on !== 'top' && (x.text || '').trim() && x.x < 34 + CW());
  return !t ? '' : t.y < 34 + 782 / 2 ? 'top' : 'bottom';
};

// Plan the complete addition before saving. An impossible fit must never
// stack pictures in a corner or partially replace the current arrangement.
function addToCollage(m, ids) {
  const slots = m.slots.map(s => ({ ...s }));
  let k = 0;
  for (const s of slots) {
    if (!s.img && lay(s) !== 'top' && k < ids.length) replacePicture(s, ids[k++]);
  }
  for (const id of ids.slice(k)) slots.push({ ...slotPicture(id), cap: '', x: 0, y: 0 });
  const options = collageOptions(m);
  if (!m.arrangement) options.room = wordsAt(m);
  const plan = planCollage({ ...m, slots }, CW(), options);
  if (!plan) return app.hooks.toast('No room. Choose fewer photos or unlock a spot. Your pictures are still in My pictures.', { warn: true });
  change(() => { Object.assign(m, plan); app.sel = null; });
  app.hooks.toast(`Made room for ${ids.length === 1 ? 'the new photo' : 'all ' + ids.length + ' photos'}. Press Undo to go back.`);
}

// A small-step row: one step less, what it is now, one step more.
const fine = (act, label, [less, lessLb], [more, moreLb], now, step = 1) =>
  `<div class="fine" role="group" aria-label="${label}">` +
  `<button class="btn" data-a="${act}" data-v="${-step}" aria-label="${lessLb}" title="${lessLb}">${less}</button>` +
  `<output>${now}</output>` +
  `<button class="btn" data-a="${act}" data-v="${step}" aria-label="${moreLb}" title="${moreLb}">${more}</button></div>`;

const tog = (act, on, label, cls = 'wide') =>
  `<button class="btn ${cls} tog${on ? ' on' : ''}" data-a="${act}" aria-pressed="${!!on}">${ui(on ? 'boxOn' : 'boxOff', 20)}${label}</button>`;

const foot = (inner) => `<div class="sfoot">${inner}</div>`;
const doneFoot = (rm) =>
  foot(`<button class="btn main wide" data-a="done">${ui('check', 20)}Done</button>${rm ? `<button class="rmlink" data-a="${rm[0]}">${rm[1]}</button>` : ''}`);

const dayTitle = (d) => new Date(app.S.year, app.S.cur, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

function nextPage() {
  const ORD = PAGES();
  return ORD[ORD.indexOf(app.S.cur) + 1];
}

function monthBar(m) {
  const S = app.S;
  const nm = MN(S.cur);
  const nx = nextPage();
  const goNext = nx != null ? `<button class="btn wide" data-a="gonext">Go to ${MN(nx)} ${ui('right', 18)}</button>` : '';
  if (isDone(m)) {
    return foot(
      `<div class="fin done">` +
      `<div class="fin-row"><b>${ui('check', 18)}${nm} finished</b>` +
      (changedSince(m)
        ? `<span class="changed-pill">Edited</span></div><div class="grid2 ctr fin-acts"><button class="btn" data-a="refin">Still finished</button><button class="btn" data-a="unfin">Reopen</button></div>`
        : `<button class="btn fin-sm" data-a="unfin">Reopen</button></div>`) +
      `</div>` + goNext
    );
  }
  return foot(`<button class="btn wide" data-a="fin">${ui('check', 18)}Mark ${nm} finished</button>` + goNext);
}

function nextStep(m) {
  const S = app.S;
  if (S.demo || isDone(m)) return '';
  const card = (t, a, l) => `<div class="nextcard"><b>${t}</b>${a ? `<button class="btn wide" data-a="${a}">${l}</button>` : ''}</div>`;
  const st = pageState(S.cur);
  const nm = MN(S.cur);
  if (FREE(S.cur)) {
    if (st === 'ready') return card(`${nm} looks ready. Mark it finished?`, 'fin', `Mark ${nm.toLowerCase()} finished`);
    return '';
  }
  const empty = (L) => m.slots.filter((x) => !x.img && lay(x) === L).length;
  if (app.PV === 'top') {
    if (!m.top && !m.tlay) return card('Next: add the big picture', 'toppick', 'Choose the big picture');
    if (empty('top')) return card(`Next: fill ${empty('top') === 1 ? 'the empty photo spot' : `the ${empty('top')} empty photo spots`}`, 'fill', 'Fill empty photo spots');
    if (empty('coll')) return card('Next: the calendar page', 'tabbot', 'Go to the calendar page');
  } else {
    if (empty('coll')) return card(`Next: fill ${empty('coll') === 1 ? 'the empty photo spot' : `the ${empty('coll')} empty photo spots`}`, 'fill', 'Fill empty photo spots');
    if (!m.top && !m.tlay) return card('Next: the picture page', 'tabtop', 'Go to the picture page');
  }
  if (st === 'ready') return card(`${nm} looks ready. Mark it finished?`, 'fin', `Mark ${nm} finished`);
  return '';
}

// What already shows this symbol on a day: a holiday's label, 'you' for one added by hand, or ''.
function shownIcon(m, d, k) {
  const S = app.S;
  const norm = (x) => (x === 'cap' ? 'grad' : x);
  const h = (autoEvents(S.year, S.hol)[`${S.cur}-${d}`] || []).find((e) => e.ic && norm(e.ic) === norm(k) && !m.hide[d + '|' + e.label]);
  if (h) return holLabel(h.label, S.style);
  return (m.days[d] || []).some((it) => it.t === 'icon' && norm(it.v) === norm(k)) ? 'you' : '';
}

function dayPanel(m, d) {
  const S = app.S;
  const nd = new Date(S.year, S.cur + 1, 0).getDate();
  const items = m.days[d] || [];
  const auto = autoEvents(S.year, S.hol)[`${S.cur}-${d}`] || [];
  const fam = S.family.filter((f) => f.m === S.cur && f.d === d && (!f.once || f.y === S.year) && (f.name || '').trim());
  const notes = items.map((it, i) => [it, i]).filter(([it]) => it.t === 'note');
  const hasNoteText = notes.some(([it]) => (it.v || '').trim());
  const cell = document.querySelector(`#bot .day[data-d="${d}"]`);
  const over = cell && cell.classList.contains('over');
  const kinds = { b: 'Birthday', a: 'Anniversary', g: 'Graduation', e: 'Important date' };
  const symCat = app.symCat || 'all';
  const catObj = ICON_CATS.find((c) => c[0] === symCat) || ICON_CATS[0];
  return (
    `<div class="shead day-head"><h2>${dayTitle(d)}</h2>` +
    `<div class="day-nav"><button class="btn" data-a="daystep" data-v="-1" aria-label="Previous day" title="Previous day"${d <= 1 ? ' disabled' : ''}>${ui('left', 16)}</button>` +
    `<button class="btn" data-a="daystep" data-v="1" aria-label="Next day" title="Next day"${d >= nd ? ' disabled' : ''}>${ui('right', 16)}</button></div></div>` +
    `<label for="dn0">${notes.length > 1 ? 'Your notes for this day' : 'Your note for this day'}</label>` +
    (notes.length
      ? notes.map(([it, i], j) => `<textarea class="dnote" id="dn${j}" data-i="${i}" rows="2" aria-label="Note ${j + 1}">${esc(it.v)}</textarea>`).join('')
      : `<textarea class="dnote" id="dn0" data-i="new" rows="2" placeholder="like Choir concert 7pm"></textarea>`) +
    `<div class="grid2 ctr day-note-acts"${hasNoteText ? '' : ' hidden'}><button class="btn" data-a="dayaddnote">Add note</button><button class="btn" data-a="dayrepeat" title="Save this note into Important dates so it repeats every year">${ui('repeat', 16)}Every year</button></div>` +
    (over
      ? `<div class="dayover"><b>Some words in this square are cut off.</b><span>Shorten the note, give the calendar more room, or print it cut off.</span>` +
        ((GS().wide || 'm') !== 'w' ? `<button class="btn wide" data-a="gset" data-v="wide:w">Give the calendar more room</button>` : '') +
        tog('daycut', m.cutOk && m.cutOk[d], 'Print it cut off') + `</div>`
      : '') +
    (fam.length || auto.length || items.some((it) => it.t !== 'note')
      ? `<div class="sublbl">Also on this day</div><div class="also">` +
        fam.map((f) => `<div class="it"><span>${kinds[f.kind]}: ${esc(f.name)}<br><small class="note">From Important dates${f.img ? ', shows a picture' : ''}</small></span><button class="btn" data-a="family">Change</button></div>`).join('') +
        auto.map((e) => {
          const hid = m.hide[d + '|' + e.label];
          return `<div class="it${hid ? ' off' : ''}">${e.ic ? icon(e.ic) : ''}<span>${esc(holLabel(e.label, S.style))}</span><button class="btn" data-a="dayhide" data-v="${esc(e.label)}">${hid ? 'Show it' : 'Hide it'}</button></div>`;
        }).join('') +
        items.map((it, i) =>
          it.t === 'icon'
            ? `<div class="it">${icon(it.v)}<span>${ICONS[it.v === 'cap' ? 'grad' : it.v]?.[0] || 'Symbol'}</span><button class="btn" data-a="dayrm" data-v="${i}">Remove</button></div>`
            : it.t === 'photo'
              ? `<div class="it"><i style="width:44px;height:34px;border-radius:4px;background:url('${src(it.v)}') center/cover;flex:none"></i><span>Picture</span><button class="btn" data-a="dayrm" data-v="${i}">Remove</button></div>`
              : ''
        ).join('') +
        `</div>`
      : '') +
    `<div class="grid2 ctr"><button class="btn" data-a="daypic">Add a picture</button><button class="btn${app.symOpen ? ' on' : ''}" data-a="daysym">Add a symbol</button></div>` +
    (app.symOpen
      ? `<div class="symcats" role="group" aria-label="Symbol categories">${ICON_CATS.map(([ck, cl]) =>
          `<button class="btn${symCat === ck ? ' on' : ''}" data-a="symcat" data-v="${ck}">${cl}</button>`
        ).join('')}</div>` +
        `<div class="symgrid">${catObj[2].map((k) => {
          const v = ICONS[k];
          if (!v) return '';
          const has = shownIcon(m, d, k);
          return `<button data-a="dayaddsym" data-v="${k}" class="${has ? 'on' : ''}" title="${v[0]}${has ? ' (already on this day)' : ''}" aria-label="${v[0]}${has ? ', already on this day' : ''}">${icon(k)}<span>${v[0]}</span></button>`;
        }).join('')}</div>`
      : '') +
    doneFoot()
  );
}

function wherePanel(m) {
  const S = app.S;
  const top = app.PV !== 'bot';
  const btn = (a, t, sub) => `<button class="btn" data-a="${a}"><span><b>${t}</b><br><small class="note">${sub}</small></span></button>`;
  return (
    `<div class="shead"><h2>${ui('photo', 20)}Add a photo</h2></div>` +
    `<p>${top ? 'Where should the photo go?' : 'Where on the calendar page?'}</p>` +
    `<div class="where">` +
    (top
      ? btn('toppick', 'Instead of the big picture', 'It becomes the big picture') + btn('addinset', 'On top of the big picture', 'A small photo you can move anywhere')
      : btn('addslotpic', 'In a collage spot', m.slots.some((x) => !x.img && lay(x) === 'coll') ? 'It goes in the first empty spot' : 'A new spot in the collage') + btn('strip', 'In empty squares', 'Pictures fit around your dates') + btn('addpage', 'Anywhere on the page', 'Even on the calendar squares')) +
    `</div>` +
    foot(`<button class="btn wide" data-a="cancelwhere">Cancel</button>`)
  );
}

export function renderSide() {
  if (app.colorEdit && app.colorEdit.at !== colorEditAt()) app.colorEdit = null;
  const S = app.S;
  const m = M();
  const side = $('#side');
  const p = pal(m);
  let h = '';
  const tx = curText();

  if (app.sel?.k === 'strip') {
    h = stripPanel(m) + doneFoot();
  } else if (tx) {
    const more = D('tmore', 'More options',
      `<div class="sublbl">Box behind words</div>` +
      `<div class="grid2 ctr">${[['', 'None', 'transparent'], ['rgba(255,255,255,.85)', 'White', '#ffffff'], ['main', 'Main color', p.fr], ['rgba(0,0,0,.45)', 'Dark', '#333333']].map(([v, l, c]) => {
        const on = v === 'main' ? tx.bg === p.fr : (tx.bg || '') === v;
        return `<button class="btn${on ? ' on' : ''}" data-a="tbg" data-v="${v}"><i class="chipdot" style="background:${c}"></i>${l}</button>`;
      }).join('')}</div>` +
      anyColor('tbg', tx.bg, 'tbg') +
      `<div class="sublbl">Letter outline</div>` +
      `<div class="grid2 ctr">${[['', 'None', 'transparent'], ['#ffffff', 'White', '#ffffff'], ['#000000', 'Black', '#000000'], ['main', 'Main color', p.fr]].map(([v, l, c]) => {
        const on = v === 'main' ? tx.outline === p.fr : (tx.outline || '') === v;
        return `<button class="btn${on ? ' on' : ''}" data-a="toutline" data-v="${v}"><i class="chipdot" style="background:${c}"></i>${l}</button>`;
      }).join('')}</div>` +
      anyColor('toutline', tx.outline, 'toutline') +
      tog('tshadow', tx.shadow, 'Shadow behind the letters') +
      `<div class="sublbl">Tilt</div>` +
      `<div class="seg"><button class="btn" data-a="trot" data-v="-5" aria-label="Tilt left" title="Tilt left">${ui('rotL', 18)}Left</button><button class="btn" data-a="trot" data-v="0">Straight</button><button class="btn" data-a="trot" data-v="5" aria-label="Tilt right" title="Tilt right">Right${ui('rotR', 18)}</button></div>` +
      fine('trot', 'Tilt a little', [`${ui('rotL', 18)}1°`, 'Tilt 1 degree more to the left'], [`1°${ui('rotR', 18)}`, 'Tilt 1 degree more to the right'], tiltWords(tx.rot)) +
      `<div class="sublbl">Line up the lines</div>${alignSeg('talign', tx.align || 'center')}` +
      `<div class="sublbl">Nudge</div>` +
      `<div class="icbar"><button class="btn" data-a="mv" data-v="-10,0" aria-label="Left" title="Nudge left">◀</button><button class="btn" data-a="mv" data-v="0,-10" aria-label="Up" title="Nudge up">▲</button><button class="btn" data-a="mv" data-v="0,10" aria-label="Down" title="Nudge down">▼</button><button class="btn" data-a="mv" data-v="10,0" aria-label="Right" title="Nudge right">▶</button></div>` +
      `<div class="grid2">${tog('tbub', tx.bubble, 'Speech bubble', '')}<button class="btn${tx.vert ? ' on' : ''}" data-a="tvert">${ui('text', 18)}${tx.vert ? 'Side by side' : 'Stacked letters'}</button></div>` +
      (tx.vert ? '' : `<div class="sublbl">Line width</div><div class="seg"><button class="btn" data-a="twid" data-v="-1">Narrower</button><button class="btn" data-a="twid" data-v="1">Wider</button>${tx.w ? '<button class="btn" data-a="twid" data-v="0">Auto</button>' : ''}</div>` +
        `<div class="seg wraps"><button class="btn" data-a="twidby" data-v="-10">A little narrower</button><button class="btn" data-a="twidby" data-v="10">A little wider</button></div>`) +
      (tx.bg && !tx.bubble ? `<div class="sublbl">Box corners</div><div class="seg"><button class="btn${!tx.sq ? ' on' : ''}" data-a="tsq" data-v="0">Rounded</button><button class="btn${tx.sq ? ' on' : ''}" data-a="tsq" data-v="1">Square</button></div>` : '') +
      `<div class="grid2"><button class="btn" data-a="tcopy">${ui('copy', 18)}Copy</button><button class="btn${tx.lock ? ' on' : ''}" data-a="tlock">${ui(tx.lock ? 'unlock' : 'lock', 18)}${tx.lock ? 'Unlock' : 'Lock'}</button></div>`,
      false, 'sliders'
    );
    const qstyles = [
      ['mag', 'Magazine', 'font-family:"Playfair Display",serif;font-style:italic;color:#222;background:#f8f5ef'],
      ['sticker', 'Sticker', `font-family:"Great Vibes",cursive;color:${p.fr};background:#fff;transform:rotate(-2deg)`],
      ['outline', 'Outlined', 'font-family:"Alfa Slab One",serif;color:#f5c542;background:#3a4a5c'],
      ['hand', 'Note', 'font-family:"Caveat",cursive;color:#2a2522;background:#fff8dc'],
      ['ribbon', 'Ribbon', `font-family:"Baloo 2",sans-serif;color:#fff;background:${p.fr}`],
      ['bub', 'Bubble', 'font-family:"Comic Neue",cursive;color:#222;background:#fff']
    ];
    h =
      `<div class="shead"><h2>${ui('text', 20)}Words</h2></div>` +
      `<label for="twords">Your words</label>` +
      `<textarea id="twords" rows="3">${esc(tx.text)}</textarea>` +
      `<p>Drag the blue handle (or tap &amp; drag on touch) to move.</p>` +
      `<div class="sublbl">Quick styles</div>` +
      `<div class="tiles3 qstyles">${qstyles.map(([k, l, st]) => `<button class="btn qst" data-a="tpreset" data-v="${k}" style="${st}">${l}</button>`).join('')}</div>` +
      `<div class="seg"><button class="btn" data-a="tsmall">A− Smaller</button><button class="btn" data-a="tbig">A+ Bigger</button></div>` +
      `<div class="sublbl">Letters</div>` +
      `<div class="fonts">${firstFonts(tx.font).map((k) => fontBtn(k, tx.font, 'tfont')).join('')}</div>` +
      D('tfonts', 'More fonts', `<div class="fonts">${Object.keys(FONTS).map((k) => fontBtn(k, tx.font, 'tfont')).join('')}</div>`, false, 'text') +
      `<div class="sublbl">Color</div>` +
      swatches('tcolor', tx.color, [p.fr]) +
      anyColor('tcolor', tx.color, 'tcolor') +
      D('tcolors', 'More colors',
        `<div class="sw">${SWATCH.map((c) => `<button data-a="tcolor" data-v="${c}" style="background:${c}" aria-label="Color ${c}" aria-pressed="${tx.color === c}"></button>`).join('')}</div>`,
        false, 'palette'
      ) +
      (hardToReadEl(S, S.cur, tx)
        ? `<div class="readhint" role="note"><b>These words may be hard to read here.</b><span>The letters are close to the color behind them. Fine to leave if you like it.</span>` +
          `<button class="btn wide" data-a="tfix">Make them easy to read</button>` +
          `<button class="btn wide" data-a="tbg" data-v="rgba(255,255,255,.85)">Put a white box behind</button></div>`
        : '') +
      `<button class="btn wide" data-a="tcenter">${ui('alignC', 18)}Center ${tx.on === 'bot' ? 'on the collage' : 'on the page'}</button>` +
      more +
      doneFoot(['tdel', 'Remove these words']);
  } else if (app.sel && app.sel.k === 'day') {
    h = dayPanel(m, app.sel.d);
  } else if (app.sel && app.sel.k === 'dp') {
    const isP = app.sel.key.startsWith('p:');
    h =
      `<div class="shead"><h2>${ui('photo', 20)}${isP ? dayTitle(+app.sel.key.split(':')[1]) : 'Birthday picture'}</h2></div>` +
      `<p>Drag the picture to move it. Drag the blue corner dot to make it bigger or smaller.</p>` +
      `<div class="seg"><button class="btn" data-a="dsmall">${ui('zoomOut', 18)}Smaller</button><button class="btn" data-a="dbig">${ui('zoomIn', 18)}Bigger</button></div>` +
      `<button class="btn wide" data-a="dreset">${ui('reset', 18)}Put it back where it was</button>` +
      (isP ? '' : `<p>This birthday picture comes from Important dates.</p><button class="btn wide" data-a="family">${ui('list', 18)}Important dates</button>`) +
      doneFoot(isP ? ['ddel', 'Remove this picture'] : null);
  } else if (app.sel && app.sel.k === 'top') {
    h =
      `<div class="shead"><h2>${ui('photo', 20)}Big picture</h2></div>` +
      `<button class="btn main wide" data-a="toppick">${ui('photo', 18)}${m.top ? 'Change the picture' : 'Choose the big picture'}</button>` +
      (m.top
        ? `<div class="sublbl">Crop and zoom</div>` +
          `<div class="seg"><button class="btn" data-a="tzout">${ui('zoomOut', 18)}Zoom out</button><button class="btn" data-a="tzin">${ui('zoomIn', 18)}Zoom in</button></div>` +
          `<button class="btn wide${app.cropMode ? ' on' : ''}" data-a="tcrop">${ui('crop', 18)}${app.cropMode ? 'Done moving the picture' : 'Move the picture inside the frame'}</button>` +
          (app.cropMode ? '<p>Drag on the picture to slide it.</p>' : '') +
          (m.tz || m.tpx != null || m.tpy != null ? `<button class="btn wide" data-a="treset">${ui('reset', 18)}Undo the crop</button>` : '')
        : '') +
      `<p>You can also drop a photo file straight onto the page.</p>` +
      doneFoot(m.top ? ['topdel', 'Remove the big picture'] : null);
  } else if (app.sel && app.sel.k === 'lists') {
    const lb = m.lbox;
    h =
      `<div class="shead"><h2>${ui('list', 20)}Birthday list</h2></div>` +
      `<p>Where should this month's list go?</p>` +
      `<button class="btn tool${!lb ? ' on' : ''}" data-a="lpos" data-v="auto">${ui('grid', 18)}In the empty squares</button>` +
      `<button class="btn tool${lb && lb.x < 34 + CW() ? ' on' : ''}" data-a="lpos" data-v="coll">${ui('layout', 18)}In a box on the collage</button>` +
      `<button class="btn tool${lb && lb.x >= 34 + CW() ? ' on' : ''}" data-a="lpos" data-v="free">${ui('move', 18)}In a box I can move</button>` +
      (lb
        ? `<div class="sublbl">Size and width</div>` +
          `<div class="seg"><button class="btn" data-a="lsize" data-v="-1.5">A−</button><button class="btn" data-a="lsize" data-v="1.5">A+</button><button class="btn" data-a="lwid" data-v="-30">Narrow</button><button class="btn" data-a="lwid" data-v="30">Wide</button></div>` +
          `<div class="sublbl">Box color</div>` +
          `<div class="seg">${[['', 'None'], ['rgba(255,255,255,.92)', 'White'], ['main', 'Theme']].map(([v, l]) => `<button class="btn${(v === 'main' ? lb.bg === p.soft : (lb.bg || '') === v) ? ' on' : ''}" data-a="lbg" data-v="${v}">${l}</button>`).join('')}</div>`
        : '<p>When the list doesn\'t fit the empty squares, it gets a row of its own under the calendar. Or put it in a box.</p>') +
      `<button class="btn wide" data-a="family">${ui('list', 18)}Change names and dates</button>` +
      doneFoot();
  } else if (app.sel && app.sel.k === 'slot' && m.slots[app.sel.i]) {
    const s = m.slots[app.sel.i];
    const hasCap = !!(s.cap || '').trim();
    const swaps = !FREE(S.cur) && s.img && !s.lock && isCollage(s) ? m.slots.map((other, i) =>
      other !== s && isCollage(other) && other.img && !other.lock
        ? `<button class="btn" data-a="swap" data-v="${i}" aria-label="Swap with ${esc(other.cap || 'photo ' + (i + 1))}" style="background-image:url('${tsrc(other.img)}')"></button>` : '').join('') : '';
    h =
      `<div class="shead"><h2>${ui('photo', 20)}Photo</h2></div>` +
      `<button class="btn main wide" data-a="spick">${ui('photo', 18)}${s.img ? 'Change the photo' : 'Choose a photo'}</button>` +
      (s.img && isCollage(s) && !FREE(S.cur) && !s.lock
        ? `<button class="btn wide" data-a="feature">${ui('layout', 19)}${s.featured ? 'Adjust main photo layout' : 'Make this the main photo'}</button>` +
          (s.labels?.length || wordsOn(m, s).length ? tog('linkwords', s.labels?.length, 'Keep words with photo') : '') : '') +
      (s.lock ? '<button class="btn wide" data-a="slock">Unlock to move or resize</button>' : '') +
      (lay(s) === 'page' && s.img ? '<button class="btn wide" data-a="strip">Pictures in empty squares</button>' : '') +
      (s.img && FREE(S.cur) && !s.tl ? `<button class="btn wide" data-a="sfill">${ui('frame', 18)}Fill the whole page</button>` : '') +
      (s.img ? `<button class="btn wide${app.cropMode ? ' on' : ''}" data-a="scrop">${ui('crop', 18)}${app.cropMode ? 'Done framing photo' : 'Move & zoom inside frame'}</button>` +
        (app.cropMode
          ? `<div class="cropbox"><p>Drag photo to slide it, or pinch / tap below to zoom.</p>` +
            `<div class="seg"><button class="btn" data-a="szout">${ui('zoomOut', 18)}Zoom out</button><button class="btn" data-a="szin">${ui('zoomIn', 18)}Zoom in</button><button class="btn" data-a="sreset">Reset</button></div></div>`
          : '') : '') +
      `<label for="scap">Caption on the photo</label><input type="text" id="scap" value="${esc(s.cap)}" placeholder="like June 2025">` +
      (s.img
        ? D('capfmt', 'Caption style',
            `<div class="seg"><button class="btn${s.capPos !== 'bottom' ? ' on' : ''}" data-a="scappos" data-v="top">${ui('topBar', 17)}Top</button><button class="btn${s.capPos === 'bottom' ? ' on' : ''}" data-a="scappos" data-v="bottom">${ui('botBar', 17)}Bottom</button></div>` +
            `<div class="seg">${[['', 'No box'], ['#ffffff', 'White'], ['main', 'Color']].map(([v, l]) => `<button class="btn${(v === 'main' ? s.capBg === p.fr : (s.capBg || '') === v) ? ' on' : ''}" data-a="scapbg" data-v="${v}">${l}</button>`).join('')}</div>` +
            anyColor('scapbg', s.capBg, 'scapbg') +
            fine('scapsz', 'Caption size', ['A−', 'Smaller caption'], ['A+', 'Bigger caption'], `Size ${s.capSize || 16}`) +
            alignSeg('scapal', s.capAl || 'center') +
            `<div class="sw">${['#ffffff', '#222222', '#c2183a', '#2f6b3c', '#1f4e8c', '#f2c230'].map((c) => `<button data-a="scapcol" data-v="${c}" style="background:${c}" aria-label="Words color ${c}" aria-pressed="${(s.capCol || '') === c}"></button>`).join('')}</div>` +
            anyColor('scapcol', s.capCol, 'scapcol'),
            hasCap, 'text'
          )
        : '') +
      (s.img
        ? D('shape', 'Size, shape & touch-up',
            `<div class="seg"><button class="btn" data-a="ssmall">Smaller</button><button class="btn" data-a="sbig">Bigger</button></div>` +
            (s.tl ? `<button class="btn wide" data-a="sfill">Fill the spot again</button>` : '') +
            `<div class="tiles3">${[
              ['rect', 'Square', '<rect x="3" y="5" width="18" height="14"/>'],
              ['rounded', 'Rounded', '<rect x="3" y="5" width="18" height="14" rx="4"/>'],
              ['oval', 'Oval', '<ellipse cx="12" cy="12" rx="9" ry="8"/>'],
              ['arch', 'Arch', '<path d="M4 21V11a8 8 0 0 1 16 0v10Z"/>'],
              ['heart', 'Heart', '<path d="M12 21S3 15 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 6-9 12-9 12Z"/>'],
              ['star', 'Star', '<path d="m12 2 3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9Z"/>']
            ].map(([k, l, d]) => `<button class="btn tile${shp(s) === k ? ' on' : ''}" data-a="sshape" data-v="${k}"><svg viewBox="0 0 24 24" fill="currentColor" stroke="none">${d}</svg>${l}</button>`).join('')}</div>` +
            tog('sbord', !s.nob, 'White border') +
            tog('contain', s.contain, 'Show the whole picture') +
            `<div class="grid2"><button class="btn" data-a="srot90">${ui('rotR', 18)}Rotate 90°</button><button class="btn${s.bright ? ' on' : ''}" data-a="sbright">${ui('sun', 18)}Brighten</button></div>` +
            `<div class="sublbl">Scrapbook tilt</div>` +
            `<div class="seg"><button class="btn${s.tilt === -4 ? ' on' : ''}" data-a="stilt" data-v="-4">Left</button><button class="btn${!s.tilt ? ' on' : ''}" data-a="stilt" data-v="0">Straight</button><button class="btn${s.tilt === 4 ? ' on' : ''}" data-a="stilt" data-v="4">Right</button></div>` +
            fine('stiltby', 'Tilt a little', [`${ui('rotL', 18)}1°`, 'Tilt 1 degree more to the left'], [`1°${ui('rotR', 18)}`, 'Tilt 1 degree more to the right'], tiltWords(s.tilt)) +
            `<div class="sublbl">Zoom inside the frame</div>` +
            `<div class="seg"><button class="btn" data-a="szout">${ui('zoomOut', 18)}Zoom out</button><button class="btn" data-a="szin">${ui('zoomIn', 18)}Zoom in</button></div>`,
            false, 'frame'
          )
        : `<div class="seg"><button class="btn" data-a="ssmall">Smaller</button><button class="btn" data-a="sbig">Bigger</button></div>` +
          (FREE(S.cur) || s.tl ? `<button class="btn wide" data-a="sfill">${s.tl ? 'Fill the spot again' : 'Fill the whole page'}</button>` : '')) +
      (swaps ? D('swap', 'Swap with another photo', `<p style="font-size:15px">Tap a photo below, or drag one photo right onto another.</p><div class="strip-picks">${swaps}</div>`, false, 'photo') : '') +
      D('arr', 'More options',
        `<div class="sublbl">Nudge photo</div>` +
        `<div class="icbar"><button class="btn" data-a="smv" data-v="-8,0" aria-label="Nudge left" title="Nudge left">◀</button><button class="btn" data-a="smv" data-v="0,-8" aria-label="Nudge up" title="Nudge up">▲</button><button class="btn" data-a="smv" data-v="0,8" aria-label="Nudge down" title="Nudge down">▼</button><button class="btn" data-a="smv" data-v="8,0" aria-label="Nudge right" title="Nudge right">▶</button></div>` +
        `<div class="grid2"><button class="btn" data-a="sfront">${ui('front', 18)}To the front</button><button class="btn" data-a="sback">${ui('back', 18)}To the back</button><button class="btn" data-a="scopy">${ui('copy', 18)}Copy</button><button class="btn${s.lock ? ' on' : ''}" data-a="slock">${ui(s.lock ? 'unlock' : 'lock', 18)}${s.lock ? 'Unlock' : 'Lock'}</button></div>`,
        false, 'sliders'
      ) +
      doneFoot(['sdel', s.img ? 'Remove this photo' : 'Remove this empty spot']);
  } else if (app.addWhere) {
    h = wherePanel(m);
  } else {
    const featureSide = getFeatures().map((f) => (f.renderSide ? f.renderSide(m, app.sel) : '')).join('');
    const pageName = FREE(S.cur) ? MN(S.cur).toLowerCase() : 'this month';
    const moreSec = D('more', 'More options',
      `<button class="btn tool" data-a="family">${ui('list', 18)}Important dates</button>` +
      `<button class="btn tool" data-a="looks">${ui('palette', 18)}The look of the whole calendar</button>` +
      `<button class="btn tool" data-a="newyear">${ui('cal', 18)}Start another year from this one</button>` +
      `<div class="sublbl">Dedication page</div>` +
      (S.ded
        ? `<div class="seg"><button class="btn${S.dedAt === 'front' ? ' on' : ''}" data-a="dedat" data-v="front">After the cover</button><button class="btn${S.dedAt !== 'front' ? ' on' : ''}" data-a="dedat" data-v="end">Before the back</button></div>` +
          `<button class="btn tool" data-a="dedtog">${ui('trash', 18)}Take out the dedication page</button>`
        : `<button class="btn tool" data-a="dedtog" data-v="front">${ui('text', 18)}Add a letter right after the cover</button>` +
          `<button class="btn tool" data-a="dedtog" data-v="end">${ui('text', 18)}Add a letter before the back cover</button>`) +
      `<button class="btn danger-soft wide" data-a="reset">${ui('reset', 18)}Start ${pageName} over</button>`,
      false, 'sliders'
    );
    const topIm = m.top ? needImg(src(m.top)) : null;
    const photoPalette = topIm ? extractPhotoColors(topIm, 4) : [];
    const photoMatch = photoPalette.length
      ? `<div class="photo-pal"><span class="sublbl">Match your photo</span><div class="sw sw4">${photoPalette.map((c) => `<button data-a="matchcol" data-v="${c}" style="background:${c}" title="Match main color to ${c}" aria-label="Match main color to ${c}" aria-pressed="${p.fr.toLowerCase() === c.toLowerCase()}"></button>`).join('')}</div></div>`
      : '';
    const colors =
      `<div class="cprow"><div class="cpchip"><label for="mc">Main</label><input type="color" id="mc" value="${p.fr}"></div><div class="cpchip"><label for="pc">Paper</label><input type="color" id="pc" value="${p.paper || '#ffffff'}"></div></div>` +
      (myColors().length ? `<div class="photo-pal"><span class="sublbl">My colors</span><div class="anyc">${mineChips('mymain', p.fr)}</div></div>` : '') +
      photoMatch +
      `<button class="btn tool" data-a="colors">${ui('palette', 19)}More colors</button>`;
    const ns = nextStep(m);
    const hasEmpty = (FREE(S.cur) ? m.slots : m.slots.filter((x) => (app.PV === 'bot' ? lay(x) !== 'top' : lay(x) === 'top'))).some((x) => !x.img);
    const nextHasFill = ns.includes('data-a="fill"');
    const adds =
      `<section><div class="stitle">Add</div><div class="tiles">` +
      `<button class="btn tile" data-a="addwords">${ui('text', 26)}Add words</button>` +
      `<button class="btn tile" data-a="addphoto">${ui('photo', 26)}Add a photo</button></div>` +
      (hasEmpty
        ? `${nextHasFill ? '' : `<button class="btn tool" data-a="fill">${ui('fill', 19)}Fill empty photo spots</button>`}<button class="btn tool" data-a="rmempty">${ui('trash', 19)}Remove empty spots</button>`
        : `<button class="btn tool" data-a="fill">${ui('fill', 19)}Add several photos at once</button>`) +
      `</section>`;

    if (FREE(S.cur)) {
      const bg = m.bg || 'none';
      h =
        `<div class="hint">${ui('spark', 18)}<span>Tap anything on the page to change it.</span></div>` +
        ns + adds +
        (S.cur === 15 ? `<p>This page faces your letter when the calendar hangs, so every page prints on the right side. Fill it with photos, or leave it plain.</p>` : '') +
        (S.cur === 14 ? `<p>Leave it blank to write by hand later, type here, or add a photo of your letter and choose Fill the whole page.</p>` : '') +
        `<section><div class="stitle">Background</div>` +
        `<div class="tiles">${[['none', 'Plain'], ['frame', 'Border'], ['stripes', 'Striped'], ['full', 'Full color']].map(([k, l]) => `<button class="btn tile prev${bg === k ? ' on' : ''}" data-a="bgset" data-v="${k}">${bgPrev(k, p)}${l}</button>`).join('')}</div>` +
        colors + `</section>` +
        featureSide + moreSec + monthBar(m);
    } else if (app.PV !== 'bot') {
      h =
        `<div class="hint">${ui('spark', 18)}<span>Tap anything on the page to change it, or drop photos right on.</span></div>` +
        ns + adds +
        `<section><div class="stitle">This page</div>` +
        `<button class="btn tool" data-a="tlayout">${ui('frame', 19)}Picture arrangement</button>` +
        `<div class="sublbl">Frame</div>` +
        `<div class="tiles3">${FRAMES.map(([k, l]) => `<button class="btn tile prev${(m.frame || 'plain') === k ? ' on' : ''}" data-a="frame" data-v="${k}" title="${l}">${framePrev(k, m, p)}${l.split(' ')[0]}</button>`).join('')}</div>` +
        (m.frame === 'fade' ? `<div class="cpchip"><label for="fc2">Second color</label><input type="color" id="fc2" value="${fade2(m, p)}"></div>` : '') +
        `<div class="sublbl">Words under the picture</div>${alignSeg('capal', m.capAlign || 'center')}` +
        tog('capwrap', m.capWrap, 'Allow two lines') +
        `<div class="sublbl">Colors</div>` + colors + `</section>` +
        featureSide + moreSec + monthBar(m);
    } else {
      h =
        `<div class="hint">${ui('spark', 18)}<span>Tap a day to write on it. Tap a photo to change it.</span></div>` +
        gridWarning(m) + ns + adds +
        `<section><div class="stitle">This page</div>` +
        `<button class="btn tool" data-a="layout">${ui('layout', 19)}Collage arrangement</button>` +
        `<button class="btn tool" data-a="strip">${ui('photo', 19)}Pictures in empty squares</button>` +
        `<button class="btn tool" data-a="lists">${ui('list', 19)}Birthday list</button>` +
        D('mtitle', 'Month banner',
          `<div class="fonts">${MONTH_FONTS.map((k) => `<button class="btn${(m.tfont || 'friendly') === k ? ' on' : ''}" data-a="tfontm" data-v="${k}" style="font-family:${FONTS[k][1]};font-weight:${FONT_W(k)};font-size:19px">${MN(S.cur)}</button>`).join('')}</div>` +
          `<div class="sublbl">Letter color</div><div class="seg">${[['', 'White'], ['main', 'Main'], ['#2a2a2a', 'Dark']].map(([v, l]) => `<button class="btn${(v === 'main' ? m.tcol === p.ac : (m.tcol || '') === v) ? ' on' : ''}" data-a="tcolm" data-v="${v}">${l}</button>`).join('')}</div>` +
          anyColor('tcolm', m.tcol, 'tcolm'),
          false, 'text'
        ) +
        D('gridset', 'Calendar squares',
          `<div class="sublbl">Day numbers</div><div class="seg">${[['s', 'Small'], ['m', 'Normal'], ['l', 'Large']].map(([k, l]) => `<button class="btn${(GS().num || 'm') === k ? ' on' : ''}" data-a="gset" data-v="num:${k}">${l}</button>`).join('')}</div>` +
          `<div class="sublbl">Calendar width</div><div class="seg">${[['n', 'Less'], ['m', 'Normal'], ['w', 'More']].map(([k, l]) => `<button class="btn${(GS().wide || 'm') === k ? ' on' : ''}" data-a="gset" data-v="wide:${k}">${l}</button>`).join('')}</div>` +
          `<div class="sublbl">Photos and calendar</div><div class="seg">${[['apart', 'Apart'], ['joined', 'Joined']].map(([k, l]) => `<button class="btn${(GS().sides || 'apart') === k ? ' on' : ''}" data-a="gset" data-v="sides:${k}">${l}</button>`).join('')}</div>` +
          `<div class="sublbl">Lines</div><div class="seg">${[['gray', 'Gray'], ['main', 'Main color']].map(([k, l]) => `<button class="btn${(GS().line || 'gray') === k ? ' on' : ''}" data-a="gset" data-v="line:${k}">${l}</button>`).join('')}</div>` +
          anyColor('gline', GS().line, 'gset', 'line:') +
          `<div class="sublbl">Square paper</div><div class="seg">${[['white', 'White'], ['ivory', 'Ivory'], ['tint', 'Tinted']].map(([k, l]) => `<button class="btn${(GS().paper || 'white') === k ? ' on' : ''}" data-a="gset" data-v="paper:${k}">${l}</button>`).join('')}</div>` +
          anyColor('gpaper', GS().paper, 'gset', 'paper:') +
          `<div class="sublbl">Birthday faces</div><div class="seg">${[['s', 'Small'], ['m', 'Normal'], ['l', 'Large']].map(([k, l]) => `<button class="btn${(GS().face || 'm') === k ? ' on' : ''}" data-a="gset" data-v="face:${k}">${l}</button>`).join('')}</div>`,
          false, 'grid'
        ) +
        `<div class="sublbl">Colors</div>` + colors + `</section>` +
        featureSide + moreSec + monthBar(m);
    }
  }

  if (S.demo && !app.sel && !app.addWhere) {
    h =
      `<div class="demo"><b>This is an example calendar.</b><span>When you're ready, start your own and the example names and pictures go away.</span>` +
      `<button class="btn main wide" data-a="mine">Start my own calendar</button></div>` +
      h;
  }

  if (app.hooks.inOv()) {
    const c = (k) => PAGES().filter((i) => pageState(i) === k).length;
    h =
      `<div class="shead"><h2>${ui('pages', 20)}All pages</h2></div>` +
      `<p>Click any page to work on it.</p>` +
      [['done', '✓ Finished'], ['part', 'Started'], ['empty', 'Not yet']].map(([k, l]) => `<div style="display:flex;justify-content:space-between;align-items:center;font-size:17px"><span class="stt st-${k}">${l}</span><b>${k === 'part' ? c('part') + c('ready') : c(k)}</b></div>`).join('') +
      `<button class="btn wide" data-a="look">${ui('flip', 18)}Page through every page</button>` +
      foot(`<button class="btn main wide" data-a="print">Print</button><button class="btn wide" data-a="ovback">Back to ${MN(S.cur)}</button>`);
  }

  const panel = [S.cur, app.PV, app.sel?.k, app.addWhere].join('/');
  if (panel !== side.dataset.panel) side.scrollTop = 0;
  side.dataset.panel = panel;
  side.innerHTML = h;
  side.style.scrollPaddingBottom = (side.querySelector('.sfoot')?.offsetHeight || 0) + 'px';
  // A change that just made these words hard to read brings its notice into view; selecting words already like that does not.
  const hint = side.querySelector('.readhint');
  const selKey = panel + '/' + (app.sel?.id || '');
  if (hint && side.dataset.hint !== selKey && side.dataset.sel === selKey) hint.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  side.dataset.sel = selKey;
  side.dataset.hint = hint ? selKey : '';

  if (app.sel?.k === 'slot' && m.slots[app.sel.i]?.lock) {
    side.querySelectorAll('[data-a=ssmall],[data-a=sbig],[data-a=sfill]').forEach(b => { b.disabled = true; });
  }
  // Bind live input controls inside sidebar
  side.querySelectorAll('[data-crop]').forEach(input => {
    let snapped = false;
    input.oninput = () => {
      if (!snapped) { snap(); snapped = true; }
      m.strip[app.sel.i][input.dataset.crop] = +input.value;
      save();
      app.skipSide = true;
      app.hooks.render(1);
      app.skipSide = false;
    };
    input.onchange = () => { snapped = false; };
  });
  const sl = app.sel?.k === 'slot' ? m.slots[app.sel.i] : null;
  const CP = {
    tcolor: (v) => { tx.color = v; },
    tbg: (v) => { tx.bg = v; },
    toutline: (v) => { tx.outline = v; },
    scapcol: (v) => { sl.capCol = v; },
    scapbg: (v) => { sl.capBg = v; },
    tcolm: (v) => { m.tcol = v; },
    gline: (v) => { GS().line = v; },
    gpaper: (v) => { GS().paper = v; }
  };
  side.querySelectorAll('input[data-cp]').forEach((inp) => {
    let sn = false;
    inp.addEventListener('input', () => {
      if (!sn) { snap(); sn = true; }
      CP[inp.dataset.cp](inp.value);
      save();
      app.skipSide = true;
      app.hooks.render(1);
      app.skipSide = false;
    });
    inp.addEventListener('change', () => { app.colorEdit = null; rememberColor(inp.value); renderSide(); });
  });
  const tv = $('#twords');
  const tx2 = curText();
  if (tv && tx2) {
    let sn = false;
    tv.addEventListener('input', (e) => {
      if (!sn) { snap(); sn = true; }
      tx2.text = e.target.value;
      save();
      app.skipSide = true;
      app.hooks.render(1);
      app.skipSide = false;
    });
  }
  if (app.sel && app.sel.k === 'day') {
    const d = app.sel.d;
    side.querySelectorAll('.dnote').forEach((ta) => {
      ta.addEventListener('input', () => {
        daySnap();
        const arr = (m.days[d] = m.days[d] || []);
        if (ta.dataset.i === 'new') {
          arr.push({ t: 'note', v: ta.value });
          ta.dataset.i = String(arr.length - 1);
        } else if (arr[+ta.dataset.i]) {
          arr[+ta.dataset.i].v = ta.value;
        }
        save();
        app.skipSide = true;
        app.hooks.render(1);
        app.skipSide = false;
        const acts = side.querySelector('.day-note-acts');
        if (acts) acts.hidden = ![...side.querySelectorAll('.dnote')].some((el) => el.value.trim());
        const cell = document.querySelector(`#bot .day[data-d="${d}"]`);
        const over = !!(cell && cell.classList.contains('over'));
        if (over !== !!side.querySelector('.dayover')) {
          const at = ta.selectionStart;
          const idx = [...side.querySelectorAll('.dnote')].indexOf(ta);
          renderSide();
          const n = side.querySelectorAll('.dnote')[idx];
          if (n) { n.focus(); n.setSelectionRange(at, at); }
        }
      });
    });
  }
  const f2 = $('#fc2');
  if (f2) {
    let sn = false;
    f2.addEventListener('input', (e) => {
      if (!sn) { snap(); sn = true; }
      m.fr2 = e.target.value;
      save();
      app.skipSide = true;
      app.hooks.render(1);
      app.skipSide = false;
    });
    f2.addEventListener('change', () => rememberColor(f2.value));
  }
  [['#mc', 'fr'], ['#pc', 'paper']].forEach(([q, k]) => {
    const el = $(q);
    if (!el) return;
    let sn = false;
    el.addEventListener('input', (e) => {
      if (!sn) { snap(); sn = true; }
      const P = pal(m);
      m.custom = { ...P, name: 'My colors', [k]: e.target.value };
      if (k === 'fr' && P.soft === P.fr) m.custom.soft = e.target.value;
      save();
      app.skipSide = true;
      app.hooks.render(1);
      app.skipSide = false;
    });
    el.addEventListener('change', () => { rememberColor(el.value); renderSide(); });
  });
  const sc = $('#scap');
  if (sc) {
    let snapped = false;
    sc.addEventListener('input', (e) => {
      if (!snapped) { snap(); snapped = true; }
      const sl = m.slots[app.sel.i];
      if (!sl.cap && sl.capBg === undefined && S.capStyle) sl.capBg = S.capStyle === 'main' ? pal(m).fr : S.capStyle;
      sl.cap = e.target.value;
      save();
      // Draw the caption the way the page will, so it shows in its bar and color while she types.
      const el = document.querySelector(`.slot[data-s="${app.sel.i}"]`);
      el.querySelector(':scope > b')?.remove();
      el.insertAdjacentHTML('afterbegin', capHTML(sl));
      const cf = side.querySelector('[data-g="capfmt"]');
      if (cf && e.target.value.trim()) cf.open = true;
    });
  }
}

export function bindSide(dialogs) {
  const side = $('#side');
  side.addEventListener('toggle', (e) => {
    const d = e.target;
    if (d && d.dataset && d.dataset.g) {
      if (d.open) app.openSec.add(d.dataset.g);
      else app.openSec.delete(d.dataset.g);
    }
  }, true);

  side.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    const v = b.dataset.v;
    const S = app.S;
    const m = M();
    const tx = curText();
    const s = app.sel && app.sel.k === 'slot' ? m.slots[app.sel.i] : null;
    const box = $('#box');

    if (a !== 'myedit' && a !== 'myrm') app.colorEdit = null;

    const A = {
      myedit: () => {
        const on = app.colorEdit && app.colorEdit.act === v && app.colorEdit.at === colorEditAt();
        app.colorEdit = on ? null : { act: v, at: colorEditAt() };
        if (app.colorEdit) app.hooks.toast('Tap a color to take it off your list');
        renderSide();
      },
      myrm: () => {
        forgetColor(v);
        if (!myColors().length) app.colorEdit = null;
        app.hooks.toast('Color removed from your list. Anything already that color keeps it.');
        renderSide();
      },
      done: () => {
        const d = app.sel && app.sel.k === 'day' ? app.sel.d : null;
        if (d != null) cleanDay(m, d);
        app.sel = null;
        app.cropMode = false;
        app.symOpen = false;
        app.hooks.render();
        if (d != null) focusDay(d);
      },
      gonext: () => { const n = nextPage(); if (n != null) app.hooks.go(n); },
      tabtop: () => { app.sel = null; setPV('top'); app.hooks.render(); },
      tabbot: () => { app.sel = null; setPV('bot'); app.hooks.render(); },
      looks: () => dialogs.openLooks(),
      look: () => app.hooks.openViewer(),
      addwords: () => (FREE(S.cur) || app.PV !== 'bot' ? A.addtop() : A.addbot()),
      addphoto: () => {
        if (FREE(S.cur)) {
          return dialogs.pickFile((id) => change(() => {
            const at = placeNew(m, 'top', 300, 240, [40, 40, 1020, 770]);
            m.slots.push({ on: 'top', ...slotPicture(id), cap: '', x: at.x, y: at.y, w: 300, h: 240, shape: 'rect' });
            app.sel = { k: 'slot', i: m.slots.length - 1 };
          }));
        }
        if (app.PV !== 'bot' && !m.top && !m.tlay) return A.toppick();
        app.addWhere = true;
        renderSide();
      },
      cancelwhere: () => { app.addWhere = false; renderSide(); },
      addslotpic: () => {
        app.addWhere = false;
        dialogs.pickFile((id) => {
          if (m.arrangement && !m.slots.some(x => !x.img && isCollage(x))) return addToCollage(m, [id]);
          change(() => {
            const e = m.slots.findIndex((x) => !x.img && lay(x) === 'coll');
            if (e >= 0) { replacePicture(m.slots[e], id); app.sel = { k: 'slot', i: e }; return; }
            const at = placeNew(m, 'coll', 180, 150, [0, 0, CW(), 782]);
            m.slots.push({ ...slotPicture(id), cap: '', x: at.x, y: at.y, w: 180, h: 150, round: false });
            app.sel = { k: 'slot', i: m.slots.length - 1 };
          });
        }, 900);
        renderSide();
      },
      daystep: () => {
        const nd = new Date(S.year, S.cur + 1, 0).getDate();
        const next = Math.max(1, Math.min(nd, app.sel.d + Number(v)));
        if (next === app.sel.d) return;
        const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        app.hooks.openDay(next, coarse);
      },
      dayrepeat: () => {
        const d = app.sel.d;
        const arr = m.days[d] || [];
        const noteIdx = arr.findIndex((it) => it.t === 'note' && (it.v || '').trim());
        if (noteIdx < 0) return;
        const txt = arr[noteIdx].v.trim();
        const kind = /anniv/i.test(txt) ? 'a' : /grad/i.test(txt) ? 'g' : /b-?day|birthday/i.test(txt) ? 'b' : 'e';
        const cleanName = txt.replace(/\b(birthday|b-?day|anniversary)\b/ig, '').replace(/['’]s\s*$/i, '').trim() || txt;
        change(() => {
          S.family.push({ id: uid(), name: cleanName, kind, m: S.cur, d, y: null, img: null });
          arr.splice(noteIdx, 1);
          if (!arr.length) delete m.days[d];
        });
        app.hooks.toast(`Saved "${cleanName}" to Important dates so it repeats every year`);
      },
      symcat: () => { app.symCat = v; renderSide(); },
      dayaddnote: () => {
        const d = app.sel.d;
        dayChange(() => { (m.days[d] = m.days[d] || []).push({ t: 'note', v: '' }); });
        const all = $('#side').querySelectorAll('.dnote');
        if (all.length) all[all.length - 1].focus();
      },
      daycut: () => dayChange(() => {
        const d = app.sel.d;
        m.cutOk = m.cutOk || {};
        if (m.cutOk[d]) delete m.cutOk[d];
        else m.cutOk[d] = 1;
      }),
      dayhide: () => dayChange(() => {
        const k = app.sel.d + '|' + v;
        if (m.hide[k]) delete m.hide[k];
        else m.hide[k] = 1;
      }),
      dayrm: () => dayChange(() => { m.days[app.sel.d].splice(+v, 1); }),
      daypic: () => {
        const d = app.sel.d;
        dialogs.pickFile((id) => dayChange(() => { (m.days[d] = m.days[d] || []).push({ t: 'photo', v: id }); }), 300);
      },
      daysym: () => { app.symOpen = !app.symOpen; renderSide(); },
      dayaddsym: () => {
        const has = shownIcon(m, app.sel.d, v);
        const nm = (ICONS[v === 'cap' ? 'grad' : v]?.[0] || 'symbol').toLowerCase();
        if (has) { app.hooks.toast(has === 'you' ? `This day already has a ${nm}` : `${has} already shows a ${nm}`, { warn: true }); return; }
        app.symOpen = false;
        dayChange(() => { (m.days[app.sel.d] = m.days[app.sel.d] || []).push({ t: 'icon', v }); });
      },
      tpreset: () => {
        const P = pal(m);
        const presets = {
          mag: { font: 'elegant', color: '#222222', bg: 'rgba(255,255,255,.88)', outline: undefined, shadow: 0, rot: 0, bubble: false, sq: false },
          sticker: { font: 'script', color: P.fr, bg: 'rgba(255,255,255,.92)', outline: undefined, shadow: 0, rot: -4, bubble: false, sq: false },
          outline: { font: 'slab', color: '#f5c542', bg: '', outline: '#1f2933', shadow: 1, rot: 0, bubble: false },
          hand: { font: 'hand', color: '#2b2622', bg: 'rgba(255,248,220,.92)', outline: undefined, shadow: 0, rot: -2, bubble: false, sq: false },
          ribbon: { font: 'friendly', color: '#ffffff', bg: P.fr, outline: undefined, shadow: 0, rot: 0, bubble: false, sq: true },
          bub: { font: 'comic', color: '#222222', bg: '', outline: undefined, shadow: 0, rot: 0, bubble: true }
        };
        const st = presets[v];
        if (!st) return;
        rememberFont(st.font);
        change(() => {
          Object.assign(tx, st);
          if (!tx.outline) delete tx.outline;
          if (!tx.bg) delete tx.bg;
          if (!tx.bubble) delete tx.bubble;
        });
      },
      tbig: () => change(() => { tx.size = Math.min(160, Math.round(tx.size * 1.15)); }),
      tsmall: () => change(() => { tx.size = Math.max(10, Math.round(tx.size / 1.15)); }),
      tfont: () => { rememberFont(v); change(() => { tx.font = v; }); },
      trot: () => change(() => { tx.rot = v === '0' ? 0 : (tx.rot || 0) + (+v); }),
      talign: () => change(() => { tx.align = v; }),
      tbg: () => change(() => { tx.bg = v === 'main' ? pal(m).fr : v; }),
      contain: () => change(() => { s.contain = !s.contain; delete s.zoom; delete s.px; delete s.py; }),
      feature: () => dialogs.openLayout(s),
      swap: () => change(() => { swapPictures(m, s, m.slots[+v]); app.sel.i = +v; }),
      linkwords: () => change(() => linkWords(m, s, s.labels?.length ? [] : wordsOn(m, s).map(t => t.id))),
      sbord: () => change(() => {
        s.nob = !s.nob;
        if (isCollage(s) && m.arrangement) m.arrangement.borders = 'keep';
      }),
      bgset: () => change(() => { m.bg = v; }),
      newyear: () => app.hooks.goHome({ pick: 'new', from: app.CID }),
      mine: () => app.hooks.goHome({ pick: 'new' }),
      addpic: () => change(() => {
        const at = placeNew(m, 'top', 300, 240, [40, 40, 1020, 770]);
        m.slots.push({ on: 'top', img: null, cap: '', x: at.x, y: at.y, w: 300, h: 240, shape: 'rect' });
        app.sel = { k: 'slot', i: m.slots.length - 1 };
      }),
      tcolor: () => change(() => { tx.color = v; }),
      tfix: () => {
        const el = document.querySelector(`.tbox[data-t="${tx.id}"]`);
        const w = el ? el.offsetWidth : 300, h = el ? el.offsetHeight : 60;
        const tries = [{ color: '#ffffff', shadow: 1 }, { color: '#222222', shadow: 0 }, { color: '#222222', shadow: 0, bg: 'rgba(255,255,255,.85)' }];
        const ok = tries.find((c) => !hardToRead(S, S.cur, { ...tx, ...c, outline: undefined }, w, h)) || tries[2];
        change(() => { Object.assign(tx, ok); delete tx.outline; }, 1);
      },
      tshadow: () => change(() => { tx.shadow = tx.shadow ? 0 : 1; }),
      mv: () => change(() => { const [dx, dy] = v.split(',').map(Number); tx.x += dx; tx.y += dy; }),
      tcenter: () => {
        const el = document.querySelector(`.tbox[data-t="${tx.id}"]`);
        const c = tx.on === 'bot' ? $('#coll') : null;
        if (!el) return;
        const L = c ? c.offsetLeft : 0;
        const W = c ? c.offsetWidth : 1100;
        change(() => { tx.x = Math.max(0, Math.round(L + (W - el.offsetWidth) / 2)); }, 1);
      },
      tdel: () => {
        change(() => {
          m.texts = m.texts.filter(t => t !== tx);
          for (const slot of m.slots) {
            if (slot.labels) slot.labels = slot.labels.filter(id => id !== tx.id);
            if (!slot.labels?.length) delete slot.labels;
          }
          app.sel = null;
        });
        app.hooks.toast('Words removed. Press Undo to bring them back.');
      },
      toppick: () => { app.addWhere = false; dialogs.pickFile((id) => change(() => { m.top = id; delete m.tz; delete m.tpx; delete m.tpy; })); },
      topdel: () => change(() => { m.top = null; delete m.tz; delete m.tpx; delete m.tpy; app.cropMode = false; }),
      tzin: () => change(() => { m.tz = Math.min(5, +((m.tz || 1) * 1.2).toFixed(3)); }),
      tzout: () => change(() => { m.tz = Math.max(1, +((m.tz || 1) / 1.2).toFixed(3)); }),
      tcrop: () => { app.cropMode = !app.cropMode; app.hooks.render(); },
      treset: () => change(() => { delete m.tz; delete m.tpx; delete m.tpy; }),
      fill: () => {
        const onTab = (x) => FREE(S.cur) || (app.PV === 'bot' ? lay(x) !== 'top' : lay(x) === 'top');
        const n = m.slots.filter((x) => !x.img && onTab(x)).length;
        const coll = !FREE(S.cur) && app.PV === 'bot';
        dialogs.openLib((ids) => {
          if (coll && ids.length > n) return addToCollage(m, ids);
          let made = 0;
          change(() => {
            let k = 0;
            m.slots.forEach((x) => { if (!x.img && onTab(x) && k < ids.length) replacePicture(x, ids[k++]); });
            const rest = ids.slice(k);
            if (!rest.length) return;
            made = rest.length;
            const top = !FREE(S.cur);
            const [bx, by, bw, bh] = top ? pbox(m) : [24, 24, 1052, 802];
            const w = top ? 230 : 300;
            const h = top ? 170 : 240;
            rest.forEach((id) => {
              const at = placeNew(m, 'top', w, h, [bx + 16, by + 16, bw - 32, bh - 32]);
              m.slots.push({ on: 'top', ...slotPicture(id), cap: '', x: at.x, y: at.y, w, h, shape: 'rect' });
            });
            app.sel = null;
          });
          app.hooks.toast(made
            ? `${ids.length} photos added. Drag the new ones where you like.`
            : ids.length === 1 ? '1 photo added' : ids.length + ' photos added');
        }, 3000, false, null, { multi: n, more: 1 });
      },
      rmempty: () => {
        const onTab = (x) => FREE(S.cur) || (app.PV === 'bot' ? lay(x) !== 'top' : lay(x) === 'top');
        const n = m.slots.filter((x) => !x.img && onTab(x)).length;
        change(() => { m.slots = m.slots.filter((x) => x.img || !onTab(x)); app.sel = null; });
        app.hooks.toast(n === 1 ? 'Empty spot removed. Press Undo to bring it back.' : n + ' empty spots removed. Press Undo to bring them back.');
      },
      print: () => $('#pdf').click(),
      ovback: () => { app.hooks.closeOv(); app.hooks.render(); },
      fin: () => {
        change(() => { markFinished(m); }, 1);
        const allDone = PAGES().every((i) => pageState(i) === 'done');
        app.hooks.toast(allDone ? 'Every page is finished! Your calendar is ready to print.' : MN(S.cur) + ' is marked finished');
      },
      refin: () => change(() => { markFinished(m); }, 1),
      unfin: () => change(() => { markFinished(m, false); }, 1),
      spick: () => dialogs.pickFile((id) => change(() => { replacePicture(s, id); }), 900),
      sfill: () => change(() => {
        if (s.tl && m.tlay) {
          const i = m.slots.filter((x) => x.tl).indexOf(s);
          applyTLayout(m, m.tlay);
          app.sel = { k: 'slot', i: m.slots.indexOf(m.slots.filter((x) => x.tl)[i]) };
          return;
        }
        const g = m.bg === 'stripes' ? 50 : m.bg === 'frame' ? 44 : 0;
        Object.assign(s, { x: g, y: g, w: 1100 - 2 * g, h: 850 - 2 * g, shape: 'rect' });
        delete s.round;
        delete s.zoom;
        delete s.px;
        delete s.py;
      }, 1),
      sbig: () => change(() => {
        const F = FREE(S.cur) || lay(s) !== 'coll';
        s.w = Math.min(F ? 1100 : CW(), Math.round(s.w * 1.12));
        s.h = Math.min(F ? 850 : 782, Math.round(s.h * 1.12));
      }),
      ssmall: () => change(() => {
        s.w = Math.max(60, Math.round(s.w / 1.12));
        s.h = Math.max(60, Math.round(s.h / 1.12));
      }),
      sshape: () => change(() => { s.shape = v; delete s.round; }),
      szin: () => change(() => { s.zoom = Math.min(5, +((s.zoom || 1) * 1.2).toFixed(3)); }),
      szout: () => change(() => { s.zoom = Math.max(1, +((s.zoom || 1) / 1.2).toFixed(3)); }),
      sreset: () => change(() => { delete s.zoom; delete s.px; delete s.py; }),
      srot90: () => change(() => { s.rot90 = ((s.rot90 || 0) + 90) % 360; if (!s.rot90) delete s.rot90; }),
      sbright: () => change(() => { s.bright = !s.bright; if (!s.bright) delete s.bright; }),
      stilt: () => change(() => { const tv = Number(v); if (!tv) delete s.tilt; else s.tilt = tv; }),
      stiltby: () => change(() => {
        const tv = stepTilt(s.tilt, Number(v));
        if (!tv) delete s.tilt; else s.tilt = tv;
      }, 1),
      smv: () => {
        if (s.lock) return;
        const [dx, dy] = v.split(',').map(Number);
        const full = FREE(S.cur) || lay(s) !== 'coll';
        const nx = s.x + dx, ny = s.y + dy;
        if (nx + s.w < 20 || nx > (full ? 1100 : CW()) - 20 || ny + s.h < 20 || ny > (full ? 850 : 782) - 20) return;
        change(() => { moveWords(m.texts, s, { x: nx, y: ny }); s.x = nx; s.y = ny; });
      },
      mymain: () => change(() => {
        const P = pal(m);
        m.custom = { ...P, name: 'My colors', fr: v, soft: P.soft === P.fr ? v : P.soft };
      }, 1),
      matchcol: () => {
        const P = pal(m);
        change(() => {
          m.custom = { ...P, name: 'Photo match', fr: v, soft: P.soft === P.fr ? v : P.soft, band: '#ffffff', ac: v };
        }, 1);
        app.hooks.toast('Matched month colors to your photo');
      },
      scrop: () => { app.cropMode = !app.cropMode; app.hooks.render(); },
      sfront: () => change(() => { m.slots.splice(app.sel.i, 1); m.slots.push(s); app.sel.i = m.slots.length - 1; }),
      sback: () => change(() => { m.slots.splice(app.sel.i, 1); m.slots.unshift(s); app.sel.i = 0; }),
      scopy: () => {
        change(() => {
          const c = JSON.parse(JSON.stringify(s));
          c.x = s.x + 24;
          c.y = s.y + 24;
          delete c.lock;
          delete c.featured;
          delete c.labels;
          m.slots.push(c);
          app.sel = { k: 'slot', i: m.slots.length - 1 };
        });
        app.hooks.toast('Copy made. Drag it where you want it.');
      },
      slock: () => {
        change(() => { s.lock = !s.lock; });
        app.hooks.toast(s.lock ? 'This photo will stay put' : 'You can move this photo again');
      },
      tcopy: () => {
        change(() => {
          const c = JSON.parse(JSON.stringify(tx));
          c.id = uid();
          c.y = Math.min(800, tx.y + 40);
          c.x = tx.x + 20;
          delete c.lock;
          m.texts.push(c);
          app.sel = { k: 'text', id: c.id };
        });
        app.hooks.toast('Copy made. Drag it where you want it.');
      },
      toutline: () => change(() => {
        tx.outline = v === 'main' ? pal(m).fr : v || undefined;
        if (!tx.outline) delete tx.outline;
      }),
      frame: () => change(() => { m.frame = v; if (m.tlay) applyTLayout(m, m.tlay); }, 1),
      capwrap: () => change(() => { m.capWrap = !m.capWrap; }),
      capal: () => change(() => { m.capAlign = v; }, 1),
      tfontm: () => change(() => { m.tfont = v; }, 1),
      tcolm: () => change(() => {
        if (v === 'main') m.tcol = pal(m).ac;
        else if (v) m.tcol = v;
        else delete m.tcol;
      }, 1),
      scappos: () => change(() => { s.capPos = v; }, 1),
      scapsz: () => change(() => { s.capSize = stepCapSize(s.capSize, +v); }, 1),
      scapal: () => change(() => { s.capAl = v; }, 1),
      scapcol: () => change(() => { s.capCol = v; }, 1),
      scapbg: () => change(() => {
        if (v === 'main') s.capBg = pal(m).fr;
        else if (v) s.capBg = v;
        else delete s.capBg;
      }, 1),
      tlock: () => {
        change(() => { tx.lock = !tx.lock; });
        app.hooks.toast(tx.lock ? 'These words will stay put' : 'You can move these words again');
      },
      sdel: () => {
        change(() => { removeSlot(m, app.sel.i, CW()); app.sel = null; });
        app.hooks.toast('Photo removed. Press Undo to bring it back.');
      },
      addtop: () => {
        change(() => {
          const fr = FREE(S.cur) && (m.bg || 'none') !== 'full';
          const t = { id: uid(), on: 'top', text: 'Type your words', x: 420, y: 330, size: 44, font: 'friendly', color: fr ? '#333333' : '#ffffff', shadow: fr ? 0 : 1 };
          m.texts.push(t);
          app.sel = { k: 'text', id: t.id };
        });
        focusText();
      },
      addbot: () => {
        change(() => {
          const t = { id: uid(), on: 'bot', text: 'Type here', x: 120, y: 360, size: 34, font: 'friendly', color: '#ffffff', shadow: 1 };
          m.texts.push(t);
          app.sel = { k: 'text', id: t.id };
        });
        focusText();
      },
      addslot: () => change(() => {
        const at = placeNew(m, 'coll', 180, 150, [0, 0, CW(), 782]);
        m.slots.push({ img: null, cap: '', x: at.x, y: at.y, w: 180, h: 150, round: false });
        app.sel = { k: 'slot', i: m.slots.length - 1 };
      }),
      tlayout: () => dialogs.openTLayout(),
      dedtog: () => {
        const on = !S.ded;
        change(() => {
          S.ded = on ? 1 : 0;
          if (on) {
            S.dedAt = v === 'front' ? 'front' : 'end';
            if (!S.months[14]) S.months[14] = dedMonth();
            if (!S.months[15]) S.months[15] = facingMonth();
            S.cur = 14;
          } else if (S.cur === 14 || S.cur === 15) S.cur = 13;
          app.sel = null;
        });
        app.hooks.toast(!on
          ? 'Dedication page taken out. Your words are kept if you add it again.'
          : S.dedAt === 'front'
            ? 'Letter page added after the cover, with a photo page facing it so the months still line up'
            : 'Letter page added before the back cover, with a photo page facing it so the back cover stays on the outside');
      },
      dedat: () => {
        change(() => {
          S.dedAt = v;
          if (!S.months[15]) S.months[15] = facingMonth();
        });
        app.hooks.toast(v === 'front' ? 'The letter now comes right after the cover, with a photo page facing it' : 'The letter and its photo page now come just before the back cover');
      },
      tbub: () => change(() => {
        tx.bubble = !tx.bubble;
        if (tx.bubble && (tx.color === '#ffffff' || tx.color === '#fff')) tx.color = '#222222';
      }, 1),
      tvert: () => change(() => { tx.vert = !tx.vert; }, 1),
      tsq: () => change(() => { tx.sq = v === '1'; }, 1),
      twid: () => {
        const el = document.querySelector(`.tbox[data-t="${tx.id}"]`);
        const cur = tx.w || (el ? el.offsetWidth : 300);
        change(() => {
          if (v === '0') delete tx.w;
          else tx.w = Math.max(80, Math.min(1000, Math.round(cur * (v > 0 ? 1.15 : .85))));
        }, 1);
      },
      twidby: () => {
        const el = document.querySelector(`.tbox[data-t="${tx.id}"]`);
        const cur = tx.w || (el ? el.offsetWidth : 300);
        change(() => { tx.w = stepWidth(cur, +v); }, 1);
      },
      lists: () => { app.sel = { k: 'lists' }; app.hooks.render(); },
      lpos: () => change(() => {
        if (v === 'auto') delete m.lbox;
        else {
          const K = CW();
          m.lbox = v === 'coll'
            ? { x: 34 + Math.round(K * .12), y: 300, w: Math.round(K * .76), size: 15, bg: 'rgba(255,255,255,.92)' }
            : { x: 34 + K + 40, y: 620, w: 250, size: 14, bg: '' };
        }
      }, 1),
      lsize: () => change(() => { m.lbox.size = Math.max(10, Math.min(30, m.lbox.size + +v)); }, 1),
      lwid: () => change(() => { m.lbox.w = Math.max(140, Math.min(700, m.lbox.w + +v)); }, 1),
      lbg: () => change(() => { m.lbox.bg = v === 'main' ? pal(m).soft : v; }, 1),
      gset: () => {
        const [k, val] = v.split(':');
        change(() => {
          const g = GS();
          if (k === 'wide') {
            const r = ({ n: 520, m: 450, w: 390 }[val] || 450) / CW();
            const oc = CW();
            const nx = (x) => Math.round(34 + (x - 34) * r);
            for (const i of Array(12).keys()) {
              const mm = S.months[i];
              if (!mm) continue;
              mm.slots.forEach((x) => { if (lay(x) === 'coll') { x.x = Math.round(x.x * r); x.w = Math.round(x.w * r); } });
              mm.texts.forEach((t) => { if (t.on === 'bot' && t.x < 34 + oc) { t.x = nx(t.x); if (t.w) t.w = Math.round(t.w * r); } });
              if (mm.lbox && mm.lbox.x < 34 + oc) { mm.lbox.x = nx(mm.lbox.x); mm.lbox.w = Math.max(140, Math.round(mm.lbox.w * r)); }
            }
          }
          g[k] = val;
        }, 1);
      },
      addinset: () => (app.addWhere = false, dialogs.pickFile((id) => change(() => {
        const [bx, by, bw, bh] = pbox(m);
        const at = placeNew(m, 'top', 230, 170, [bx + 16, by + 16, bw - 32, bh - 32]);
        m.slots.push({ on: 'top', ...slotPicture(id), cap: '', x: at.x, y: at.y, w: 230, h: 170, shape: 'rect' });
        app.sel = { k: 'slot', i: m.slots.length - 1 };
      }))),
      addpage: () => (app.addWhere = false, dialogs.pickFile((id) => change(() => {
        const x = CW() + 58;
        const art = slotPicture(id);
        const at = art.contain
          ? placeNew(m, 'page', 118, 76, [x, 44, 1056 - x, 80])
          : placeNew(m, 'page', 118, 100, [x, 178, 1056 - x, 108]);
        m.slots.push({ on: 'page', ...art, cap: '', x: at.x, y: at.y, w: at.w, h: at.h, shape: 'rect' });
        app.sel = { k: 'slot', i: m.slots.length - 1 };
      }))),
      dbig: () => change(() => {
        const el = document.querySelector(`.dp[data-pk="${app.sel.key}"]`);
        const o = dpPos(app.sel.key, el);
        o.w = Math.min(110, Math.round(o.w * 1.2));
        o.h = Math.min(130, Math.round(o.h * 1.2));
      }),
      dsmall: () => change(() => {
        const el = document.querySelector(`.dp[data-pk="${app.sel.key}"]`);
        const o = dpPos(app.sel.key, el);
        o.w = Math.max(14, Math.round(o.w / 1.2));
        o.h = Math.max(14, Math.round(o.h / 1.2));
      }),
      dreset: () => change(() => {
        const arr = app.sel.key.split(':');
        if (arr[0] === 'f') delete m.fpos?.[arr[1]];
        else { const o = m.days[arr[1]][+arr[2]]; delete o.x; delete o.y; delete o.w; delete o.h; }
      }),
      ddel: () => {
        change(() => { const arr = app.sel.key.split(':'); m.days[arr[1]].splice(+arr[2], 1); app.sel = null; });
        app.hooks.toast('Photo removed. Press Undo to bring it back.');
      },
      layout: () => dialogs.openLayout(),
      colors: () => dialogs.openColors(),
      family: () => dialogs.openFamily(),
      reset: () => dialogs.openReset(),
      ...stripActions(dialogs),
      ...getFeatureActions()
    };

    if (A[a]) A[a]({ v, m, tx, s, b });
  });
}
