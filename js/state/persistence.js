import { $, MN3, esc, hm, loadScript, uid } from '../core/util.js';
import { app, calName, PAGES, pageState, src } from './store.js';
import { migrate } from './model.js';
import { EXAMPLES } from './example.js';
import { idbAllKeys, idbDel, idbGet, idbPut, idbPutMany, idbWriteError } from './idb.js';
import { readPhotoMeta } from '../core/photo-meta.js';

let saveTimer = null;

export function status() {
  const el = $('#saved');
  if (!el) return;
  el.classList.remove('saving');
  el.classList.toggle('fail', app.saveFail);
  if (app.saveFail) {
    el.innerHTML = 'Not saved! <u>Back up this calendar</u>';
    el.title = 'This browser would not keep your latest changes. Back up this calendar now so nothing is lost.';
    return;
  }
  el.innerHTML = 'Saved<span class="lng"> on this computer</span> ' + hm();
  el.title = 'Your calendar is kept in this web browser on this computer. It stays when you close or refresh the page.';
}

export function save() {
  const el = $('#saved');
  if (el) {
    el.classList.remove('fail');
    el.classList.add('saving');
    el.textContent = 'Saving your changes…';
  }
  app.S.savedAt = Date.now();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}

export function updIdx() {
  if (!app.CID) app.CID = 'c' + uid();
  const entry = {
    id: app.CID,
    year: app.S.year,
    savedAt: app.S.savedAt || Date.now(),
    demo: app.S.demo || false,
    done: PAGES().filter((i) => pageState(i) === 'done').length,
    total: PAGES().length
  };
  const idx = app.CALS.findIndex((c) => c.id === app.CID);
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
  askPersist();
  updIdx();
  const j = JSON.stringify(app.S);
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

// The calendar she is leaving could not be saved: she decides before it leaves memory.
function leaveUnsaved() {
  // A calendar download may have exhausted storage. Let the user reach the dialog.
  $('#busy')?.classList.remove('open');
  return new Promise((resolve) => {
    app.hooks.openDlg(
      `<h3>This calendar's latest changes are not saved</h3>` +
      `<p style="margin:0">This browser would not keep them. If you open another calendar now, those changes will be lost. Make a backup copy first so nothing is lost.</p>` +
      `<button class="btn main wide" data-x="bk">Back up this calendar</button>` +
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
export async function useCal(obj, id) {
  if (app.S) {
    await saveNow();
    if (app.saveFail && !app.S.demo && !await leaveUnsaved()) return false;
  }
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
    if (!app.LIB.some((z) => z.id === x.id)) app.LIB.push(x);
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
    if (!app.LIB.some((x) => x.id === id)) app.LIB.push({ id, name: 'Picture', at: Date.now() });
  }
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
  let all = JSON.stringify(app.LIB) + JSON.stringify(app.S);
  for (const c of app.CALS) {
    if (c.id === app.CID) continue;
    const j = await idbGet('cal:' + c.id);
    if (typeof j !== 'string') return; // Never delete images if another calendar could not be read
    all += j;
  }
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
  app.LIB.unshift({ id, name: (f.name || 'Picture').replace(/\.[a-z0-9]+$/i, ''), at: Date.now(), ...meta });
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
  if (it) it.edit = edit;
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
  if (it) delete it.edit;
  save();
  return true;
}

export function badPics(n) {
  const box = $('#box');
  if (app.lastErr === 'space' || app.lastErr === 'blocked') {
    const why = app.lastErr === 'space'
      ? `This computer's browser storage is full, so the picture was not added. Nothing else was lost. Please save a backup copy now, then ask Daniel for help making room.`
      : `This browser would not save it, so the picture was not added. Nothing on the screen was lost. Please save a backup copy now, then reload the page and try again. If it happens again, ask Daniel.`;
    app.hooks.openDlg(
      `<h3>${n === 1 ? 'That picture' : 'Some pictures'} could not be kept</h3>` +
      `<p style="margin:0">${why}</p>` +
      `<button class="btn main wide" data-x="bk">Back up this calendar</button><button class="btn wide" data-x="close">OK</button>`
    );
    box.onclick = (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      if (b.dataset.x === 'bk') return makeBackup();
      app.hooks.closeDlg();
    };
    return;
  }
  app.hooks.openDlg(
    `<h3>${n === 1 ? 'That picture' : 'Some pictures'} couldn't be opened</h3>` +
    `<p style="margin:0">The file may not be a picture, or it may be damaged. Try opening it on your computer and saving it again as a JPG, then add it once more.</p>` +
    `<button class="btn main wide" data-x="close">OK</button>`
  );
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

export async function makeBackup(everything) {
  await saveNow();
  const day = new Date().toLocaleDateString('en-US').replace(/\//g, '-');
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

  let data, name;
  const unread = [];
  if (everything) {
    const cals = [];
    for (const c of app.CALS) {
      const j = c.id === app.CID ? JSON.stringify(app.S) : await idbGet('cal:' + c.id);
      let state = null;
      try { state = j && JSON.parse(j); } catch (e) {}
      if (state) cals.push({ id: c.id, state });
      else unread.push(c.demo ? 'The example calendar' : `The ${c.year} calendar`);
    }
    const txt = JSON.stringify(cals) + JSON.stringify(app.LIB);
    data = new Blob(
      [JSON.stringify({ app: 'calendar-maker', v: 2, savedAt: Date.now(), calendars: cals, lib: app.LIB, images: await collectPics(txt) })],
      { type: 'application/json' }
    );
    name = `All my calendars backup ${day}.json`;
  } else {
    const txt = JSON.stringify(app.S);
    data = new Blob(
      [JSON.stringify({ app: 'calendar-maker', v: 2, savedAt: Date.now(), state: app.S, lib: app.LIB.filter((x) => txt.includes('"' + x.id + '"')), images: await collectPics(txt) })],
      { type: 'application/json' }
    );
    name = `Calendar ${app.S.year} backup ${day}.json`;
  }

  const warn = (unread.length
    ? `<p style="margin:0;color:#b00020"><b>${esc(unread.join(', '))} could not be read and ${unread.length > 1 ? 'are' : 'is'} not in this backup.</b> Click ${esc(calName())} at the top to open ${unread.length > 1 ? 'each one' : 'it'}, then use Back up this calendar, or ask Daniel for help.</p>`
    : '') + (miss
    ? `<p style="margin:0;color:#b00020"><b>${miss} picture${miss > 1 ? 's' : ''} could not be found and ${miss > 1 ? 'are' : 'is'} not in this backup.</b> Those spots will be empty if you open this backup on another computer. Add those pictures again, then make a new backup.</p>`
    : '');
  const url = URL.createObjectURL(data);
  app.hooks.openDlg(
    `<h3>Your backup copy${miss || unread.length ? ' (not complete)' : ''}</h3>${warn}` +
    `<p style="margin:0">Click below to keep the file on your computer.</p>` +
    `<a class="btn main wide" href="${url}" download="${esc(name)}" target="_blank" rel="noopener" style="text-decoration:none">Save backup file</a>` +
    `<button class="btn wide" data-x="close">Close</button>`
  );
}

export async function restoreBackupFile(file) {
  const busy = $('#busy');
  try {
    const o = JSON.parse(await file.text());
    if (o.app !== 'calendar-maker' || !(o.state && o.state.months || Array.isArray(o.calendars))) throw new Error('Invalid backup');

    $('#busyt').textContent = 'Opening the backup…';
    $('#busyb').style.width = '0';
    busy.classList.add('open');

    const states = o.calendars ? o.calendars.map((c) => c.state) : [o.state];
    const need = new Set();
    for (const st of states) {
      for (const m of JSON.stringify(st).matchAll(/"(img_[A-Za-z0-9_\-]+)"/g)) need.add(m[1]);
    }
    const lost = [...need].filter((k) => !(o.images || {})[k] && !app.imgs[k]);

    let fail = false;
    const addedKeys = [];
    const stagedImgs = {};
    const stagedThumbs = {};
    try {
      const entries = Object.entries(o.images || {});
      let i = 0;
      for (const [k, v] of entries) {
        const existed = !!app.imgs[k] || !!(await idbGet('img:' + k));
        const t = v.startsWith('data:image/png') ? await thumbOf(v) : app.thumbs[k] || await thumbOf(v);
        if (!await idbPutMany({ ['img:' + k]: v, ['th:' + k]: t || v })) {
          fail = true;
          break;
        }
        if (!existed) addedKeys.push(k);
        stagedImgs[k] = v;
        if (t) stagedThumbs[k] = t;
        $('#busyb').style.width = (++i / entries.length * 100) + '%';
      }
    } finally {
      busy.classList.remove('open');
    }

    if (fail) {
      // Roll back newly written images so partial restores don't consume browser quota.
      for (const k of addedKeys) {
        await idbDel('img:' + k);
        await idbDel('th:' + k);
      }
      return app.hooks.openDlg(
        `<h3>The backup could not be opened completely</h3>` +
        `<p style="margin:0">This browser ran out of room while storing the pictures, so nothing was added. Your calendars are unchanged. Please ask Daniel for help.</p>` +
        `<button class="btn main wide" data-x="close">OK</button>`
      );
    }

    Object.assign(app.imgs, stagedImgs);
    Object.assign(app.thumbs, stagedThumbs);
    for (const x of (o.lib || [])) {
      if (!app.LIB.some((z) => z.id === x.id)) app.LIB.push(x);
    }
    if (lost.length) {
      app.hooks.toast(lost.length + (lost.length === 1 ? ' picture was' : ' pictures were') + ' not in the backup file');
    }

    if (o.calendars) {
      let first = null;
      let n = 0;
      const add = {};
      const nc = [];
      for (const c of o.calendars) {
        const mine = app.CALS.find((z) => z.id === c.id);
        if (mine && (mine.savedAt || 0) >= (c.state.savedAt || 0)) continue;
        const id = mine ? ('c' + uid()) : c.id;
        add['cal:' + id] = JSON.stringify(c.state);
        nc.push({ id, year: c.state.year, savedAt: c.state.savedAt || Date.now(), demo: c.state.demo || false, done: 0 });
        n++;
        first = first || [c.state, id];
      }
      if (n && !await idbPutMany({ ...add, cals: JSON.stringify([...app.CALS, ...nc]), lib: JSON.stringify(app.LIB) })) {
        return app.hooks.openDlg(
          `<h3>The backup could not be opened</h3>` +
          `<p style="margin:0">This browser would not store the calendars, so nothing was added. Your calendars are unchanged.</p>` +
          `<button class="btn main wide" data-x="close">OK</button>`
        );
      }
      app.CALS.push(...nc);
      if (first) await useCal(first[0], first[1]);
      else await saveNow();
      app.hooks.openCals();
      return app.hooks.toast(n ? n + (n === 1 ? ' calendar' : ' calendars') + ' added from the backup' : 'Everything in that backup is already here');
    }

    if (await useCal(o.state)) app.hooks.toast(`Backup opened. To see your other calendars, click ${calName()} at the top.`);
  } catch (err) {
    app.hooks.openDlg(
      `<h3>That file didn’t work</h3>` +
      `<p style="margin:0">Please choose a backup file that Calendar Maker saved. It ends in .json.</p>` +
      `<button class="btn main wide" data-x="close">OK</button>`
    );
  }
}
