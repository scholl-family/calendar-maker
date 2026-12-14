import { $, DIM, MN, MONTHS, esc, famKey, nextYear, uid, when } from '../core/util.js';
import { LAYOUTS, PALS, TLAYOUTS } from '../core/palettes.js';
import { ICONS, icon, ui } from '../core/icons.js';
import { HOLS, autoEvents, parseList } from '../core/dates.js';
import { app, CW, M, PAGES, lay, pageState, pal, src, tsrc } from '../state/store.js';
import { applyTLayout, backMonth, blankMonth, cloneForNextYear, coverMonth, newCalendar, novSample, sample } from '../state/model.js';
import { change, snap } from '../state/history.js';
import { addPicture, badPics, ensureImg, getCal, makeBackup, save, saveNow, updIdx, useCal, usedOn } from '../state/persistence.js';
import { idbDel } from '../state/idb.js';

let fileCb = null;
let fileMax = 3000;
let fileMany = false;

export function openDlg(html) {
  const dlg = $('#dlg');
  const box = $('#box');
  box.onclick = null;
  box.classList.remove('big');
  box.innerHTML =
    `<button class="x" aria-label="Close" data-x-close="1">${ui('close')}</button>` +
    html;
  dlg.classList.add('open');
  const f = box.querySelector('button:not([data-x-close]),input,textarea');
  if (f) f.focus();
}

export function closeDlg() {
  const dlg = $('#dlg');
  const box = $('#box');
  box.onclick = null;
  box.onkeydown = null;
  box.onchange = null;
  box.oninput = null;
  if (app.S && app.S.family) app.S.family = app.S.family.filter((z) => (z.name || '').trim() || z.img);
  dlg.classList.remove('open');
  app.hooks.render(1);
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
  const multi = opts && opts.multi;
  const pick = !!cb;
  const all = app.LIB.filter((x) => tsrc(x.id));
  const lib = app.libUnused ? all.filter((x) => !usedOn(x.id, 1).length) : all;
  const picked = [];

  openDlg(
    `<h3>${pick ? 'Choose a picture' : 'My pictures'}</h3>` +
    `<p style="margin:0">${multi ? `Click the pictures you want, up to ${multi}. They fill the empty spots in the order you click them.` : pick ? 'Click a picture to use it, or add new ones from your computer.' : 'Every picture you add is kept here, so you can use it again anywhere. Click a name to change it.'}</p>` +
    `<button class="btn ${multi ? '' : 'main '}wide" data-x="addnew" style="min-height:64px;font-size:20px">${ui('photo', 28)}${pick && !multi ? 'Choose a picture from my computer' : 'Add pictures from my computer'}</button>` +
    (all.length ? `<div class="row libtools"><input type="search" id="libq" placeholder="Find a picture by name" aria-label="Find a picture by name"><button class="btn" data-x="flt">${app.libUnused ? 'Show all pictures' : 'Show only pictures not used yet'}</button></div>` : '') +
    (lib.length
      ? `<div class="lib">${lib.map((x) => {
          const u = usedOn(x.id, 1);
          return `<div class="lp" data-n="${esc(x.name.toLowerCase())}"><button data-x="${multi ? 'tog' : pick ? 'use' : 'view'}" data-v="${x.id}" style="background-image:url('${tsrc(x.id)}')" aria-label="${esc(x.name)}"></button>${pick ? `<span>${esc(x.name)}</span>` : `<input class="lpn" data-v="${x.id}" value="${esc(x.name)}" aria-label="Name of this picture">`}<small>${u.length ? 'Used: ' + u.join(', ') : 'Not used yet'}</small>${!pick && !u.length ? `<button class="btn" data-x="rm" data-v="${x.id}" style="min-height:40px;font-size:15px;padding:4px 8px">Remove</button>` : ''}</div>`;
        }).join('')}</div>`
      : '<p class="note" style="margin:0">No pictures yet.</p>') +
    (multi ? `<button class="btn main wide" data-x="usemany" disabled>Click the pictures you want</button>` : '') +
    (allowNone ? '<button class="btn wide" data-x="none">No picture</button>' : '') +
    `<button class="btn wide" data-x="close">${pick ? 'Cancel' : 'Done'}</button>`
  );
  box.classList.add('big');

  const q = $('#libq');
  if (q) {
    q.oninput = () => {
      const t = q.value.trim().toLowerCase();
      box.querySelectorAll('.lp').forEach((el) => { el.style.display = !t || el.dataset.n.includes(t) ? '' : 'none'; });
    };
  }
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
    if (x === 'close') { closeDlg(); return onCancel && onCancel(); }
    if (x === 'none') { closeDlg(); return cb(null); }
    if (x === 'flt') { app.libUnused = !app.libUnused; return openLib(cb, max, allowNone, onCancel, opts); }
    if (x === 'tog') {
      const id = b.dataset.v;
      const k = picked.indexOf(id);
      if (k >= 0) picked.splice(k, 1);
      else if (picked.length < multi) picked.push(id);
      else { app.hooks.toast('There are only ' + multi + ' empty spots'); return; }
      box.querySelectorAll('.lp').forEach((el) => {
        const v = el.querySelector('[data-v]').dataset.v;
        const j = picked.indexOf(v);
        el.classList.toggle('on', j >= 0);
        el.firstElementChild.dataset.n = j >= 0 ? j + 1 : '';
      });
      const u = box.querySelector('[data-x=usemany]');
      u.disabled = !picked.length;
      u.textContent = picked.length ? `Use ${picked.length === 1 ? 'this picture' : 'these ' + picked.length + ' pictures'}` : 'Click the pictures you want';
      return;
    }
    if (x === 'usemany') {
      for (const id of picked) await ensureImg(id);
      closeDlg();
      return cb(picked.slice());
    }
    if (x === 'addnew') {
      if (multi) return browse(() => openLib(cb, max, allowNone, onCancel, opts), 3000, true);
      if (pick) return browse((id) => { closeDlg(); cb(id); }, max, false);
      return browse(() => openLib(), 3000, true);
    }
    if (x === 'use') { await ensureImg(b.dataset.v); closeDlg(); return cb(b.dataset.v); }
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

export function openDay(d) {
  const S = app.S;
  const m = M();
  const y = S.year;
  const dt = new Date(y, S.cur, d);
  const items = m.days[d] || [];
  const auto = autoEvents(y, S.hol)[`${S.cur}-${d}`] || [];
  const fam = S.family.filter((f) => f.m === S.cur && f.d === d && (!f.once || f.y === y));
  const box = $('#box');

  openDlg(
    `<h3>${dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h3>` +
    (items.length || auto.length || fam.length ? '<p style="margin:0">On this day:</p>' : '') +
    fam.map((f) => `<div class="item"><span>${{ b: 'Birthday', a: 'Anniversary', g: 'Graduation', e: 'Important date' }[f.kind]}: ${esc(f.name)}</span></div>`).join('') +
    auto.map((e) => {
      const hid = m.hide[d + '|' + e.label];
      return `<div class="item"><span style="${hid ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(e.label)}</span><button class="btn" data-x="hide" data-v="${esc(e.label)}">${hid ? 'Show it' : 'Hide it'}</button></div>`;
    }).join('') +
    items.map((it, i) =>
      `<div class="item">` +
      (it.t === 'icon'
        ? `<span style="display:flex;align-items:center;gap:8px"><span style="width:36px;display:inline-block">${icon(it.v)}</span>${ICONS[it.v === 'cap' ? 'grad' : it.v]?.[0] || ''}</span>`
        : it.t === 'photo'
          ? `<span><span style="display:inline-block;width:60px;height:46px;vertical-align:middle;background:url('${src(it.v)}') center/cover;border-radius:4px"></span> Picture</span>`
          : `<input type="text" class="ntin" data-i="${i}" value="${esc(it.v)}" aria-label="Note" style="flex:1;font-size:19px;padding:8px;border-radius:8px;border:2px solid var(--line);background:var(--soft)">`) +
      `<button class="btn" data-x="rm" data-v="${i}">Remove</button></div>`
    ).join('') +
    (items.some((it) => it.t === 'note') ? '<p class="note" style="margin:0">Click a note to change its words.</p>' : '') +
    `<div id="dayadd" style="display:flex;flex-direction:column;gap:10px">` +
    `<button class="btn main wide" data-x="note">Write a note</button>` +
    `<button class="btn main wide" data-x="photo">Add a picture</button>` +
    `<button class="btn main wide" data-x="sym">Add a symbol</button></div>` +
    `<button class="btn wide" data-x="close">Close</button>`
  );

  box.onchange = (e) => {
    const el = e.target.closest('.ntin');
    if (!el) return;
    const v = el.value.trim();
    const i = +el.dataset.i;
    if (!v) return;
    change(() => { m.days[d][i].v = v; }, 1);
    app.hooks.toast('Note changed');
  };
  box.onclick = (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'close') return closeDlg();
    if (x === 'rm') { change(() => m.days[d].splice(+b.dataset.v, 1)); return openDay(d); }
    if (x === 'hide') {
      change(() => {
        const k = d + '|' + b.dataset.v;
        if (m.hide[k]) delete m.hide[k];
        else m.hide[k] = 1;
      });
      return openDay(d);
    }
    if (x === 'photo') return pickFile((id) => { change(() => (m.days[d] = m.days[d] || []).push({ t: 'photo', v: id })); openDay(d); }, 300);
    if (x === 'note') {
      $('#dayadd').innerHTML = `<label for="nt" style="font-size:20px">Your note</label><textarea id="nt" rows="2" placeholder="like Choir concert 7pm"></textarea><button class="btn main wide" data-x="savenote">Put it on the calendar</button>`;
      $('#nt').focus();
      return;
    }
    if (x === 'savenote') {
      const v = $('#nt').value.trim();
      if (v) change(() => (m.days[d] = m.days[d] || []).push({ t: 'note', v }));
      return openDay(d);
    }
    if (x === 'sym') {
      $('#dayadd').innerHTML = `<p style="margin:0">Click a symbol to add it:</p><div class="icons">${Object.entries(ICONS).map(([k, v]) => `<button data-x="addsym" data-v="${k}">${icon(k)}${v[0]}</button>`).join('')}</div>`;
      return;
    }
    if (x === 'addsym') { change(() => (m.days[d] = m.days[d] || []).push({ t: 'icon', v: b.dataset.v })); return openDay(d); }
  };
}

export function openReset() {
  const S = app.S;
  const ex = S.cur >= 10;
  const box = $('#box');
  openDlg(
    `<h3>Start ${MN(S.cur)} over?</h3>` +
    `<p style="margin:0">This clears the pictures, words and day notes on ${MN(S.cur)} only. Your important dates stay. If you change your mind, press Undo.</p>` +
    (ex ? `<button class="btn main wide" data-x="ex">Go back to the example page</button>` : '') +
    `<button class="btn ${ex ? '' : 'main '}wide" data-x="blank">Start with a blank page</button>` +
    `<button class="btn wide" data-x="close">Cancel</button>`
  );
  box.onclick = (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const x = b.dataset.x;
    if (x === 'close') return closeDlg();
    change(() => {
      S.months[S.cur] = x === 'ex'
        ? (S.cur === 10 ? novSample() : S.cur === 11 ? sample().months[11] : S.cur === 12 ? coverMonth(S.year) : backMonth())
        : S.cur === 12 ? coverMonth(S.year) : S.cur === 13 ? backMonth() : blankMonth(S.cur);
      app.sel = null;
    });
    closeDlg();
  };
}

export function openTLayout() {
  const m = M();
  const box = $('#box');
  openDlg(
    `<h3>Big picture arrangement</h3>` +
    `<p style="margin:0">Choose how the pictures share the top page. Your pictures stay. Afterwards, click an empty spot to add a picture.</p>` +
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

export function openLayout() {
  const box = $('#box');
  openDlg(
    `<h3>Collage arrangement</h3>` +
    `<p style="margin:0">Pick a starting arrangement. Your photos stay; you can still drag each one afterwards.</p>` +
    `<div class="icons" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">` +
    LAYOUTS.map((l, i) =>
      `<button data-x="${i}" style="min-height:150px;padding:8px"><svg viewBox="0 0 450 782" style="width:70px;height:110px">` +
      l[1].map((r) => (r[4] ? `<ellipse cx="${r[0] + r[2] / 2}" cy="${r[1] + r[3] / 2}" rx="${r[2] / 2}" ry="${r[3] / 2}" fill="#9aa"/>` : `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="#9aa"/>`)).join('') +
      `</svg>${l[0]}</button>`
    ).join('') +
    `</div><button class="btn wide" data-x="close">Close</button>`
  );
  box.onclick = (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'close') return closeDlg();
    const L = LAYOUTS[+b.dataset.x][1];
    const m = M();
    change(() => {
      const keepO = m.slots.filter((s) => lay(s) !== 'coll');
      const pics = m.slots.filter((s) => s.img && lay(s) === 'coll').map((s) => ({ img: s.img, cap: s.cap, capPos: s.capPos, capBg: s.capBg }));
      const K = CW() / 450;
      m.slots = L.map((r, i) => ({
        img: pics[i]?.img || null,
        cap: pics[i]?.cap || '',
        capPos: pics[i]?.capPos,
        capBg: pics[i]?.capBg,
        x: Math.round(r[0] * K),
        y: r[1],
        w: Math.round(r[2] * K),
        h: r[3],
        round: !!r[4]
      }));
      pics.slice(L.length).forEach((p, j) => m.slots.push({ ...p, x: 40 + j * 30, y: 40 + j * 30, w: 160, h: 130, round: false }));
      m.slots.push(...keepO);
      app.sel = null;
    });
    closeDlg();
  };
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

export function openFamily(focusLast) {
  const S = app.S;
  const box = $('#box');
  const rows = S.family.slice().sort((a, b) => (a.name === '' ? 99 : a.m) - (b.name === '' ? 99 : b.m) || a.d - b.d);
  const opt = (v, cur, l) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`;

  openDlg(
    `<h3>Important dates</h3><p style="margin:0">Type a name and a date on each line, like a spreadsheet. Everything here goes on the calendar by itself, every year, with a little picture on birthdays. Press Enter for a new line.</p>` +
    `<div class="sheetx"><div class="sheetin">` +
    `<div class="fam"><span>Name or event</span><span>What it is</span><span>Month</span><span>Day</span><span>Year</span><span>Every year?</span><span>Pic</span><span></span></div>` +
    rows.map((f) => {
      const isDup = (f.name || '').trim() && rows.filter((z) => famKey(z) === famKey(f)).length > 1;
      const isBad = f.d < 1 || f.d > (DIM[f.m] ?? 31);
      return `<div class="fam${isDup ? ' dup' : ''}" data-f="${f.id}" title="${isDup ? 'This line is on the list twice' : ''}">` +
        `<input type="text" data-k="name" value="${esc(f.name)}" placeholder="Name" aria-label="Name or event">` +
        `<select data-k="kind" aria-label="What it is">${opt('b', f.kind, 'Birthday')}${opt('a', f.kind, 'Anniversary')}${opt('g', f.kind, 'Graduation')}${opt('e', f.kind, 'Other date')}</select>` +
        `<select data-k="m" aria-label="Month">${MONTHS.map((n, i) => opt(i, f.m, n.slice(0, 3))).join('')}</select>` +
        `<input type="number" data-k="d" min="1" max="${DIM[f.m] ?? 31}" value="${f.d ?? ''}" aria-label="Day"${isBad ? ' class="bad" title="That day doesn’t exist in this month"' : ''}>` +
        `<input type="number" data-k="y" value="${f.y ?? ''}" placeholder="${f.kind === 'b' ? 'born' : f.kind === 'a' ? 'married' : ''}" aria-label="Year">` +
        `<select data-k="once" aria-label="Every year">${opt('', f.once ? '1' : '', 'Yes')}${opt('1', f.once ? '1' : '', 'Only that year')}</select>` +
        `<button class="av" data-x="pic" title="Choose picture" aria-label="Choose picture" style="background-image:url('${src(f.img) || ''}')"></button>` +
        `<button class="btn" data-x="del" aria-label="Remove line">✕</button></div>`;
    }).join('') +
    `</div></div>` +
    `<p class="note" id="famerr" role="alert" style="margin:0;color:#9b1c1c;font-size:17px;font-weight:700"></p>` +
    `<div class="row"><button class="btn" data-x="add">Add a line</button><button class="btn" data-x="paste">Paste a list from Excel or email</button></div>` +
    `<div id="pastebox"></div>` +
    `<p style="margin:0"><b>Holidays to show on this calendar</b> (click to turn on or off)</p>` +
    `<div class="row">${HOLS.map(([k, l]) => {
      const on = !S.hol || S.hol[k] !== 0;
      return `<button class="btn" data-x="hol" data-v="${k}" aria-pressed="${on}" style="${on ? 'border-color:var(--ink);border-width:3px' : 'opacity:.7'}">${on ? ui('check', 20) : ''}${l}</button>`;
    }).join('')}</div>` +
    `<button class="btn main wide" data-x="close">Done</button>`
  );
  box.classList.add('big');
  if (focusLast) {
    const ins = box.querySelectorAll('input[data-k=name]');
    ins[ins.length - 1]?.focus();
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
      change(() => S.family.push({ id: uid(), name: '', kind: 'b', m: S.cur > 11 ? 0 : S.cur, d: 1, y: null, img: null }), 1);
      openFamily(1);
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
    if (x === 'add') {
      change(() => S.family.push({ id: uid(), name: '', kind: 'b', m: S.cur > 11 ? 0 : S.cur, d: 1, y: null, img: null }), 1);
      return openFamily(1);
    }
    if (x === 'del') { change(() => { S.family = S.family.filter((z) => z !== f); }, 1); return openFamily(); }
    if (x === 'hol') {
      change(() => { S.hol = S.hol || { us: 1, church: 1, season: 1, dst: 1 }; S.hol[b.dataset.v] = S.hol[b.dataset.v] === 0 ? 1 : 0; }, 1);
      return openFamily();
    }
    if (x === 'pic') return openLib((id) => { change(() => { f.img = id; }, 1); openFamily(); }, 300, true, () => openFamily());
    if (x === 'paste') {
      $('#pastebox').innerHTML =
        `<label for="pl" style="font-size:18px">Paste or type one person per line, for example:<br>` +
        `<span class="note" style="font-size:16px">Oscar, 12/1/1980<br>Grandpa &amp; Grandma anniversary, December 28, 1975</span></label>` +
        `<textarea id="pl" rows="5"></textarea><button class="btn main wide" data-x="addlist" style="margin-top:8px">Add these to the list</button><p class="note" id="plmsg"></p>`;
      $('#pl').focus();
      return;
    }
    if (x === 'addlist') {
      const got = parseList($('#pl').value);
      if (!got.length) { $('#plmsg').textContent = 'No dates found. Each line needs a name and a date like 12/28 or December 28.'; return; }
      const have = new Set(S.family.map(famKey));
      const seen = new Set();
      got.forEach((g) => { g.dup = have.has(famKey(g)) || seen.has(famKey(g)); seen.add(famKey(g)); });
      const kinds = { b: 'Birthday', a: 'Anniversary', g: 'Graduation', e: 'Other date' };
      const fresh = got.filter((g) => !g.dup);
      $('#pastebox').innerHTML =
        `<div class="demo" style="background:var(--soft);border-color:var(--line)"><b>Here is what I found. Does it look right?</b>` +
        got.map((g) => `<div style="${g.dup ? 'opacity:.6;text-decoration:line-through' : ''}">${esc(g.name)} · ${kinds[g.kind]} · ${MONTHS[g.m]} ${g.d}${g.y ? ', ' + g.y : ''}${g.dup ? ' (already on the list)' : ''}</div>`).join('') +
        (got.bad.length ? `<div style="color:#9b1c1c"><b>I couldn't read ${got.bad.length === 1 ? 'this line' : 'these lines'}:</b><br>${got.bad.map(esc).join('<br>')}</div>` : '') +
        (fresh.length ? `<button class="btn main wide" data-x="addok">Add ${fresh.length === 1 ? 'this one' : 'these ' + fresh.length}</button>` : '<span>Everything here is already on the list.</span>') +
        `<button class="btn wide" data-x="paste">Change the list</button></div>`;
      box._fresh = fresh;
      return;
    }
    if (x === 'addok') {
      const f2 = (box._fresh || []).map(({ dup, ...g }) => g);
      change(() => S.family.push(...f2), 1);
      app.hooks.toast(f2.length === 1 ? '1 date added' : f2.length + ' dates added');
      return openFamily();
    }
  };
}

export function startMine() {
  change(() => { app.S = newCalendar(nextYear()); app.sel = null; });
  app.hooks.toast('Your own ' + app.S.year + ' calendar is ready');
}

export function openNewYear() {
  const S = app.S;
  const ny = S.year + 1;
  const box = $('#box');
  openDlg(
    `<h3>Start the ${ny} calendar from this one?</h3>` +
    `<p style="margin:0"><b>Kept:</b> birthdays and important dates, colors, words and verses, collage arrangements, the cover and back cover, and all your pictures in My pictures.</p>` +
    `<p style="margin:0"><b>Cleared:</b> the big pictures, the collage photos and the notes on days, so you can fill them in fresh. Holidays move to the right days by themselves.</p>` +
    `<p style="margin:0"><b>Your ${S.year} calendar stays just as it is.</b> The ${ny} calendar is a new copy, and you can open either one from My calendars.</p>` +
    `<button class="btn main wide" data-x="go">Start ${ny}</button><button class="btn wide" data-x="close">Cancel</button>`
  );
  box.onclick = async (e) => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'close') return closeDlg();
    const oy = S.year;
    const n = cloneForNextYear(S);
    closeDlg();
    await useCal(n);
    app.hooks.toast(`Your ${ny} calendar is ready. ${oy} is kept in My calendars.`);
  };
}

export function setYear(ny) {
  const S = app.S;
  const oy = S.year;
  if (ny === oy) return;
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
  const list = app.CALS.slice().sort((a, b) => (a.demo - b.demo) || b.year - a.year || b.savedAt - a.savedAt);
  openDlg(
    `<h3>My calendars</h3><p style="margin:0">Each year is kept as its own calendar, so starting a new year never changes an old one.</p>` +
    `<div class="cals">${list.map((c) =>
      `<div class="calrow${c.id === app.CID ? ' cur' : ''}"><div class="cinfo"><b>${c.demo ? 'Example calendar' : c.year + ' calendar'}</b>` +
      `<span>${c.done || 0} of ${c.total || 14} sections finished${c.savedAt ? ' · changed ' + when(c.savedAt) : ''}</span>` +
      `<i class="pbar"><i style="width:${Math.round((c.done || 0) / (c.total || 14) * 100)}%"></i></i></div>` +
      (c.id === app.CID ? '<em>Open now</em>' : `<button class="btn main" data-x="open" data-v="${c.id}">Open</button><button class="btn" data-x="rm" data-v="${c.id}">Remove</button>`) +
      `</div>`
    ).join('')}</div>` +
    `<p class="note" style="margin:0;font-size:16px">A page counts as finished once you press “Finish” on it.</p>` +
    `<div class="cp"><label for="cy">Year of the calendar that's open</label><select id="cy" class="btn" style="min-height:48px">${[S.year - 2, S.year - 1, S.year, S.year + 1, S.year + 2].map((v) => `<option${v === S.year ? ' selected' : ''}>${v}</option>`).join('')}</select></div>` +
    `<button class="btn main wide" data-x="newyear">Start the ${S.year + 1} calendar from this one</button>` +
    `<button class="btn wide" data-x="blank">Start a new empty calendar</button>` +
    (S.demo ? '' : `<button class="btn wide" data-x="example">Look at an example calendar</button>`) +
    `<div class="row"><button class="btn" data-x="backup">Back up this calendar</button><button class="btn" data-x="backupall">Back up all my calendars</button></div>` +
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
      const d = app.CALS.find((c) => c.demo);
      const o = d && await getCal(d.id);
      if (o) await useCal(o, d.id);
      else { const ex = sample(); ex.demo = 1; await useCal(ex); }
      return app.hooks.toast('This is an example. Open My calendars to go back to yours.');
    }
    if (x === 'backup') return makeBackup();
    if (x === 'backupall') return makeBackup(true);
    if (x === 'restore') { closeDlg(); const f = $('#bfile'); f.value = ''; return f.click(); }
    if (x === 'blank') {
      closeDlg();
      await useCal(newCalendar(Math.max(nextYear(), ...app.CALS.filter((c) => !c.demo).map((c) => c.year + 1))));
      return app.hooks.toast('A new ' + app.S.year + ' calendar is ready');
    }
    if (x === 'open') {
      const o = await getCal(v);
      if (!o) { app.hooks.toast('That calendar could not be opened'); return; }
      closeDlg();
      await useCal(o, v);
      return app.hooks.toast('Opened the ' + (app.S.demo ? 'example' : app.S.year) + ' calendar');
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

export function openHelp() {
  openDlg(
    `<h3>How to make your calendar</h3>` +
    `<ol class="help" style="margin:0;padding-left:24px;font-size:19px">` +
    `<li><b>Pick a month</b> on the left, or use the arrows above the page. Use <b>Months</b> and <b>Tools</b> to hide or show side panels for more room.</li>` +
    `<li><b>Big picture:</b> click it, or drag a photo from your computer onto it.</li>` +
    `<li><b>Words:</b> click any words and type. To move them, hold the blue tab and drag.</li>` +
    `<li><b>Collage:</b> click a photo to change it. Drag it to move it. Drag the blue corner dot to resize. You can make it a heart, oval or star, and zoom in.</li>` +
    `<li><b>Days:</b> click a day to add a note, a picture or a symbol.</li>` +
    `<li><b>Birthdays:</b> type them once in “Important dates”. They appear every year by themselves.</li>` +
    `<li><b>Made a mistake?</b> Press <b>Undo</b> at the top. You can press it many times.</li>` +
    `<li><b>Done?</b> Press <b>Make PDF to print</b>.</li></ol>` +
    `<p class="note" style="margin:0">Your work saves automatically in this web browser on this computer. It stays when you close or refresh the page, but does not follow you to another computer. Use “Back up” in My calendars now and then to save a copy somewhere safe.</p>` +
    `<button class="btn main wide" data-x="close">Got it</button>`
  );
}

export function welcomeBack(go) {
  const S = app.S;
  const box = $('#box');
  const ORD = PAGES();
  const n = ORD.filter((i) => pageState(i) === 'done').length;
  const next = ORD.find((i) => pageState(i) !== 'done');
  openDlg(
    `<h3>Welcome back</h3>` +
    `<div class="wb"><span>You're working on your <b>${S.year} calendar</b>.</span><span>${n} of ${PAGES().length} sections are finished.</span>${S.savedAt ? `<span class="note" style="font-size:16px">Last changed ${when(S.savedAt)}.</span>` : ''}</div>` +
    (next != null ? `<button class="btn main wide" data-x="next" style="min-height:64px;font-size:20px">Go on with ${MN(next)}</button>` : '<p style="margin:0;color:#2e7d4f"><b>Every section is finished. You can make the PDF to print.</b></p>') +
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
      else closeDlg();
      return;
    }
    const b = e.target.closest('[data-x=close]');
    if (b && !box.onclick) closeDlg();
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
