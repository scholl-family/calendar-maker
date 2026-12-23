import { $, MN3, esc, loadScript, tapWords, uid } from '../core/util.js';
import { app, fileState, PAGES, shelfName, src, summarize } from './store.js';
import { migrate } from './model.js';
import { EXAMPLES } from './example.js';
import { idbAllKeys, idbDel, idbGet, idbPut, idbPutMany, idbWriteError } from './idb.js';
import { readPhotoMeta } from '../core/photo-meta.js';

let saveTimer = null;

const coarse = () => !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
export const here = () => (coarse() ? 'iPad' : 'computer');
const shortWhen = (t) => {
  const d = new Date(t);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'long', day: 'numeric' });
};

export function status() {
  const el = $('#saved');
  if (!el) return;
  const sb = $('#savebtn');
  el.classList.remove('saving');
  el.classList.toggle('fail', app.saveFail);
  const e = app.CALS.find((c) => c.id === app.CID);
  const f = e && !app.placeholder ? fileState(e) : { k: 'none' };
  if (sb) {
    sb.hidden = !!(app.S && app.S.demo) || app.placeholder;
    sb.classList.toggle('did', f.k === 'saved');
    sb.title = f.k === 'saved'
      ? `Backup copy made ${shortWhen(f.at)}, with everything as it is now`
      : 'Save a backup copy of this calendar in a file';
  }
  if (app.saveFail) {
    el.innerHTML = `Not kept on this ${here()}. <u>Save now</u>`;
    el.title = 'This browser would not keep your latest changes. Save a backup copy of all your calendars now so nothing is lost.';
    return;
  }
  if (app.S && app.S.demo) {
    el.innerHTML = "Practice copy.<br>Yours aren't touched.";
    el.title = 'This is an example to practice on. Nothing you do here changes your own calendars.';
    return;
  }
  el.innerHTML = `Changes kept<br>on this ${here()}`;
  el.title = `Your calendar is kept in this browser on this ${here()}. A backup copy is a file you keep somewhere else too.`;
}

// kind: 'view' for page turns and upgrades, 'lib' for My pictures details. Neither counts as a change to the calendar.
export function save(kind) {
  if (!app.S || app.placeholder) return;
  const el = $('#saved');
  if (el) {
    el.classList.remove('fail');
    el.classList.add('saving');
    el.textContent = 'Keeping your changes…';
  }
  app.S.savedAt = Date.now();
  if (!kind) app.S.changedAt = app.S.savedAt;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}

export function updIdx() {
  if (!app.CID) app.CID = 'c' + uid();
  const idx = app.CALS.findIndex((c) => c.id === app.CID);
  const entry = {
    ...(idx < 0 ? {} : app.CALS[idx]),
    id: app.CID,
    year: app.S.year,
    savedAt: app.S.savedAt || Date.now(),
    demo: app.S.demo || false,
    ...summarize(app.S)
  };
  if (app.S.changedAt) entry.changedAt = app.S.changedAt;
  if (idx < 0) app.CALS.push(entry);
  else app.CALS[idx] = entry;
}

let askedPersist = false;

// Ask the browser to keep this site's saved data, so a clean-up never removes her calendars.
// app.persisted ends up false only when the browser said no.
function askPersist() {
  if (askedPersist) return;
  askedPersist = true;
  try {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist()
        .then((ok) => ok || (navigator.storage.persisted ? navigator.storage.persisted() : ok))
        .then((ok) => { app.persisted = !!ok; })
        .catch(() => {});
    }
  } catch (e) {}
}

export async function saveNow() {
  clearTimeout(saveTimer);
  await app.hooks.quietCovers();
  if (!app.S || app.placeholder) return;
  askPersist();
  updIdx();
  const j = JSON.stringify(app.S);
  claim(idsIn(j));
  try {
    localStorage.setItem('calmaker-state', j);
    localStorage.setItem('calmaker-cur', app.CID);
  } catch (e) {}
  // Calendar, calendar index, active ID, and picture library are written in one atomic transaction.
  const ok = await idbPutMany({
    ['cal:' + app.CID]: j,
    cals: JSON.stringify(app.CALS),
    cur: app.CID,
    lib: JSON.stringify(app.LIB)
  });
  app.saveFail = !ok || app.storeErr;
  status();
}

// Opened inside an email or message app, in a private window, or with cookies blocked, the browser keeps nothing.
export async function checkCanSave() {
  if (await idbPutMany({ probe: Date.now() })) return true;
  app.hooks.openDlg(
    `<h3>This browser can't save your calendar</h3>` +
    `<p style="margin:0">Anything you make here will be lost when the page closes. This usually happens when the calendar was opened from inside an email or message, or in a private window. Open it in your regular browser instead (Safari on an iPad). If this keeps happening, ask Daniel.</p>` +
    `<button class="btn main wide" data-x="close">OK</button>`
  );
  $('#box').onclick = (e) => {
    if (e.target.closest('[data-x="close"]')) app.hooks.closeDlg();
  };
  return false;
}

export async function getCal(id) {
  const j = await idbGet('cal:' + id);
  return j ? JSON.parse(j) : null;
}

// The calendar she is leaving could not be kept: she decides before it leaves memory.
export function leaveUnsaved() {
  // A calendar download may have exhausted storage. Let the user reach the dialog.
  $('#busy')?.classList.remove('open');
  return new Promise((resolve) => {
    app.hooks.openDlg(
      `<h3>This calendar's latest changes are not kept</h3>` +
      `<p style="margin:0">This browser would not keep them. If you leave this calendar now, those changes will be lost. Save a backup copy first so nothing is lost.</p>` +
      `<button class="btn main wide" data-x="bk">Save a backup copy</button>` +
      `<button class="btn wide" data-x="stay">Stay on this calendar</button>` +
      `<button class="btn danger wide" data-x="go">Leave without saving</button>`,
      { onCancel: () => resolve(false) }
    );
    $('#box').onclick = (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      const x = b.dataset.x;
      if (x === 'bk') { resolve(false); return makeBackup(); }
      app.hooks.closeDlg();
      resolve(x === 'go');
    };
  });
}

// Returns false when she chose to stay on the calendar that is open.
// A one-time message from migrate(), shown after whatever toast the opening step shows.
export function showNotice() {
  const n = app.notice;
  if (!n) return;
  app.notice = null;
  setTimeout(() => app.hooks.toast(n), 6500);
}

export async function useCal(obj, id) {
  await app.hooks.quietCovers();
  if (app.S && !app.placeholder) {
    await saveNow();
    if (app.saveFail && !app.S.demo && !await leaveUnsaved()) return false;
  }
  app.placeholder = false;
  if (app.hooks.inOv()) app.hooks.closeOv();
  app.CID = id || ('c' + uid());
  app.S = obj;
  migrate(app.S);
  app.sel = null;
  app.hist = [];
  app.fut = [];
  app.cropMode = false;
  await loadImgs();
  updIdx();
  await saveNow();
  await scanOther();
  app.hooks.render();
  showNotice();
  const stage = $('#stage');
  if (stage) stage.scrollTop = 0;
  return true;
}

export async function ensureImg(id) {
  if (!id || src(id)) return;
  const d = await idbGet('img:' + id);
  if (d) app.imgs[id] = d;
}

export async function loadImgs() {
  const ids = new Set();
  const walk = (o) => {
    if (o && typeof o === 'object') {
      for (const v of Object.values(o)) walk(v);
    } else if (typeof o === 'string' && o.startsWith('img_')) {
      ids.add(o);
    }
  };
  walk(app.S);
  for (const id of ids) {
    if (app.imgs[id]) continue;
    const d = await idbGet('img:' + id);
    if (d) app.imgs[id] = d;
  }
  for (const x of (app.S.lib || [])) {
    if (!app.LIB.some((z) => z.id === x.id)) app.LIB.push({ ...x, cals: [app.CID] });
  }
  delete app.S.lib;
  app.exampleLib = [];
  for (const id of ids) {
    const example = EXAMPLES.find(ex => id.startsWith(ex.prefix));
    if (example) {
      if (example.id === app.S.demo || example.previous.includes(app.S.demo)) {
        app.exampleLib.push({ id, name: id.slice(example.prefix.length).replaceAll('-', ' '), example: true });
      }
      continue;
    }
    if (!app.LIB.some((x) => x.id === id)) app.LIB.push({ id, name: 'Picture', at: Date.now(), cals: [app.CID] });
  }
  claim(ids);
  for (const x of [...app.LIB, ...app.exampleLib]) {
    if (app.thumbs[x.id] || !String(x.id).startsWith('img_')) continue;
    let t = await idbGet('th:' + x.id);
    if (!t || (app.imgs[x.id]?.startsWith('data:image/png') && !t.startsWith('data:image/png'))) {
      const d = app.imgs[x.id] || await idbGet('img:' + x.id);
      if (d) {
        t = await thumbOf(d);
        if (t) await idbPut('th:' + x.id, t);
      }
    }
    if (t) app.thumbs[x.id] = t;
  }
}

const idsIn = (txt) => new Set([...txt.matchAll(/"(img_[A-Za-z0-9_\-]+)"/g)].map((m) => m[1]));

// A picture belongs to every calendar that uses it.
function claim(ids) {
  for (const x of app.LIB) {
    if (x.cals && ids.has(x.id) && !x.cals.includes(app.CID)) x.cals.push(app.CID);
  }
}

// Each calendar has its own My pictures: the ones added while it was open and the ones it uses.
export function myPictures() {
  const used = idsIn(JSON.stringify(app.S));
  return app.LIB.filter((x) => !x.cals || x.cals.includes(app.CID) || used.has(x.id));
}

// Takes a picture out of this calendar's My pictures. Other calendars keep theirs.
export function dropPicture(id) {
  const x = app.LIB.find((z) => z.id === id);
  if (!x) return;
  x.cals = (x.cals || app.CALS.map((c) => c.id)).filter((c) => c !== app.CID);
  if (!x.cals.length && !app.OTHER[id]) app.LIB = app.LIB.filter((z) => z !== x);
}

// Pictures from when every calendar shared one library go to the calendars that use them,
// or to all her calendars when none does. Waits until every calendar can be read.
export async function tagPictures() {
  const old = app.LIB.filter((x) => !x.cals);
  if (!old.length) return;
  const uses = [];
  for (const c of app.CALS) {
    const j = c.id === app.CID && !app.placeholder ? JSON.stringify(app.S) : await idbGet('cal:' + c.id);
    if (typeof j !== 'string') return;
    uses.push([c.id, idsIn(j)]);
  }
  const own = app.CALS.filter((c) => !c.demo).map((c) => c.id);
  for (const x of old) {
    const users = uses.filter(([, s]) => s.has(x.id)).map(([id]) => id);
    if (users.length || own.length) x.cals = users.length ? users : own;
  }
  save('lib');
}

export function usedOn(id, also) {
  const out = [];
  if (also && app.OTHER[id]) out.push(...app.OTHER[id]);
  PAGES().forEach((i) => {
    if (JSON.stringify(app.S.months[i]).includes('"' + id + '"')) {
      out.push(MN3(i));
    }
  });
  if (app.S.family.some((f) => f.img === id)) out.push('Birthdays');
  return out;
}

export async function scanOther() {
  app.OTHER = {};
  for (const c of app.CALS) {
    if (c.id === app.CID) continue;
    const j = await idbGet('cal:' + c.id);
    if (!j) continue;
    const nm = c.demo ? 'example' : String(c.year);
    for (const m of j.matchAll(/"(img_[A-Za-z0-9_\-]+)"/g)) {
      (app.OTHER[m[1]] = app.OTHER[m[1]] || new Set()).add(nm);
    }
  }
  for (const k in app.OTHER) {
    app.OTHER[k] = [...app.OTHER[k]].map((y) => 'the ' + y + ' calendar');
  }
}

// Safely remove orphaned picture blobs on startup. Aborts if any other calendar fails to read.
export async function cleanPictures() {
  const keys = await idbAllKeys();
  if (!keys) return;
  let cals = JSON.stringify(app.S);
  for (const c of app.CALS) {
    if (c.id === app.CID) continue;
    const j = await idbGet('cal:' + c.id);
    if (typeof j !== 'string') return; // Never delete images if another calendar could not be read
    cals += j;
  }
  // A picture whose calendars were all removed, and that nothing uses, leaves My pictures.
  const live = new Set([app.CID, ...app.CALS.map((c) => c.id)]);
  const keep = app.LIB.filter((x) => !x.cals || x.cals.some((c) => live.has(c)) || cals.includes('"' + x.id + '"'));
  if (keep.length < app.LIB.length) {
    app.LIB = keep;
    if (app.placeholder) await idbPutMany({ lib: JSON.stringify(app.LIB) });
    else save('lib');
  }
  const all = JSON.stringify(app.LIB) + cals;
  for (const k of keys) {
    const m = /^(img|th|orig):(img_.+)$/.exec(k);
    if (m && !all.includes('"' + m[2] + '"')) await idbDel(k);
  }
}

// JPEG turns transparent parts of illustrations black. Check the rendered pixels
// so ordinary photos, including opaque PNGs, still get the smaller JPEG encoding.
function pictureType(canvas, sourceType) {
  if (sourceType === 'image/jpeg') return 'image/jpeg';
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < height; y += 128) {
    const { data } = ctx.getImageData(0, y, width, Math.min(128, height - y));
    for (let a = 3; a < data.length; a += 4) {
      if (data[a] !== 255) return 'image/png';
    }
  }
  return 'image/jpeg';
}

function shrinkBitmap(f, max) {
  return new Promise((resolve) => {
    const u = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k);
      c.height = Math.round(im.height * k);
      if (!c.width || !c.height) { URL.revokeObjectURL(u); resolve(null); return; }
      c.getContext('2d', { willReadFrequently: f.type !== 'image/jpeg' }).drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      const type = pictureType(c, f.type);
      c.toBlob(b => {
        if (!b) return resolve(null);
        const reader = new FileReader();
        reader.onload = () => resolve({ b, d: reader.result });
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(b);
      }, type, .9);
    };
    im.onerror = () => { URL.revokeObjectURL(u); resolve(null); };
    im.src = u;
  });
}

export async function shrink(f, max) {
  if (/heic|heif/i.test(f.type) || /\.hei[cf]$/i.test(f.name || '')) {
    try {
      if (!window.heic2any) {
        await loadScript('lib/heic2any.min.js').catch(() => loadScript('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js'));
      }
      let b = await window.heic2any({ blob: f, toType: 'image/jpeg', quality: .92 });
      if (Array.isArray(b)) b = b[0];
      b.name = f.name;
      f = b;
    } catch (e) {
      return null;
    }
  }
  return shrinkBitmap(f, max);
}

export function thumbOf(d) {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 320 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k);
      c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      resolve(c.toDataURL(d.startsWith('data:image/png') ? 'image/png' : 'image/jpeg', .8));
    };
    im.onerror = () => resolve(null);
    im.src = d;
  });
}

async function storeBlob(d, th) {
  const id = 'img_' + uid();
  if (!await idbPutMany({ ['img:' + id]: d, ['th:' + id]: th || d })) {
    app.lastErr = idbWriteError() || 'blocked';
    return null;
  }
  app.imgs[id] = d;
  app.thumbs[id] = th || d;
  return id;
}

export async function addPicture(f, max = 3000) {
  app.lastErr = '';
  const meta = await readPhotoMeta(f);
  const r = await shrink(f, Math.max(max, 3000));
  if (!r) {
    app.lastErr = 'bad';
    return null;
  }
  const id = await storeBlob(r.d, await thumbOf(r.d));
  if (!id) return null;
  app.LIB.unshift({ id, name: (f.name || 'Picture').replace(/\.[a-z0-9]+$/i, ''), at: Date.now(), ...meta, cals: [app.CID] });
  return id;
}

// The first edit keeps the untouched picture under orig:, so Back to original always has it.
export async function editPicture(id, d, edit) {
  const cur = app.imgs[id] || await idbGet('img:' + id);
  const th = await thumbOf(d);
  const put = { ['img:' + id]: d, ['th:' + id]: th || d };
  if (cur && !await idbGet('orig:' + id)) put['orig:' + id] = cur;
  if (!await idbPutMany(put)) return false;
  app.imgs[id] = d;
  app.thumbs[id] = th || d;
  const it = app.LIB.find((z) => z.id === id);
  if (it) { it.edit = edit; it.editedAt = Date.now(); }
  save();
  return true;
}

export async function restoreOriginal(id) {
  const o = await idbGet('orig:' + id);
  if (!o) return false;
  const th = await thumbOf(o);
  if (!await idbPutMany({ ['img:' + id]: o, ['th:' + id]: th || o })) return false;
  await idbDel('orig:' + id);
  app.imgs[id] = o;
  app.thumbs[id] = th || o;
  const it = app.LIB.find((z) => z.id === id);
  if (it) { delete it.edit; it.editedAt = Date.now(); }
  save();
  return true;
}

export function badPics(n, after) {
  const box = $('#box');
  const done = () => { app.hooks.closeDlg(); if (after) after(); };
  if (app.lastErr === 'space' || app.lastErr === 'blocked') {
    const why = app.lastErr === 'space'
      ? `This computer's browser storage is full, so the picture was not added. Nothing else was lost. Please save a backup copy now, then ask Daniel for help making room.`
      : `This browser would not save it, so the picture was not added. Nothing on the screen was lost. Please save a backup copy now, then reload the page and try again. If it happens again, ask Daniel.`;
    app.hooks.openDlg(
      `<h3>${n === 1 ? 'That picture' : 'Some pictures'} could not be kept</h3>` +
      `<p style="margin:0">${why}</p>` +
      `<button class="btn main wide" data-x="bk">Save a backup copy</button><button class="btn wide" data-x="close">OK</button>`,
      { onCancel: after }
    );
    box.onclick = (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      if (b.dataset.x === 'bk') return makeBackup();
      done();
    };
    return;
  }
  app.hooks.openDlg(
    `<h3>${n === 1 ? 'That picture' : 'Some pictures'} couldn't be opened</h3>` +
    `<p style="margin:0">The file may not be a picture, or it may be damaged. Try opening it on your computer and saving it again as a JPG, then add it once more.</p>` +
    `<button class="btn main wide" data-x="close">OK</button>`,
    { onCancel: after }
  );
  if (after) box.onclick = (e) => { if (e.target.closest('[data-x="close"]')) done(); };
}

export function loadImg(f, cb, max = 3000) {
  addPicture(f, max).then((id) => {
    if (id) {
      save();
      cb(id);
      app.hooks.toast('Picture added');
    } else {
      badPics(1);
    }
  });
}

const fileStamp = (t) => {
  const d = new Date(t);
  const day = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const tm = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':', '.').replace(/\s/g, ' ');
  return `${day} at ${tm}`;
};
const madeNames = new Map();
const uniqueName = (base) => {
  const n = (madeNames.get(base) || 0) + 1;
  madeNames.set(base, n);
  return n > 1 ? `${base} (${n})` : base;
};

// Saving makes a file she keeps. Resolves true once she has kept a complete file.
export async function makeBackup(everything, { id } = {}) {
  if (app.S && !app.placeholder) await saveNow();
  const builtAt = Date.now();
  let miss = 0;
  const collectPics = async (txt) => {
    const out = {};
    const missing = new Set();
    for (const m of txt.matchAll(/"(img_[A-Za-z0-9_\-]+)"/g)) {
      const k = m[1];
      if (out[k] || missing.has(k)) continue;
      const v = app.imgs[k] || await idbGet('img:' + k);
      if (v) out[k] = v;
      else missing.add(k);
    }
    miss += missing.size;
    return out;
  };

  const unread = [];
  const cals = [];
  for (const cid of everything ? app.CALS.map((c) => c.id) : [id || app.CID]) {
    const c = app.CALS.find((z) => z.id === cid);
    let state = null;
    if (cid === app.CID && app.S && !app.placeholder) state = app.S;
    else {
      try { state = await getCal(cid); } catch (e) {}
    }
    if (state) cals.push({ id: cid, ...(c && c.name ? { name: c.name } : {}), state });
    else unread.push(c ? `The ${shelfName(c)}` : 'A calendar');
  }
  if (!cals.length) {
    app.hooks.toast('That calendar could not be read');
    return false;
  }
  const calTxt = JSON.stringify(cals);
  const lib = everything ? app.LIB : app.LIB.filter((x) => calTxt.includes('"' + x.id + '"') || (x.cals || []).some((c) => cals.some((z) => z.id === c)));
  const images = await collectPics(calTxt + JSON.stringify(lib));
  const complete = !miss && !unread.length;
  const data = new Blob(
    [JSON.stringify({ app: 'calendar-maker', v: 3, savedAt: builtAt, complete, calendars: cals, lib, images })],
    { type: 'application/json' }
  );
  const label = everything ? 'all your calendars' : shelfName(app.CALS.find((z) => z.id === cals[0].id) || { year: cals[0].state.year, demo: cals[0].state.demo });
  const name = uniqueName(everything ? `All my calendars saved ${fileStamp(builtAt)}` : `${label} saved ${fileStamp(builtAt)}`) + '.json';
  const where = coarse() ? 'Files' : 'Downloads';
  const warn = (unread.length
    ? `<p style="margin:0;color:#b00020"><b>${esc(unread.join(', '))} could not be read and ${unread.length > 1 ? 'are' : 'is'} not in this file.</b> Open ${unread.length > 1 ? 'each one' : 'it'} from My calendars and save it on its own, or ask Daniel for help.</p>`
    : '') + (miss
    ? `<p style="margin:0;color:#b00020"><b>${miss} picture${miss > 1 ? 's' : ''} could not be found and ${miss > 1 ? 'are' : 'is'} not in this file.</b> Those spots will be empty if you open this file on another computer. Add those pictures again, then save once more.</p>`
    : '');
  const url = URL.createObjectURL(data);
  const link = `<a class="btn main wide" data-x="dl" href="${url}" download="${esc(name)}" target="_blank" rel="noopener" style="text-decoration:none">Save the file</a>`;
  let file = null;
  let share = false;
  if (coarse() && navigator.share && navigator.canShare) {
    try {
      file = new File([data], name, { type: 'application/json' });
      share = navigator.canShare({ files: [file] });
    } catch (e) { share = false; }
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    const kept = async () => {
      if (complete) {
        const at = Date.now();
        for (const c of cals) {
          const e = app.CALS.find((z) => z.id === c.id);
          if (e) Object.assign(e, { fileSavedAt: at, fileAt: builtAt, fileName: name });
        }
        await idbPutMany({ cals: JSON.stringify(app.CALS) });
      }
      status();
      app.hooks.renderHome();
      app.hooks.openDlg(
        `<h3>${complete ? '✓ Backup copy saved' : 'Backup copy saved, but not complete'}</h3>` +
        `<p style="margin:0">Look in ${where} for <b>${esc(name)}</b>.</p>` +
        (complete
          ? `<p style="margin:0">You can delete older backup copies of ${everything ? 'your calendars' : 'this calendar'} now.</p>`
          : `<p style="margin:0">Something is missing from it, so ${everything ? 'your calendars still show' : 'this calendar still shows'} that a backup copy is needed.</p>`) +
        `<button class="btn main wide" data-x="close">Done</button>`,
        { onCancel: () => finish(complete) }
      );
      $('#box').onclick = (e) => {
        if (!e.target.closest('[data-x=close]')) return;
        app.hooks.closeDlg();
        finish(complete);
      };
    };
    app.hooks.openDlg(
      `<h3>Save a backup copy of ${esc(label)}${complete ? '' : ' (not complete)'}</h3>${warn}` +
      `<p style="margin:0">${share ? 'Tap below, then choose <b>Save to Files</b>.' : tapWords('Click below. The file goes in your Downloads folder.')}</p>` +
      (share ? `<button class="btn main wide" data-x="share">Save the file</button>` : link) +
      `<button class="btn wide" data-x="close">Cancel</button>`,
      { onCancel: () => finish(false) }
    );
    $('#box').onclick = async (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      if (b.dataset.x === 'close') { app.hooks.closeDlg(); return finish(false); }
      if (b.dataset.x === 'dl') { setTimeout(kept, 400); return; }
      if (b.dataset.x === 'share') {
        try {
          await navigator.share({ files: [file] });
          kept();
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          b.outerHTML = link;
        }
      }
    };
  });
}

const fp = (d) => {
  if (!d) return '';
  let h = 0;
  const step = Math.max(1, Math.floor(d.length / 4096));
  for (let i = 0; i < d.length; i += step) h = (h * 31 + d.charCodeAt(i)) | 0;
  return d.length + ':' + h;
};
const VOLATILE = new Set(['savedAt', 'changedAt', 'cur']);
const picRefs = (state) => [...new Set([...JSON.stringify(state).matchAll(/"(img_[A-Za-z0-9_\-]+)"/g)].map((m) => m[1]))];

// Two copies match only when the calendar and every picture it uses are the same.
async function contentStamp(state, images) {
  const pics = [];
  for (const id of picRefs(state).sort()) {
    pics.push(id + '=' + fp(images ? images[id] : (app.imgs[id] || await idbGet('img:' + id))));
  }
  return JSON.stringify(state, (k, v) => (VOLATILE.has(k) ? undefined : v)) + '|' + pics.join(',');
}

const fileDay = (t) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

// Reads a saved file and works out, for each calendar in it, whether it is new here, already here, or different.
export async function readBackupFile(file) {
  let o;
  try {
    o = JSON.parse(await file.text());
    if (o.app !== 'calendar-maker' || !(o.state && o.state.months || Array.isArray(o.calendars))) throw new Error('Invalid backup');
  } catch (err) {
    app.hooks.openDlg(
      `<h3>That file didn’t work</h3>` +
      `<p style="margin:0">Please choose a backup copy that Calendar Maker saved. It ends in .json.</p>` +
      `<button class="btn main wide" data-x="close">OK</button>`
    );
    return null;
  }
  const busy = $('#busy');
  $('#busyt').textContent = 'Reading the file…';
  $('#busyb').style.width = '0';
  busy.classList.add('open');
  try {
    const list = o.calendars
      ? o.calendars.filter((c) => c && c.state && c.state.months).map((c) => ({ id: c.id || null, name: c.name, state: c.state }))
      : [{ id: null, state: o.state }];
    const images = o.images || {};
    const local = new Map();
    const localStamp = async (e) => {
      if (!local.has(e.id)) {
        const st = e.id === app.CID && app.S && !app.placeholder ? app.S : await getCal(e.id).catch(() => null);
        local.set(e.id, st ? await contentStamp(st) : null);
      }
      return local.get(e.id);
    };
    const rows = [];
    for (const c of list) {
      migrate(c.state);
      const stamp = await contentStamp(c.state, images);
      const demo = c.state.demo || false;
      const mine = c.id ? app.CALS.find((z) => z.id === c.id) : null;
      let same = null;
      for (const e of mine ? [mine] : app.CALS.filter((z) => (z.demo || false) === demo && z.year === c.state.year)) {
        if (await localStamp(e) === stamp) { same = e; break; }
      }
      const fileAt = c.state.changedAt || c.state.savedAt || o.savedAt || 0;
      const other = mine || (!c.id ? app.CALS.filter((z) => (z.demo || false) === demo && z.year === c.state.year && (!demo || z.demo === demo))[0] : null);
      if (same) rows.push({ c, k: 'same', e: same });
      else if (other) {
        const hereAt = other.changedAt || other.savedAt || 0;
        rows.push({ c, k: 'diff', e: other, fileAt, hereAt, tick: fileAt > hereAt });
      } else rows.push({ c, k: 'new', tick: true });
    }
    return { o, rows, fileName: file.name, fileDay: fileDay(o.savedAt || Date.now()) };
  } finally {
    busy.classList.remove('open');
  }
}

// Adds the calendars she ticked. Nothing already here is changed or replaced.
export async function bringBack(read, rows) {
  const { o, fileName } = read;
  const images = o.images || {};
  const busy = $('#busy');
  $('#busyt').textContent = 'Bringing back your calendars…';
  $('#busyb').style.width = '0';
  busy.classList.add('open');
  try {
    const need = new Set();
    for (const r of rows) for (const k of picRefs(r.c.state)) need.add(k);
    for (const x of o.lib || []) need.add(x.id);
    const remap = {};
    const put = {};
    let lost = 0;
    let i = 0;
    for (const k of need) {
      const v = images[k];
      const have = app.imgs[k] || await idbGet('img:' + k);
      if (!v) { if (!have) lost++; continue; }
      let key = k;
      if (have) {
        if (fp(have) === fp(v)) continue;
        key = 'img_' + uid();
        remap[k] = key;
      }
      const t = await thumbOf(v);
      put['img:' + key] = v;
      put['th:' + key] = t || v;
      $('#busyb').style.width = (++i / need.size * 100) + '%';
    }
    const swap = (j) => {
      for (const [a, b] of Object.entries(remap)) j = j.split('"' + a + '"').join('"' + b + '"');
      return j;
    };
    const nc = [];
    const calMap = {};
    for (const r of rows) {
      const state = JSON.parse(swap(JSON.stringify(r.c.state)));
      const id = r.k === 'new' && r.c.id && !app.CALS.some((z) => z.id === r.c.id) && !nc.some((z) => z.id === r.c.id) ? r.c.id : 'c' + uid();
      put['cal:' + id] = JSON.stringify(state);
      if (r.c.id) calMap[r.c.id] = id;
      const entry = { id, year: state.year, savedAt: state.savedAt || Date.now(), demo: state.demo || false, ...summarize(state) };
      if (state.changedAt) entry.changedAt = state.changedAt;
      if (r.c.name) entry.name = r.c.name;
      if (r.k === 'diff') entry.origin = `brought back from the file of ${read.fileDay}`;
      if (o.complete === true && o.savedAt) Object.assign(entry, { fileSavedAt: o.savedAt, fileAt: o.savedAt, fileName });
      nc.push(entry);
    }
    const lib = [...app.LIB];
    for (const x of o.lib || []) {
      const id = remap[x.id] || x.id;
      const xc = x.cals && x.cals.map((c) => calMap[c]).filter(Boolean);
      if (xc && !xc.length) continue;
      const at = lib.findIndex((z) => z.id === id);
      if (at < 0) lib.push({ ...x, id, ...(xc ? { cals: xc } : {}) });
      else if (xc && lib[at].cals) lib[at] = { ...lib[at], cals: [...new Set([...lib[at].cals, ...xc])] };
    }
    if (!await idbPutMany({ ...put, cals: JSON.stringify([...app.CALS, ...nc]), lib: JSON.stringify(lib) })) {
      app.hooks.openDlg(
        `<h3>The file could not be opened</h3>` +
        `<p style="margin:0">This browser would not store it, so nothing was added. Your calendars are unchanged. Please ask Daniel for help.</p>` +
        `<button class="btn main wide" data-x="close">OK</button>`
      );
      return [];
    }
    app.CALS.push(...nc);
    app.LIB = lib;
    if (lost) app.hooks.toast(lost + (lost === 1 ? ' picture was' : ' pictures were') + ' not in the file');
    return nc;
  } finally {
    busy.classList.remove('open');
  }
}
