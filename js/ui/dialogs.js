import { $, CALENDAR_YEARS, DIM, MN, MONTHS, esc, famKey, defaultYear, uid, when } from '../core/util.js';
import { FONTS, LAYOUTS, PALS, TLAYOUTS } from '../core/palettes.js';
import { ui } from '../core/icons.js';
import { HOLS, parseList } from '../core/dates.js';
import { collageOptions, isCollage, linkWords, planCollage, wordsOn } from '../state/collage.js';
import { slotsHTML, tboxHTML } from '../render/sheet.js';
import { LOOKS, applyLook, buildLook, captureLook, goBackLook } from '../core/looks.js';
import { rememberColor, toHex } from '../core/my-colors.js';
import { app, calName, CW, M, PAGES, pageState, pal, src, tsrc } from '../state/store.js';
import { applyTLayout, cloneForNextYear, coverMonth, dedMonth, facingMonth, newCalendar, sample } from '../state/model.js';
import { change, snap } from '../state/history.js';
import { addPicture, badPics, ensureImg, getCal, makeBackup, save, saveNow, updIdx, useCal, usedOn } from '../state/persistence.js';
import { idbDel, idbGet, idbPut } from '../state/idb.js';
import { BENNETT, PREVIOUS_BENNETT, isBennett, openExample } from '../state/example.js';
import { openPicture } from './picture.js';
import { lessonShelf, openLesson } from './lessons.js';

let fileCb = null;
let fileMax = 3000;
let fileMany = false;

let famFilterMonth = -1;
let famSearch = '';
let famTab = 'people';

export function openDlg(html, opts = {}) {
  const dlg = $('#dlg');
  const box = $('#box');
  box.onclick = null;
  dlg.onclick = null;
  box._onCancel = opts.onCancel || null;
  box.classList.remove('big', 'mid', 'fam-dlg', 'letterbox');
  box.innerHTML =
    `<button class="x" aria-label="Close" data-x-close="1">${ui('close')}</button>` +
    html;
  dlg.classList.add('open');
  box.scrollTop = 0;
  const f = opts.noAutoFocus ? null : box.querySelector('button:not([data-x-close]),input,textarea');
  if (f) f.focus({ preventScroll: true });
}

export function closeDlg(runCancel = false) {
  const dlg = $('#dlg');
  const box = $('#box');
  const cancelCb = runCancel ? box._onCancel : null;
  box.onclick = null;
  dlg.onclick = null;
  box.onkeydown = null;
  box.onchange = null;
  box.oninput = null;
  box._onCancel = null;
  if (app.S && app.S.family) app.S.family = app.S.family.filter((z) => (z.name || '').trim() || z.img);
  dlg.classList.remove('open');
  box.querySelector('.arr-body')?.remove();
  if (cancelCb) {
    cancelCb();
    return;
  }
  if (app.S) app.hooks.render(1);
}

export function browse(cb, max, many) {
  fileCb = cb;
  fileMax = max;
  fileMany = many;
  const f = $('#file');
  f.multiple = !!many;
  f.value = '';
  f.click();
}

export function pickFile(cb, max = 3000) {
  openLib(cb, max);
}

export function openLib(cb, max, allowNone, onCancel, opts) {
  const box = $('#box');
  const more = opts && opts.more;
  const multi = opts && (more ? Math.max(opts.multi, 24) : opts.multi);
  const spots = opts && opts.multi;
  const pick = !!cb;
  const title = (opts && opts.title) || (pick ? 'Choose a picture' : 'My pictures');
  const library = isBennett(app.S.demo) ? [...app.LIB, ...app.exampleLib] : app.LIB;
  const all = library.filter((x) => tsrc(x.id));
  const curMo = app.S && app.S.cur >= 0 && app.S.cur < 12 ? app.S.cur : -1;
  const curMoCount = curMo >= 0 ? all.filter((x) => x.takenMonth === curMo).length : 0;
  let lib = app.libUnused ? all.filter((x) => !usedOn(x.id, 1).length) : all;
  if (app.libMonthOnly && curMo >= 0 && curMoCount) {
    lib = lib.filter((x) => x.takenMonth === curMo);
  }
  const picked = [];

  openDlg(
    `<h3>${esc(title)}</h3>` +
    `<p style="margin:0">${multi ? (more ? (spots ? `Click the pictures you want. They fill the ${spots === 1 ? 'empty spot' : spots + ' empty spots'} in the order you click them. Pick more and the page makes room for them.` : 'Click the pictures you want. The page makes room for them.') : `Click the pictures you want, up to ${multi}. They fill the empty spots in the order you click them.`) : pick ? 'Click a picture to use it, or add new ones from your computer.' : 'Every picture you add is kept here, so you can use it again anywhere. Click a picture to rename it, add its date and place, or crop it.'}</p>` +
    `<button class="btn ${multi ? '' : 'main '}wide" data-x="addnew" style="min-height:60px;font-size:20px">${ui('photo', 26)}${pick && !multi ? 'Choose a picture from my computer' : 'Add pictures from my computer'}</button>` +
    (all.length ? `<div class="row libtools"><input type="search" id="libq" placeholder="Find a picture by name or place" aria-label="Find a picture by name or place"><button class="btn${app.libUnused ? ' on' : ''}" data-x="flt">${app.libUnused ? 'Show all pictures' : 'Unused only'}</button>${curMoCount ? `<button class="btn${app.libMonthOnly ? ' on' : ''}" data-x="fltmo">${MONTHS[curMo].slice(0, 3)} photos (${curMoCount})</button>` : ''}</div>` : '') +
    (lib.length
      ? `<div class="lib">${lib.map((x) => {
          const u = usedOn(x.id, 1);
          const moTag = x.takenMonth != null ? MONTHS[x.takenMonth].slice(0, 3) + (x.takenYear ? ' ' + x.takenYear : '') : '';
          return `<div class="lp" data-n="${esc(`${x.name} ${x.place || ''}`.toLowerCase())}"><button data-x="${multi ? 'tog' : pick ? 'use' : 'view'}" data-v="${x.id}" style="background-image:url('${tsrc(x.id)}')" aria-label="${esc(x.name)}"></button>${pick || x.example ? `<span>${esc(x.name)}</span>` : `<input class="lpn" data-v="${x.id}" value="${esc(x.name)}" aria-label="Name of this picture">`}<small>${u.length ? 'Used: ' + u.join(', ') : (moTag ? moTag + ' · Not used yet' : 'Not used yet')}</small>${!pick && !x.example && !u.length ? `<button class="btn" data-x="rm" data-v="${x.id}" style="min-height:40px;font-size:15px;padding:4px 8px">Remove</button>` : ''}</div>`;
        }).join('')}</div>`
      : '<p class="note" style="margin:0">No pictures match this filter yet.</p>') +
    (multi ? `<button class="btn main wide" data-x="usemany" disabled>Click the pictures you want</button>` : '') +
    (allowNone ? '<button class="btn wide" data-x="none">No picture</button>' : '') +
    `<button class="btn wide" data-x="close">${pick ? 'Cancel' : 'Done'}</button>`,
    { onCancel }
  );
  box.classList.add('big');

  const q = $('#libq');
  if (q) {
    q.oninput = () => {
      const t = q.value.trim().toLowerCase();
      box.querySelectorAll('.lp').forEach((el) => { el.style.display = !t || el.dataset.n.includes(t) ? '' : 'none'; });
    };
  }
  box.oninput = null;
  box.onchange = (e) => {
    const el = e.target.closest('.lpn');
    if (!el) return;
    const it = app.LIB.find((z) => z.id === el.dataset.v);
    if (it) { it.name = el.value.trim() || 'Picture'; save(); app.hooks.toast('Name changed'); }
  };
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'close') { closeDlg(true); return; }
    if (x === 'none') { closeDlg(false); return cb(null); }
    if (x === 'flt') { app.libUnused = !app.libUnused; return openLib(cb, max, allowNone, onCancel, opts); }
    if (x === 'fltmo') { app.libMonthOnly = !app.libMonthOnly; return openLib(cb, max, allowNone, onCancel, opts); }
    if (x === 'tog') {
      const id = b.dataset.v;
      const k = picked.indexOf(id);
      if (k >= 0) picked.splice(k, 1);
      else if (picked.length < multi) picked.push(id);
      else { app.hooks.toast(more ? 'That is as many as fit on one page' : 'There are only ' + multi + ' empty spots'); return; }
      box.querySelectorAll('.lp').forEach((el) => {
        const v = el.querySelector('[data-v]').dataset.v;
        const j = picked.indexOf(v);
        el.classList.toggle('on', j >= 0);
        el.firstElementChild.dataset.n = j >= 0 ? j + 1 : '';
      });
      const u = box.querySelector('[data-x=usemany]');
      u.disabled = !picked.length;
      u.textContent = picked.length ? `Use ${picked.length === 1 ? 'this picture' : 'these ' + picked.length + ' pictures'}${more && picked.length > spots ? ' (makes room for ' + (picked.length - spots) + ' more)' : ''}` : 'Click the pictures you want';
      return;
    }
    if (x === 'usemany') {
      for (const id of picked) await ensureImg(id);
      closeDlg(false);
      return cb(picked.slice());
    }
    if (x === 'addnew') {
      if (multi) return browse(() => openLib(cb, max, allowNone, onCancel, opts), 3000, true);
      if (pick) return browse((id) => { closeDlg(false); cb(id); }, max, false);
      return browse(() => openLib(), 3000, true);
    }
    if (x === 'use') { await ensureImg(b.dataset.v); closeDlg(false); return cb(b.dataset.v); }
    if (x === 'view') return openPicture(b.dataset.v, () => openLib(cb, max, allowNone, onCancel, opts));
    if (x === 'rm') {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Yes, remove it'; b.classList.add('danger'); return; }
      const id = b.dataset.v;
      app.LIB = app.LIB.filter((z) => z.id !== id);
      save();
      app.hooks.toast('Picture removed from My pictures');
      return openLib(cb, max, allowNone, onCancel, opts);
    }
  };
}

export function openReset() {
  const S = app.S;
  const page = S.cur;
  const bennett = S.demo === BENNETT;
  const ex = bennett || (S.demo && !isBennett(S.demo) && page >= 10 && page <= 13);
  const box = $('#box');
  openDlg(
    `<h3>Start ${MN(S.cur)} over?</h3>` +
    `<p style="margin:0">This clears the pictures, words and day notes on ${MN(S.cur)} only. Your important dates stay. If you change your mind, press Undo.</p>` +
    (ex ? `<button class="btn main wide" data-x="ex">Go back to the example page</button>` : '') +
    `<button class="btn ${ex ? '' : 'main '}wide" data-x="blank">Start with a blank page</button>` +
    `<button class="btn wide" data-x="close">Cancel</button>`
  );
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'close') return closeDlg();
    let month;
    if (x === 'blank') {
      month = page === 14 ? dedMonth() : page === 15 ? facingMonth() : newCalendar(S.year).months[page];
    } else if (bennett) {
      try {
        b.disabled = true;
        month = await openExample({ page });
      } catch {
        b.disabled = false;
        return app.hooks.toast('Could not load the original page. Your changes are still here.');
      }
      if (app.S !== S || S.cur !== page || !b.isConnected || !$('#dlg').classList.contains('open')) return;
    } else {
      // Only a previously saved example uses the original sample artwork.
      month = page === 12 ? coverMonth(S.year) : sample().months[page];
    }
    change(() => { S.months[page] = month; app.sel = null; });
    closeDlg();
  };
}

export function openTLayout() {
  const m = M();
  const box = $('#box');
  openDlg(
    `<h3>Picture page arrangement</h3>` +
    `<p style="margin:0">Choose how the pictures share the picture page. Your pictures stay. Afterwards, click an empty spot to add a picture.</p>` +
    `<div class="icons" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">` +
    TLAYOUTS.map(([k, l, rs]) =>
      `<button data-x="${k}" style="min-height:140px;padding:8px;${(m.tlay || (m.slots.some((x) => x.on === 'top' && !x.tl) ? 'inset' : 'single')) === k ? 'border-color:#222;border-width:3px' : ''}">` +
      `<svg viewBox="0 0 110 85" style="width:110px;height:85px"><rect width="110" height="85" fill="${pal(m).fr}"/>` +
      rs.map((r) => `<rect x="${5 + r[0] * 100 + (r[0] ? 1 : 0)}" y="${5 + r[1] * 70 + (r[1] ? 1 : 0)}" width="${r[2] * 100 - (r[0] ? 1 : 0) - (r[0] + r[2] < 1 ? 1 : 0)}" height="${r[3] * 70 - (r[1] ? 1 : 0) - (r[1] + r[3] < 1 ? 1 : 0)}" fill="#9ab" stroke="#fff"/>`).join('') +
      `</svg>${l}</button>`
    ).join('') +
    `</div><button class="btn wide" data-x="close">Close</button>`
  );
  box.onclick = (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'close') return closeDlg();
    change(() => { applyTLayout(m, b.dataset.x); app.sel = null; });
    closeDlg();
  };
}

export function openLayout(selected) {
  const m = M();
  const width = CW();
  const options = collageOptions(m);
  const workingSlots = m.slots.map(s => ({ ...s }));
  const coll = workingSlots.filter(isCollage);
  const pictures = coll.filter(s => s.img);
  const locked = coll.filter(s => s.lock);
  let mainIdx = selected ? m.slots.indexOf(selected) : workingSlots.findIndex(s => isCollage(s) && s.img && s.featured);
  if (mainIdx < 0) mainIdx = workingSlots.findIndex(s => isCollage(s) && s.img && !s.lock);
  const mainSlot = () => (mainIdx >= 0 ? workingSlots[mainIdx] : null);
  let feature = !!(selected || mainSlot()?.featured) && !mainSlot()?.lock;
  const currentLabels = () => {
    const ms = mainSlot();
    return ms ? wordsOn(m, ms).map(t => t.id) : [];
  };
  let linked = !!mainSlot()?.labels?.length || (!!selected && !!currentLabels().length);
  if (selected && !m.arrangement) {
    options.band = 41;
    if (m.texts.some(t => t.on === 'bot' && t.x < 34 + width && t.y >= 34 + 782 - 50)) options.room = 'bottom';
  }
  const box = $('#box');
  const choices = (key, label, value, values) =>
    `<div class="arr-choice" role="group" aria-label="${label}"><b>${label}</b><div>` +
    values.map(([v, title]) => `<button class="btn${v === value ? ' on' : ''}" data-x="${key}" data-v="${v}" aria-pressed="${v === value}">${title}</button>`).join('') + '</div></div>';
  const positions = [['', 'None'], ['top', 'At the top'], ['bottom', 'At the bottom']];
  const diagram = rs => rs.map(([x,y,w,h,r]) => r
    ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}"/>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('');
  let plan;
  const draw = () => {
    const draft = { slots: workingSlots.map(s => ({ ...s })), texts: m.texts };
    const lead = mainIdx >= 0 ? draft.slots[mainIdx] : null;
    const labels = currentLabels();
    if (lead && feature) linkWords(draft, lead, linked ? lead.labels || labels : []);
    plan = planCollage(draft, width, options, feature ? lead : null);
    const n = pictures.length || coll.length || 6;
    const preview = plan || { ...m, slots: workingSlots };
    const words = preview.texts.filter(t => t.on === 'bot' && t.x < width + 34 && t.text.trim());
    const fl = m.lbox && m.lbox.x < width + 34 ? document.querySelector('#bot #flist') : null;
    const flPreview = fl ? `<div class="lists flist" style="left:${m.lbox.x - 34}px;top:${m.lbox.y - 34}px;width:${m.lbox.w}px;font-size:${m.lbox.size}px;background:${m.lbox.bg || 'transparent'};pointer-events:none">${fl.innerHTML}</div>` : '';
    const canPickMain = pictures.filter(s => !s.lock).length > 1;
    const canShuffle = pictures.filter(s => !s.lock).length >= 2;
    openDlg(
      '<h3>Collage arrangement</h3>' +
      '<div class="arr-body"><div class="arr-sample-col">' +
      `<div class="arr-sample"><div style="width:${width}px;background:${pal(m).soft}">${slotsHTML(preview, 'coll', true)}` +
      flPreview +
      words.map(t => tboxHTML({ ...t, x: t.x - 34, y: t.y - 34 })).join('') + '</div></div>' +
      (canPickMain ? '<p class="arr-tip">Tap any photo above to feature it as your main photo.</p>' : '') +
      '</div><div class="arr-controls">' +
      (mainSlot() && !mainSlot().lock ? choices('position', 'Main photo', feature ? options.position : '', positions) : '') +
      (feature && (labels.length || mainSlot()?.labels?.length) ? choices('linked', 'Move words with this photo', linked ? 'yes' : 'no', [['yes', 'Yes'], ['no', 'No']]) : '') +
      choices('room', 'Room for words', options.room, positions) +
      (options.room ? choices('band', 'Space for words', options.band, [[41, 'One line'], [90, 'Two lines'], [170, 'Large']]) : '') +
      choices('gap', 'Space between photos', options.gap, [[0, 'None'], [5, 'Small'], [9, 'Medium'], [16, 'Wide']]) +
      choices('borders', 'White borders', options.borders, [['keep', 'Keep mine'], ['on', 'All'], ['off', 'None']]) +
      (locked.length ? '<small>Locked spots stay in place. Unlock them to use a preset.</small>' : '') +
      (!plan ? '<strong role="alert">There isn’t enough room. Try less space or unlock a photo.</strong>' : '') +
      `<div class="arr-act"><button class="btn main wide" data-x="fit" ${plan ? '' : 'disabled'}>Fit my ${n} photo${n === 1 ? '' : 's'}</button>` +
      (canShuffle ? `<button class="btn" data-x="shuffle" title="Try a fresh photo order">${ui('shuffle', 18)}Shuffle</button>` : '') + '</div></div></div>' +
      (!locked.length && LAYOUTS.some(([, r]) => r.length >= pictures.length) ?
        '<details class="arr-presets"><summary>Other arrangements with fixed spacing</summary><div class="icons">' +
        LAYOUTS.map(([label, rs], i) => rs.length < pictures.length ? '' :
          `<button data-x="preset" data-v="${i}"><svg viewBox="0 0 450 782" fill="#65847c">${diagram(rs)}</svg>${label}</button>`).join('') + '</div></details>' : '') +
      '<button class="btn wide" data-x="close">Cancel</button>'
    );
    box.classList.add('mid');
    // Allow clicking any unlocked photo in the preview to promote it as Main photo.
    box.querySelectorAll('.arr-sample .slot').forEach((el) => {
      const idx = +el.dataset.s;
      const sl = workingSlots[idx];
      if (!sl || !sl.img || sl.lock) return;
      el.classList.add('arr-pick');
      if (feature && idx === mainIdx) el.classList.add('arr-lead');
      el.dataset.x = 'mainpick';
      el.dataset.v = String(idx);
      el.title = 'Click to make this the main photo';
    });
    box.onclick = e => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      const { x, v } = b.dataset;
      if (x === 'close') return closeDlg();
      if (x === 'fit' || x === 'preset') {
        const next = x === 'fit' ? plan : planCollage({ ...m, slots: workingSlots }, width, options, null, LAYOUTS[+v][1]);
        if (!next) return;
        change(() => { Object.assign(m, next); app.sel = null; });
        return closeDlg();
      }
      if (x === 'mainpick') {
        mainIdx = +v;
        feature = true;
        if (!options.position) options.position = 'top';
        draw();
        return;
      }
      if (x === 'shuffle') {
        const idxs = workingSlots.map((s, i) => (isCollage(s) && s.img && !s.lock && (!feature || i !== mainIdx) ? i : -1)).filter(i => i >= 0);
        if (idxs.length >= 2) {
          const first = workingSlots[idxs[0]];
          for (let j = 0; j < idxs.length - 1; j++) workingSlots[idxs[j]] = workingSlots[idxs[j + 1]];
          workingSlots[idxs[idxs.length - 1]] = first;
        }
        draw();
        box.querySelector('[data-x="shuffle"]')?.focus({ preventScroll: true });
        return;
      }
      if (x === 'position') { feature = !!v; if (v) options.position = v; }
      else if (x === 'linked') linked = v === 'yes';
      else options[x] = ['gap', 'band'].includes(x) ? +v : v;
      draw();
      box.querySelector(`[data-x="${x}"][data-v="${v}"]`)?.focus({ preventScroll: true });
    };
  };
  draw();
}

export function openColors() {
  const S = app.S;
  const m = M();
  const p = pal(m);
  const box = $('#box');
  openDlg(
    `<h3>Colors for ${MN(S.cur)}</h3><p style="margin:0">Pick a ready-made set:</p>` +
    `<div class="icons" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">` +
    Object.entries(PALS).map(([k, v]) =>
      `<button data-x="pal" data-v="${k}" style="min-height:90px;gap:6px;${!m.custom && m.pal === k ? 'border-color:#222;border-width:3px' : ''}">` +
      `<span style="display:flex;gap:4px"><i style="width:34px;height:34px;border-radius:6px;background:${v.fr}"></i><i style="width:34px;height:34px;border-radius:6px;background:${v.soft}"></i><i style="width:34px;height:34px;border-radius:6px;background:${v.ac}"></i></span>` +
      `<b style="font-size:17px">${v.name}</b></button>`
    ).join('') +
    `</div><hr style="border:0;border-top:1px solid var(--line);width:100%">` +
    `<p style="margin:0"><b>Or mix your own.</b> Click a color box to choose any color.</p>` +
    `<div class="cp">` +
    `<label for="c1">Frame and month name band</label><input type="color" id="c1" data-k="fr" value="${p.fr}">` +
    `<label for="c2">Collage background</label><input type="color" id="c2" data-k="soft" value="${p.soft}">` +
    `<label for="c3">Month name letters</label><input type="color" id="c3" data-k="band" value="${p.band}">` +
    `<label for="c4">Holiday and list words</label><input type="color" id="c4" data-k="ac" value="${p.ac}">` +
    `<label for="c5">Paper</label><input type="color" id="c5" data-k="paper" value="${p.paper || '#ffffff'}"></div>` +
    `<button class="btn" data-x="all">Use these colors for every month</button>` +
    `<button class="btn main wide" data-x="close">Done</button>`
  );
  let snapped = false;
  box.querySelectorAll('input[type=color]').forEach((inp) => inp.addEventListener('input', () => {
    if (!snapped) { snap(); snapped = true; }
    m.custom = { ...pal(m), name: 'My colors', [inp.dataset.k]: inp.value };
    save();
    app.hooks.render(1);
  }));
  box.querySelectorAll('input[type=color]').forEach((inp) => inp.addEventListener('change', () => rememberColor(inp.value)));
  box.onclick = (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'close') return closeDlg();
    if (x === 'pal') { change(() => { m.pal = b.dataset.v; m.custom = null; }, 1); return openColors(); }
    if (x === 'all') {
      change(() => {
        for (let i = 0; i < 12; i++) {
          S.months[i].pal = m.pal;
          S.months[i].custom = m.custom ? { ...m.custom } : null;
        }
      }, 1);
      return closeDlg();
    }
  };
}

export function openFamily(focusLast, keepState = false) {
  const S = app.S;
  const box = $('#box');
  if (!keepState) {
    famFilterMonth = -1;
    famSearch = '';
    famTab = 'people';
  }
  const sorted = S.family.slice().sort((a, b) => (a.name === '' ? 99 : a.m) - (b.name === '' ? 99 : b.m) || a.d - b.d);
  const q = famSearch.trim().toLowerCase();
  const rows = sorted.filter((f) => {
    if (famFilterMonth >= 0 && f.m !== famFilterMonth && f.name !== '') return false;
    if (q && !(f.name || '').toLowerCase().includes(q) && f.name !== '') return false;
    return true;
  });
  const monthCounts = Array(12).fill(0);
  S.family.forEach((f) => { if (f.m >= 0 && f.m < 12 && (f.name || '').trim()) monthCounts[f.m]++; });
  const holOnCount = HOLS.filter(([k]) => !S.hol || S.hol[k] !== 0).length;
  const opt = (v, cur, l) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`;

  openDlg(
    `<div class="fam-head">` +
    `<h3>Important dates</h3>` +
    `<p class="fam-sub">Birthdays, anniversaries, graduations &amp; holidays appear on every year automatically.</p>` +
    `<div class="fam-tabs" role="tablist">` +
    `<button class="btn${famTab === 'people' ? ' on' : ''}" role="tab" aria-selected="${famTab === 'people'}" data-x="tab" data-v="people">People &amp; events (${S.family.filter(z => (z.name || '').trim()).length})</button>` +
    `<button class="btn${famTab === 'holidays' ? ' on' : ''}" role="tab" aria-selected="${famTab === 'holidays'}" data-x="tab" data-v="holidays">Holidays (${holOnCount} on)</button>` +
    `</div>` +
    (famTab === 'people'
      ? `<div class="fam-bar">` +
        `<button class="btn main" data-x="add">${ui('plus', 18)}Add a line</button>` +
        `<button class="btn" data-x="paste">Paste from Excel or email</button>` +
        `<input type="search" id="famq" value="${esc(famSearch)}" placeholder="Search names…" aria-label="Search names">` +
        `</div>` +
        `<div class="fam-months" role="group" aria-label="Filter by month">` +
        `<button class="mpill${famFilterMonth === -1 ? ' on' : ''}" data-x="fmo" data-v="-1">All</button>` +
        MONTHS.map((n, i) => `<button class="mpill${famFilterMonth === i ? ' on' : ''}${monthCounts[i] ? ' has' : ''}" data-x="fmo" data-v="${i}">${n.slice(0, 3)}${monthCounts[i] ? ` <i>${monthCounts[i]}</i>` : ''}</button>`).join('') +
        `</div>`
      : '') +
    `</div>` +
    `<div id="pastebox"></div>` +
    `<p class="note" id="famerr" role="alert" style="margin:0;color:var(--danger);font-size:16px;font-weight:700"></p>` +
    (famTab === 'people'
      ? `<div class="fam-scroll"><div class="sheetx"><div class="sheetin">` +
        `<div class="fam fam-th"><span>Name or event</span><span>What it is</span><span>Month</span><span>Day</span><span>Year</span><span>Repeats</span><span>Pic</span><span></span></div>` +
        (rows.length
          ? rows.map((f) => {
              const isDup = (f.name || '').trim() && sorted.filter((z) => famKey(z) === famKey(f)).length > 1;
              const isBad = f.d < 1 || f.d > (DIM[f.m] ?? 31);
              const picUrl = src(f.img) || '';
              return `<div class="fam${isDup ? ' dup' : ''}" data-f="${f.id}" title="${isDup ? 'This line is on the list twice' : ''}">` +
                `<input type="text" data-k="name" value="${esc(f.name)}" placeholder="Name" aria-label="Name or event">` +
                `<select data-k="kind" aria-label="What it is">${opt('b', f.kind, 'Birthday')}${opt('a', f.kind, 'Anniversary')}${opt('g', f.kind, 'Graduation')}${opt('e', f.kind, 'Other date')}</select>` +
                `<select data-k="m" aria-label="Month">${MONTHS.map((n, i) => opt(i, f.m, n.slice(0, 3))).join('')}</select>` +
                `<input type="number" data-k="d" min="1" max="${DIM[f.m] ?? 31}" value="${f.d ?? ''}" aria-label="Day"${isBad ? ' class="bad" title="That day doesn’t exist in this month"' : ''}>` +
                `<input type="number" data-k="y" value="${f.y ?? ''}" placeholder="${f.kind === 'b' ? 'born' : f.kind === 'a' ? 'married' : ''}" aria-label="Year">` +
                `<select data-k="once" aria-label="Every year">${opt('', f.once ? '1' : '', 'Every year')}${opt('1', f.once ? '1' : '', 'Only that year')}</select>` +
                `<button class="av${picUrl ? '' : ' av-empty'}" data-x="pic" title="${picUrl ? 'Change picture' : 'Add a face photo'}" aria-label="Choose picture for ${esc(f.name || 'this person')}" style="${picUrl ? `background-image:url('${picUrl}')` : ''}">${picUrl ? '' : ui('plus', 16)}</button>` +
                `<button class="btn fam-del" data-x="del" title="Remove ${esc(f.name || 'line')}" aria-label="Remove line">${ui('trash', 18)}</button></div>`;
            }).join('')
          : `<div class="fam-empty">No dates ${famFilterMonth >= 0 ? 'in ' + MONTHS[famFilterMonth] : 'match your search'} yet. Tap <b>Add a line</b> above to add one.</div>`) +
        `</div></div></div>`
      : `<div class="fam-hols">` +
        `<p style="margin:0;font-size:17px">Choose which automatic holidays appear across all 12 months:</p>` +
        `<div class="hol-grid">${HOLS.map(([k, l]) => {
          const on = !S.hol || S.hol[k] !== 0;
          return `<button class="btn hol-card${on ? ' on' : ''}" data-x="hol" data-v="${k}" aria-pressed="${on}">${ui(on ? 'boxOn' : 'boxOff', 22)}<span>${l}</span></button>`;
        }).join('')}</div></div>`) +
    `<div class="fam-foot"><button class="btn main wide" data-x="close">Done</button></div>`,
    { noAutoFocus: !focusLast }
  );
  box.classList.add('big', 'fam-dlg');
  if (focusLast) {
    const ins = box.querySelectorAll('input[data-k=name]');
    const target = ins[ins.length - 1];
    if (target) { target.scrollIntoView({ block: 'center' }); target.focus(); }
  }

  const fq = $('#famq');
  if (fq) {
    fq.oninput = (e) => {
      e.stopPropagation();
      famSearch = fq.value;
      const pos = fq.selectionStart;
      openFamily(false, true);
      const fq2 = $('#famq');
      if (fq2) { fq2.focus({ preventScroll: true }); fq2.setSelectionRange(pos, pos); }
    };
  }

  let snapped = false;
  const upd = (e) => {
    const r = e.target.closest('[data-f]');
    if (!r || !e.target.dataset.k) return;
    const f = S.family.find((x) => x.id === r.dataset.f);
    const k = e.target.dataset.k;
    let v = e.target.value;
    if (k === 'm' || k === 'd' || k === 'y') v = v === '' ? null : +v;
    if (k === 'once') v = !!v;
    const di = r.querySelector('[data-k=d]');
    const fe = $('#famerr');
    let note = '';
    if (k === 'd' && !(v >= 1 && v <= DIM[f.m])) {
      di.classList.add('bad');
      if (fe && e.type === 'change') {
        fe.textContent = `${MONTHS[f.m]} only has ${f.m === 1 ? 28 : DIM[f.m]} days${f.m === 1 ? ' (29 in leap years)' : ''}, so ${v ?? 'that'} can’t be used. The day stays ${f.d}.`;
      }
      if (e.type === 'change') di.value = f.d;
      return;
    }
    if (!snapped) { snap(); snapped = true; }
    f[k] = v;
    if (k === 'm' && f.d > DIM[f.m]) {
      note = `${MONTHS[f.m]} only has ${f.m === 1 ? '28 or 29' : DIM[f.m]} days, so the day was changed to ${DIM[f.m]}. Please check it.`;
      f.d = DIM[f.m];
      di.value = f.d;
    }
    save();
    di.max = DIM[f.m];
    di.classList.remove('bad');
    di.title = '';
    if (fe) fe.textContent = note;
  };
  box.oninput = upd;
  box.onchange = upd;
  box.onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.closest('[data-f]')) {
      e.preventDefault();
      const targetMo = famFilterMonth >= 0 ? famFilterMonth : (S.cur > 11 ? 0 : S.cur);
      change(() => S.family.push({ id: uid(), name: '', kind: 'b', m: targetMo, d: 1, y: null, img: null }), 1);
      openFamily(1, true);
    }
  };
  box.onclick = (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    const r = b.closest('[data-f]');
    const f = r && S.family.find((z) => z.id === r.dataset.f);
    if (x === 'close') {
      box.onkeydown = null;
      box.onchange = null;
      S.family = S.family.filter((z) => z.name.trim() || z.img);
      return closeDlg();
    }
    if (x === 'tab') { famTab = b.dataset.v; return openFamily(false, true); }
    if (x === 'fmo') { famFilterMonth = +b.dataset.v; return openFamily(false, true); }
    if (x === 'add') {
      const targetMo = famFilterMonth >= 0 ? famFilterMonth : (S.cur > 11 ? 0 : S.cur);
      change(() => S.family.push({ id: uid(), name: '', kind: 'b', m: targetMo, d: 1, y: null, img: null }), 1);
      return openFamily(1, true);
    }
    if (x === 'del') {
      const who = (f && f.name || '').trim();
      change(() => { S.family = S.family.filter((z) => z !== f); }, 1);
      if (who) app.hooks.toast(`Removed ${who}. Press Undo to bring it back.`);
      return openFamily(false, true);
    }
    if (x === 'hol') {
      change(() => { S.hol = S.hol || { us: 1, church: 1, season: 1, dst: 1 }; S.hol[b.dataset.v] = S.hol[b.dataset.v] === 0 ? 1 : 0; }, 1);
      return openFamily(false, true);
    }
    if (x === 'pic') {
      const who = (f && f.name || '').trim();
      return openLib(
        (id) => { change(() => { f.img = id; }, 1); openFamily(false, true); },
        300,
        true,
        () => openFamily(false, true),
        { title: who ? `Choose a picture for ${who}` : 'Choose a birthday picture' }
      );
    }
    if (x === 'paste') {
      $('#pastebox').innerHTML =
        `<div class="paste-card"><label for="pl" style="font-size:17px"><b>Paste or type one person per line</b>, for example:<br>` +
        `<span class="note" style="font-size:15px">Oscar, 12/1/1980 &nbsp;·&nbsp; Grandpa &amp; Grandma anniversary, December 28, 1975</span></label>` +
        `<textarea id="pl" rows="4"></textarea><div class="row" style="margin-top:8px"><button class="btn main" data-x="addlist">Add these to the list</button><button class="btn" data-x="cancelpaste">Cancel</button></div><p class="note" id="plmsg"></p></div>`;
      $('#pl').focus();
      return;
    }
    if (x === 'cancelpaste') { $('#pastebox').innerHTML = ''; return; }
    if (x === 'addlist') {
      const got = parseList($('#pl').value);
      if (!got.length) { $('#plmsg').textContent = 'No dates found. Each line needs a name and a date like 12/28 or December 28.'; return; }
      const have = new Set(S.family.map(famKey));
      const seen = new Set();
      got.forEach((g) => {
        if (g.kind === 'e') { g.y = g.y || S.year; g.once = true; }
        g.dup = have.has(famKey(g)) || seen.has(famKey(g));
        seen.add(famKey(g));
      });
      const kinds = { b: 'Birthday', a: 'Anniversary', g: 'Graduation', e: 'Other date' };
      const fresh = got.filter((g) => !g.dup);
      $('#pastebox').innerHTML =
        `<div class="demo" style="background:var(--soft);border-color:var(--line)"><b>Here is what I found. Does it look right?</b>` +
        got.map((g) => `<div style="${g.dup ? 'opacity:.6;text-decoration:line-through' : ''}">${esc(g.name)} · ${kinds[g.kind]} · ${MONTHS[g.m]} ${g.d}${g.y ? ', ' + g.y : ''}${g.once ? ' (that year only)' : ''}${g.dup ? ' (already on the list)' : ''}</div>`).join('') +
        (got.bad.length ? `<div style="color:var(--danger)"><b>I couldn't read ${got.bad.length === 1 ? 'this line' : 'these lines'}:</b><br>${got.bad.map(esc).join('<br>')}</div>` : '') +
        (fresh.length ? `<button class="btn main wide" data-x="addok">Add ${fresh.length === 1 ? 'this one' : 'these ' + fresh.length}</button>` : '<span>Everything here is already on the list.</span>') +
        `<button class="btn wide" data-x="paste">Change the list</button></div>`;
      box._fresh = fresh;
      return;
    }
    if (x === 'addok') {
      const f2 = (box._fresh || []).map(({ dup, ...g }) => g);
      change(() => S.family.push(...f2), 1);
      app.hooks.toast(f2.length === 1 ? '1 date added' : f2.length + ' dates added');
      return openFamily(false, true);
    }
  };
}

export function startMine() {
  change(() => { app.S = newCalendar(defaultYear()); app.sel = null; });
  app.hooks.toast('Your own ' + app.S.year + ' calendar is ready');
}

function yearPicker(id, label, current) {
  // Show the original year of an older backup until its owner chooses a new one.
  const legacy = CALENDAR_YEARS.includes(current) ? '' : `<option disabled selected>${current}</option>`;
  return `<div class="cp"><label for="${id}">${label}</label><select id="${id}" class="btn">${legacy}` +
    CALENDAR_YEARS.map(year => `<option${year === current ? ' selected' : ''}>${year}</option>`).join('') +
    '</select></div>';
}

export function openNewYear() {
  const S = app.S;
  const suggested = CALENDAR_YEARS.includes(S.year + 1) ? S.year + 1 : defaultYear();
  const box = $('#box');
  openDlg(
    `<h3>Start another calendar from this one?</h3>` +
    yearPicker('copyYear', 'Year for the new copy', suggested) +
    `<p style="margin:0"><b>Kept:</b> birthdays and important dates, colors, words and verses, collage arrangements, the cover and back cover, and all your pictures in My pictures.</p>` +
    `<p style="margin:0"><b>Cleared:</b> the big pictures, the collage photos and the notes on days, so you can fill them in fresh. Holidays move to the right days by themselves.</p>` +
    `<p style="margin:0"><b>Your ${S.year} calendar stays just as it is.</b> You can open either one by clicking the year at the top.</p>` +
    `<button class="btn main wide" data-x="go">Start the new calendar</button><button class="btn wide" data-x="close">Cancel</button>`
  );
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'close') return closeDlg();
    const oy = S.year;
    const ny = +$('#copyYear').value;
    const n = cloneForNextYear(S, ny);
    closeDlg();
    if (await useCal(n)) app.hooks.toast(`Your ${ny} calendar is ready. To open ${oy} again, click ${calName()} at the top.`);
  };
}

export function setYear(ny) {
  const S = app.S;
  const oy = S.year;
  if (ny === oy || !CALENDAR_YEARS.includes(ny)) return;
  change(() => {
    S.year = ny;
    for (const k in S.months) {
      S.months[k].texts.forEach((t) => {
        if (t.yearTok || t.text.trim() === String(oy)) {
          t.text = t.text.split(String(oy)).join(String(ny));
          t.yearTok = 1;
        }
      });
    }
  });
  app.hooks.toast('This calendar is now for ' + ny);
}

export function openCals() {
  const S = app.S;
  const box = $('#box');
  updIdx();
  const list = app.CALS.slice().sort((a, b) => (!!a.demo - !!b.demo) || b.year - a.year || b.savedAt - a.savedAt);
  openDlg(
    `<h3>My calendars</h3><p style="margin:0">Each year is kept as its own calendar, so starting a new year never changes an old one.</p>` +
    `<div class="cals">${list.map((c) => {
      const pct = Math.round((c.done || 0) / (c.total || 14) * 100);
      const label = c.demo === BENNETT ? 'Bennett family example' :
        c.demo === PREVIOUS_BENNETT ? 'Earlier Bennett example' :
        c.demo ? 'Example calendar' : c.year + ' calendar';
      return `<div class="calrow${c.id === app.CID ? ' cur' : ''}">` +
        `<div class="calrow-top"><div class="cinfo"><b>${label}</b>` +
        `<span>${c.done || 0} of ${c.total || 14} finished${c.savedAt ? ' · changed ' + when(c.savedAt) : ''}</span></div>` +
        `<div class="calrow-acts">${c.id === app.CID ? '<em>Open now</em>' : `<button class="btn main" data-x="open" data-v="${c.id}">Open</button><button class="btn" data-x="rm" data-v="${c.id}">Remove</button>`}</div></div>` +
        `<i class="pbar"><i style="width:${pct}%"></i></i></div>`;
    }).join('')}</div>` +
    `<p class="note" style="margin:0">A page counts as finished once you press “Mark finished” on it.</p>` +
    yearPicker('cy', "Year of the calendar that's open", S.year) +
    `<button class="btn main wide" data-x="newyear">Start another year from this one</button>` +
    `<button class="btn wide" data-x="blank">Start a new empty calendar</button>` +
    (S.demo === BENNETT ? '' : `<button class="btn wide" data-x="example">Look at an example calendar · The Bennetts</button>`) +
    `<h4 style="margin:6px 0 0;font-size:20px">Backups</h4>` +
    `<div class="row"><button class="btn" data-x="backup">Back up this calendar</button><button class="btn" data-x="backupall">Back up all my calendars</button></div>` +
    (app.persisted === false ? `<p class="note" style="margin:0">This browser may clear saved calendars when the computer runs low on space. Keep a backup copy somewhere safe.</p>` : '') +
    `<button class="btn wide" data-x="restore">Open a backup copy</button>` +
    `<button class="btn wide" data-x="close">Close</button>`
  );
  $('#cy').onchange = (e) => { setYear(+e.target.value); openCals(); };
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    const v = b.dataset.v;
    if (x === 'close') return closeDlg();
    if (x === 'newyear') return openNewYear();
    if (x === 'example') {
      closeDlg();
      await openBennett();
      return;
    }
    if (x === 'backup') return makeBackup();
    if (x === 'backupall') return makeBackup(true);
    if (x === 'restore') { closeDlg(); const f = $('#bfile'); f.value = ''; return f.click(); }
    if (x === 'blank') return openNewEmpty();
    if (x === 'open') {
      const o = await getCal(v);
      if (!o) { app.hooks.toast('That calendar could not be opened'); return; }
      closeDlg();
      if (await useCal(o, v)) app.hooks.toast('Opened the ' + (app.S.demo ? 'example' : app.S.year) + ' calendar');
      return;
    }
    if (x === 'rm') {
      if (b.dataset.sure) {
        app.CALS = app.CALS.filter((c) => c.id !== v);
        await idbDel('cal:' + v);
        await saveNow();
        app.hooks.toast('Calendar removed');
        return openCals();
      }
      b.dataset.sure = 1;
      b.textContent = 'Yes, remove it';
      b.classList.add('danger');
    }
  };
}

// Opens the Bennett example, reusing a saved copy so earlier edits are kept. Resolves true once it is open.
export async function openBennett() {
  // Earlier examples can contain the user's edits. Leave them in the list.
  const d = app.CALS.find(c => c.demo === BENNETT);
  $('#busyt').textContent = 'Opening the Bennett family calendar…';
  $('#busyb').style.width = '0';
  $('#busy').classList.add('open');
  try {
    const saved = d && await getCal(d.id);
    const ex = saved || await openExample({ progress: ratio => { $('#busyb').style.width = ratio * 100 + '%'; } });
    const ok = await useCal(ex, saved ? d.id : undefined);
    if (ok) app.hooks.toast(`This is an example. Click ${calName()} at the top to go back to yours.`);
    return ok;
  } catch {
    app.hooks.toast('The example could not open. Check your connection and browser storage, then try again.');
    return false;
  } finally {
    $('#busy').classList.remove('open');
  }
}

export function openHelp() {
  const cards = [
    ['palette', 'Start with a Look', 'Open <b>Looks &amp; themes</b> on the left to set colors, frames and fonts across every month in one click. You can always customize any month.'],
    ['photo', 'Big Picture & Collage', 'Tap any photo to swap, crop, zoom, rotate, brighten, or shape it into a heart, oval or arch. Double-tap a photo to pan &amp; zoom inside its frame.'],
    ['layout', 'Effortless Collages', 'Use <b>Collage arrangement</b> to feature a main photo, shuffle the order, adjust spacing, or drop one photo onto another to swap them.'],
    ['text', 'Stylish Words', 'Tap any words to select &amp; drag them anywhere. Pick a 1-tap <b>Quick style</b> (Magazine, Sticker, Ribbon, Bubble) or double-tap to edit text.'],
    ['list', 'Birthdays & Days', 'Add family birthdays once in <b>Important dates</b> (or paste a list from Excel/email). Tap any calendar square to add notes, symbols or day photos.'],
    ['pages', 'iPad & Touch Friendly', 'Pinch with two fingers to zoom the page or zoom inside a cropped photo. Use <b>All pages → On the wall</b> to flip through your calendar hanging up.']
  ];
  openDlg(
    lessonShelf() +
    `<h3>How to make your calendar</h3>` +
    `<div class="help-cards">${cards.map(([ic, title, body]) =>
      `<div class="help-card"><div class="hc-ic">${ui(ic, 24)}</div><div><b>${title}</b><p>${body}</p></div></div>`
    ).join('')}</div>` +
    `<p class="note" style="margin:0"><b>Undo &amp; Saving:</b> Press <b>Undo</b> at the top anytime. Your calendar saves automatically in this browser — click <b>${calName()}</b> at the top and use <b>Back up this calendar</b> to keep a copy safe.</p>` +
    `<button class="dedlink" data-x="ded">${ENVELOPE}<b>For Mom</b></button>` +
    `<button class="btn main wide" data-x="close">Got it</button>`,
    { noAutoFocus: true }
  );
  const box = $('#box');
  box.classList.add('mid');
  box.onclick = (e) => {
    const c = e.target.closest('.ls-card');
    if (c) return c.disabled || openLesson(c.dataset.lesson);
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'close') return closeDlg();
    if (b.dataset.x === 'ded') openDedication();
  };
}

// Her "A Scholl Original 4 U" heart, redrawn in outline as an old quill-and-ink calligraphy mark.
function heartMark(w, words = true) {
  const f = 'qi' + Math.random().toString(36).slice(2, 7);
  const ink = '#2c2017';
  const serif = `font-family="'Cormorant Garamond',Georgia,serif" font-style="italic" font-weight="600"`;
  return `<svg class="heartmark" viewBox="${words ? '30 10 260 245' : '40 14 220 210'}" width="${w}" role="img" aria-label="A Scholl Original, for you">` +
    `<defs><filter id="${f}" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale=".95" xChannelSelector="R" yChannelSelector="G"/></filter></defs>` +
    `<g filter="url(#${f})" stroke="${ink}" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M150 56C132 22 76 18 54 54 32 90 58 138 150 218 242 138 268 90 246 54 224 18 168 22 150 56" stroke-width="${words ? 2.1 : 4}"/>` +
    `<path d="M98 28C71 27 54 42 48 62 41 86 52 113 76 142" stroke-width="${words ? 3.2 : 5}" stroke-opacity=".88"/>` +
    `<path d="M249 72C252 102 232 138 184 184 168 200 157 211 150 218" stroke-width="${words ? 2.9 : 5}" stroke-opacity=".88"/>` +
    (words
      ? `<path d="M148 61C130 31 81 28 62 60 43 91 66 133 150 208 234 133 257 91 238 60 219 28 170 31 152 61" stroke-width=".9" stroke-opacity=".62"/>` +
        `<path d="M142 45C148 34 161 30 166 37 170 43 158 53 150 58" stroke-width="1.05" stroke-opacity=".72"/>` +
        `<g stroke-width=".7" stroke-opacity=".42"><path d="M72 136l10-6M80 145l11-7M88 154l11-7M97 163l11-7M106 172l11-7M116 181l11-7M126 190l10-6M136 199l8-5M224 136l-9-5M216 145l-9-5M208 154l-9-5M199 163l-8-5M190 172l-8-5M180 181l-7-4"/></g>` +
        `<path d="M150 218C140 235 114 244 94 237 84 233 87 225 98 227 121 231 158 250 198 238 211 234 214 226 205 225 198 224 195 229 201 232" stroke-width="1.35" stroke-opacity=".86"/>` +
        `<path d="M116 242C138 247 166 247 186 241" stroke-width=".75" stroke-opacity=".55"/>` +
        `<g transform="translate(232 190) rotate(-32)" stroke="#33251a"><path d="M-24 30C-2 18 28 2 58-24" stroke-width="1.5"/><path d="M-31 34-21 27-24 33Z" fill="${ink}" stroke="none"/>` +
        `<path d="M-4 17C6 5 18-7 30-15l-5 6C36-17 47-22 58-24" stroke-width="1.05" stroke-opacity=".85"/><path d="M-2 20C14 14 30 3 41-7l-6 3C44-10 52-17 58-24" stroke-width="1.05" stroke-opacity=".85"/>` +
        `<path d="M6 12l6-10M15 6l6-10M25-1l6-9M35-8l6-8M8 13l10-3M18 6l10-4M29-2l8-4" stroke-width=".6" stroke-opacity=".5"/></g>`
      : '') +
    `</g>` +
    (words
      ? `<g fill="${ink}" text-anchor="middle"><text x="150" y="77" ${serif} font-size="14.5" letter-spacing="2">A</text>` +
        `<text x="150" y="114" font-family="'Great Vibes',cursive" font-size="42">Scholl</text>` +
        `<text x="150" y="135" ${serif} font-size="14" letter-spacing="2.8">ORIGINAL</text>` +
        `<path d="M114 146Q132 142 144 146M156 146Q168 142 186 146" fill="none" stroke="${ink}" stroke-width=".9" stroke-opacity=".72" stroke-linecap="round"/><path d="M150 143.5l2.5 2.5-2.5 2.5-2.5-2.5Z" fill-opacity=".8"/>` +
        `<text x="150" y="173" ${serif} font-size="25">4</text><text x="150" y="197" ${serif} font-size="22">U</text></g>`
      : '') +
    `</svg>`;
}

// The 4U heart from the app's header, drawn in one color.
const mark4U = (w, col) =>
  `<svg viewBox="32 8 236 222" width="${w}" height="${(w * 222 / 236).toFixed(1)}" fill="none" stroke="${col}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `<path d="M150 56C132 22 76 18 54 54 32 90 58 138 150 218 242 138 268 90 246 54 224 18 168 22 150 56" stroke-width="13"/>` +
  `<path d="M98 28C71 27 54 42 48 62 41 86 52 113 76 142" stroke-width="19"/><path d="M249 72C252 102 232 138 184 184 168 200 157 211 150 218" stroke-width="18"/>` +
  `<g fill="${col}" stroke="none" font-family="'Cormorant Garamond',Georgia,serif" font-style="italic" font-weight="700" text-anchor="middle"><text x="120" y="120" font-size="70">4</text><text x="160" y="168" font-size="104">U</text></g></svg>`;

const wax = (r, w) =>
  `<circle cx="${r}" cy="${r}" r="${r - 0.5}" fill="#17514d" stroke="#0f3936"/><circle cx="${r}" cy="${r}" r="${r * 0.8}" fill="none" stroke="#fffaf1" stroke-opacity=".35" stroke-width=".8"/>` +
  `<g transform="translate(${r - w / 2} ${r - w * 0.47})">${mark4U(w, '#fffaf1')}</g>`;

// A letter in its envelope, sealed with the same heart.
const ENVELOPE = `<svg class="env" viewBox="0 0 66 50" aria-hidden="true">` +
  `<path d="M3 20 33 4 63 20Z" fill="#ecdfc2" stroke="#b8a57e" stroke-width="1.2" stroke-linejoin="round"/>` +
  `<g class="lt"><rect x="11" y="7" width="44" height="34" rx="1.5" fill="#fffdf6" stroke="#d6c9b2"/><path d="M17 15h32M17 21h26M17 27h30" stroke="#c9d9df" stroke-width="1.4"/></g>` +
  `<path d="M3 20H63V47H3Z" fill="#f6efe0" stroke="#b8a57e" stroke-width="1.2" stroke-linejoin="round"/><path d="M3 47 25 31M63 47 41 31" stroke="#c9b994" stroke-width="1.1"/>` +
  `<g transform="translate(19.5 17.5)">${wax(13.5, 21)}</g></svg>`;

const QUILL = `<svg class="quill" viewBox="0 0 260 22" aria-hidden="true">` +
  `<path d="M16 11C48 11 82 8 114 11c7 .8 11 2 16 0s9-.8 16 0c32 3 66 0 98 0" fill="none" stroke="#3b2b1e" stroke-width="1.05" stroke-opacity=".72" stroke-linecap="round"/>` +
  `<path d="M118 11c5-5 19-5 24 0-5 5-19 5-24 0Z" fill="none" stroke="#3b2b1e" stroke-width=".95" stroke-opacity=".75"/>` +
  `<circle cx="130" cy="11" r="1.8" fill="#3b2b1e" fill-opacity=".8"/><circle cx="12" cy="11" r="1.2" fill="#3b2b1e" fill-opacity=".5"/><circle cx="248" cy="11" r="1.2" fill="#3b2b1e" fill-opacity=".5"/></svg>`;

// A letter from her son, in pen on cream paper.
export function openDedication() {
  openDlg(
    `<div class="letter">` +
    `<svg class="wax" viewBox="0 0 64 64" aria-hidden="true">${wax(32, 42)}</svg>` +
    `<h3>For Mom</h3>${QUILL}` +
    `<blockquote class="verse">“This is the day the Lord has made; let us rejoice and be glad in it.”<span>Psalm 118:24</span></blockquote>` +
    `<p>Your father believed memories were meant to be held in your hands, turning the moments he loved into photo albums and picture books to keep close. You and Dad carried that gift forward—capturing a lifetime of travels and filling our home with the faces and places that mean the most.</p>` +
    `<p>For so many years, your Christmas calendars have been the heart of that tradition. Each season, you gave days of quiet care to choosing every photograph and arranging every month by hand—and then faithfully delivered your finished work to my sister, who helped bring every copy into print. Together, you gave our growing family something everyone waited for—a reminder, hanging on the wall all year long, of how much we are loved.</p>` +
    `<p>Tools come and go, but a tradition like yours deserves to stay. I made this application for you, and I share it freely in the hope that other families might feel that same warmth—slowing down, gathering their favorite memories, and making something real to give to the people they love.</p>` +
    `<p class="close">Every page made here begins with you.</p>` +
    `<p class="sign">With all my love,<br>Your son</p>` +
    `<div class="seal">${heartMark(270)}</div>` +
    `</div>`,
    { noAutoFocus: true, onCancel: openHelp }
  );
  $('#box').classList.add('mid', 'letterbox');
  // Clicking outside the letter folds it away, back to Help.
  $('#dlg').onclick = (e) => { if (e.target === e.currentTarget) closeDlg(true); };
}

export function welcomeBack(go) {
  const S = app.S;
  const box = $('#box');
  const ORD = PAGES();
  const n = ORD.filter((i) => pageState(i) === 'done').length;
  const next = ORD.find((i) => pageState(i) !== 'done');
  openDlg(
    `<h3>Welcome back</h3>` +
    `<div class="wb"><span>You're working on your <b>${S.year} calendar</b>.</span><span>${n} of ${PAGES().length} are finished.</span>${S.savedAt ? `<span class="note" style="font-size:16px">Last changed ${when(S.savedAt)}.</span>` : ''}</div>` +
    (next != null ? `<button class="btn main wide" data-x="next" style="min-height:64px;font-size:20px">Go on with ${MN(next)}</button>` : '<p style="margin:0;color:#2e7d4f"><b>Every page is finished. You can make the PDF to print.</b></p>') +
    `<button class="btn wide" data-x="all">See all pages</button>` +
    (S.cur !== next ? `<button class="btn wide" data-x="here">Stay on ${MN(S.cur)}</button>` : '')
  );
  box.onclick = (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    closeDlg();
    if (b.dataset.x === 'next') go(next);
    if (b.dataset.x === 'all') app.hooks.openOverview();
  };
}

export function bindDialogs() {
  const box = $('#box');
  const busy = $('#busy');

  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-x-close]')) {
      const closeBtn = box.querySelector('[data-x=close]');
      if (closeBtn) closeBtn.click();
      else closeDlg(true);
      return;
    }
    const b = e.target.closest('[data-x=close]');
    if (b && !box.onclick) closeDlg(true);
  });

  $('#file').addEventListener('change', async (e) => {
    const fs = [...e.target.files];
    if (!fs.length || !fileCb) return;
    if (fileMany) {
      $('#busyt').textContent = 'Adding pictures…';
      $('#busyb').style.width = '0';
      busy.classList.add('open');
      let n = 0, bad = 0, i = 0;
      for (const f of fs) {
        if (await addPicture(f, 3000)) n++;
        else bad++;
        i++;
        $('#busyb').style.width = (i / fs.length * 100) + '%';
      }
      busy.classList.remove('open');
      save();
      if (n) app.hooks.toast(n === 1 ? '1 picture added' : n + ' pictures added');
      fileCb();
      if (bad) badPics(bad);
    } else {
      const id = await addPicture(fs[0], fileMax);
      if (id) { save(); fileCb(id); app.hooks.toast('Picture added'); }
      else badPics(1);
    }
  });
}

// Looks: built-in starting looks plus the ones she saved, shared across calendars.
export async function savedLooks() {
  try { return JSON.parse((await idbGet('looks')) || '[]'); } catch (e) { return []; }
}

function lookCard(id, L, cur) {
  const ms = L.months || [];
  const sw = [0, 3, 6, 9, 11].map((i) => {
    const mm = ms[i] || {};
    const c = (mm.custom && mm.custom.fr) || (PALS[mm.pal] || PALS.cranberry).fr;
    return `<i style="flex:1;height:30px;background:${c}"></i>`;
  }).join('');
  const f = (ms[0] && ms[0].tfont) || 'friendly';
  return `<button class="lookc${cur ? ' on' : ''}" data-x="pick" data-v="${esc(id)}">` +
    `<span class="lsw">${sw}</span>` +
    `<b style="font-family:${(FONTS[f] || FONTS.friendly)[1]};font-size:24px;font-weight:${['script', 'fun', 'lobster', 'sketch', 'hand'].includes(f) ? 400 : 700}">${esc(L.name)}</b>` +
    `<small>${esc(L.desc || '')}</small></button>`;
}

async function lookList() {
  const mine = await savedLooks();
  return [...Object.entries(LOOKS), ...mine.map((L, i) => ['mine:' + i, L])];
}

export async function openLooks() {
  const S = app.S;
  const box = $('#box');
  const list = await lookList();
  openDlg(
    `<h3>The look of the whole calendar</h3>` +
    `<p style="margin:0">A look sets the month colors, month names, frames and caption boxes on every month. Your words, photos, notes and where things sit never change. You can always go back.</p>` +
    (S.prevLook ? `<button class="btn wide" data-x="back">${ui('reset', 22)}Go back to my old look (${esc(S.prevLook.name)})</button>` : '') +
    `<div class="looks">${list.map(([id, L]) => lookCard(id, L, S.look === id)).join('')}` +
    `<button class="lookc make" data-x="build"><span class="lsw"></span><b style="font-size:22px">Make my own look</b><small>Pick any color for each month, or one color for all of them</small></button></div>` +
    `<hr style="border:0;border-top:1px solid var(--line);width:100%">` +
    `<p style="margin:0"><b>Like how this calendar looks?</b> Save it as a look of your own, to use on another calendar.</p>` +
    `<div class="row"><input type="text" id="lookname" placeholder="Name your look, like Mom's 2026" aria-label="Name of your look"><button class="btn" data-x="save">Save my look</button></div>` +
    `<button class="btn wide" data-x="close">Close</button>`
  );
  box.classList.add('big');
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'close') return closeDlg();
    if (x === 'build') return openLookBuilder();
    if (x === 'back') {
      change(() => goBackLook(S), 1);
      closeDlg();
      return app.hooks.toast('Your old look is back');
    }
    if (x === 'save') {
      const name = ($('#lookname').value || '').trim() || `My ${S.year} look`;
      const mine = await savedLooks();
      mine.push(captureLook(S, name));
      await idbPut('looks', JSON.stringify(mine));
      app.hooks.toast(`Saved "${name}" as one of your looks`);
      return openLooks();
    }
    if (x === 'pick') {
      const id = b.dataset.v;
      const L = (list.find((z) => z[0] === id) || [])[1];
      if (!L || S.look === id) return;
      change(() => applyLook(S, L, id), 1);
      closeDlg();
      showLookBar(L.name);
    }
  };
}

// Her own look from any colors: starts from this calendar's month colors so she changes only what she wants.
export function openLookBuilder() {
  const S = app.S;
  const box = $('#box');
  const prev = Array.from({ length: 12 }, (_, i) => pal(S.months[i]));
  const cols = prev.map((p) => toHex(p.fr) || '#888888');
  let paper = toHex(prev[0].paper) || '#ffffff';
  const strip = () => [0, 3, 6, 9, 11].map((i) => `<i style="flex:1;height:30px;background:${cols[i]}"></i>`).join('');
  openDlg(
    `<h3>Make my own look</h3>` +
    `<p style="margin:0">Click a month's color box to choose any color. Your letters, frames, words and photos stay as they are.</p>` +
    `<div class="lb-all"><label class="cpick"><span class="rb" aria-hidden="true"></span>One color for every month<input type="color" id="lball" value="${cols[0]}"></label>` +
    `<label class="cpick"><i class="chipdot" id="lbpaperdot" style="width:26px;height:26px;border-radius:6px;background:${paper}"></i>Paper color<input type="color" id="lbpaper" value="${paper}"></label></div>` +
    `<div class="lb-months">${cols.map((c, i) => `<label class="cpick">${MONTHS[i].slice(0, 3)}<i style="background:${c}"></i><input type="color" data-lb="${i}" value="${c}" aria-label="${MONTHS[i]} color"></label>`).join('')}</div>` +
    `<span class="lsw" id="lbstrip" style="display:flex;border-radius:8px;overflow:hidden">${strip()}</span>` +
    `<label for="lbname" style="font-weight:700">Name your look</label><input type="text" id="lbname" placeholder="like Grandma's garden">` +
    `<button class="btn main wide" data-x="use">Save and use this look</button>` +
    `<button class="btn wide" data-x="cancel">Back to looks</button>`
  );
  box.classList.add('big');
  const paint = () => {
    box.querySelectorAll('[data-lb]').forEach((inp) => {
      inp.value = cols[+inp.dataset.lb];
      inp.previousElementSibling.style.background = cols[+inp.dataset.lb];
    });
    $('#lbstrip').innerHTML = strip();
  };
  box.querySelectorAll('[data-lb]').forEach((inp) => {
    inp.addEventListener('input', () => { cols[+inp.dataset.lb] = inp.value; paint(); });
    inp.addEventListener('change', () => rememberColor(inp.value));
  });
  const all = $('#lball');
  all.addEventListener('input', () => { cols.fill(all.value); paint(); });
  all.addEventListener('change', () => rememberColor(all.value));
  const pp = $('#lbpaper');
  pp.addEventListener('input', () => { paper = pp.value; $('#lbpaperdot').style.background = paper; });
  pp.addEventListener('change', () => rememberColor(pp.value));
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'cancel') return openLooks();
    if (b.dataset.x !== 'use') return;
    const name = ($('#lbname').value || '').trim() || `My ${S.year} colors`;
    const L = buildLook(S, name, cols, paper, prev);
    const mine = await savedLooks();
    mine.push(L);
    await idbPut('looks', JSON.stringify(mine));
    change(() => applyLook(S, L, 'mine:' + (mine.length - 1)), 1);
    closeDlg();
    showLookBar(name);
  };
}

// After applying a look she sees it on her real pages and decides.
function showLookBar(name) {
  const bb = $('#backbar');
  bb.innerHTML = `<span style="font-size:17px"><b>${esc(name)}</b> is on every month. Keep it?</span>` +
    `<button class="btn main" data-k="keep">Keep this look</button><button class="btn" data-k="back">Go back to my old look</button>`;
  bb.onclick = (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    if (b.dataset.k === 'back') { change(() => goBackLook(app.S), 1); app.hooks.toast('Your old look is back'); }
    bb.innerHTML = '';
    bb.onclick = null;
  };
}

export async function openNewEmpty() {
  const box = $('#box');
  const list = await lookList();
  const suggested = Math.max(defaultYear(), ...app.CALS.filter(c => !c.demo && CALENDAR_YEARS.includes(c.year)).map(c => c.year + 1));
  openDlg(
    `<h3>Start a new calendar</h3>` +
    yearPicker('blankYear', 'Year for the new calendar', defaultYear(suggested)) +
    `<p style="margin:0">Pick a look to start from. It only sets the starting colors and letters. You can change any of it, month by month.</p>` +
    `<div class="looks">${list.map(([id, L]) => lookCard(id, L, id === 'keepsake')).join('')}</div>` +
    `<button class="btn wide" data-x="close">Cancel</button>`
  );
  box.classList.add('big');
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'close') return closeDlg();
    const id = b.dataset.v;
    const L = (list.find((z) => z[0] === id) || [])[1];
    const year = +$('#blankYear').value;
    closeDlg();
    if (await useCal(newCalendar(year, id, L))) app.hooks.toast(`A new ${year} calendar is ready`);
  };
}
