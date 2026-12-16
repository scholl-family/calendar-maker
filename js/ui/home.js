import { $, CALENDAR_YEARS, MN, defaultYear, esc, loadScript, uid, when } from '../core/util.js';
import { ui } from '../core/icons.js';
import { LESSONS, LESSON_ROOT, lessonFile, watched } from '../core/lessons.js';
import { app, fileState, shelfName, summarize } from '../state/store.js';
import { applyYear, cloneForNextYear, migrate, newCalendar } from '../state/model.js';
import { idbDel, idbGet, idbPut, idbPutMany } from '../state/idb.js';
import { EXAMPLES, earlierExampleFor, exampleFor, examplePicture } from '../state/example.js';
import { bringBack, cleanPictures, getCal, here, leaveUnsaved, makeBackup, readBackupFile, saveNow, status, useCal } from '../state/persistence.js';
import { warm } from '../render/compose.js';
import { setPV, fit } from './panels.js';
import { closeDlg, openNewEmpty, showExample, yearPicker } from './dialogs.js';
import { openLesson } from './help.js';

const H = { pick: null, mode: null, from: null, undo: null, restore: null, year: null };
const covers = new Map();
let coverJob = null;
let coverStop = false;

// Drawing a cover borrows app.S; anything that reads or swaps the open calendar waits for it to finish.
export async function quietCovers() {
  if (!coverJob) return;
  coverStop = true;
  await coverJob;
  coverStop = false;
}

export const atHome = () => document.body.classList.contains('homeview');
const own = () => app.CALS.filter((c) => !c.demo).sort((a, b) => b.year - a.year || (b.savedAt || 0) - (a.savedAt || 0));
const newest = () => own()[0];
const lessonsOn = () => { try { return localStorage.getItem('calmaker-lessons') !== 'off'; } catch (e) { return true; } };
const tuckSeen = () => { try { return localStorage.getItem('calmaker-tuck') === 'seen'; } catch (e) { return false; } };
const setLS = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
const nextYear = () => defaultYear(newest() ? newest().year + 1 : undefined);
const dayOf = (t) => new Date(t).toLocaleDateString([], { month: 'long', day: 'numeric' });

function defaultPick() {
  const list = own();
  if (!list.length) return 'new';
  return list.slice().sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0) || (b.savedAt || 0) - (a.savedAt || 0))[0].id;
}

function statusLine(e) {
  const f = fileState(e);
  if (f.k === 'saved') return `<span class="sv y">✓ Saved ${when(f.at)}</span>`;
  if (f.k === 'none') return `<span class="sv g">No saved file recorded on this ${here()} yet</span>`;
  const d = new Date(f.at).toDateString() === new Date().toDateString() ? 'today' : dayOf(f.at);
  return `<span class="sv n"><i></i>Changed ${d}, not saved yet</span>`;
}

const twins = (e) => !e.demo && !e.name && own().some((z) => z !== e && !z.name && z.year === e.year);
const twinSame = (e) => twins(e) && own().some((z) => z !== e && !z.name && z.year === e.year && (z.title || '') === (e.title || ''));
function cardName(e) {
  let n = esc(shelfName(e));
  if (twins(e) && e.title && !twinSame(e)) n += ` <small>${esc(e.title)}</small>`;
  return n;
}

function coverHTML(e, ex) {
  const c = covers.get(e && e.id);
  if (c) return `<img src="${c.d}" alt="">`;
  if (ex) return `<img src="${examplePicture(ex)}" alt="">`;
  return `<span class="plain" style="--fr:${e.color || '#17514d'}"><b>${e.year}</b></span>`;
}

function ownCard(e) {
  const on = H.pick === e.id;
  const total = e.total || 14;
  const done = e.done || 0;
  const pct = Math.round(done / total * 100);
  return `<div class="ccard${on ? ' sel' : ''}" data-card="${e.id}">` +
    `<button class="hpick" data-pick="${e.id}" aria-pressed="${on}">` +
    `<span class="ccov">${coverHTML(e)}</span>` +
    `<b>${cardName(e)}</b>` +
    (e.origin && twinSame(e) ? `<span class="cm">${esc(e.origin)}</span>` : '') +
    (done === total ? `<span class="cm ok">✓ All ${total} pages finished</span>` : `<span class="cm">${done} of ${total} pages finished</span>`) +
    `<i class="pbar"><i style="width:${pct}%"></i></i>${statusLine(e)}</button>` +
    `<button class="btn copen" data-open="${e.id}" aria-label="Open ${esc(shelfName(e))}">Open</button></div>`;
}

function exampleCards() {
  const cards = EXAMPLES.map((ex) => {
    const e = app.CALS.find((c) => c.demo === ex.id);
    const key = 'ex:' + ex.id;
    const on = H.pick === key;
    return `<div class="ccard${on ? ' sel' : ''}" data-card="${key}"><button class="hpick" data-pick="${key}" aria-pressed="${on}">` +
      `<span class="ccov">${coverHTML(e, ex)}</span><span class="tag">Example</span><b>${esc(ex.title)}</b><span class="cm">${esc(ex.about)}</span></button>` +
      `<button class="btn copen" data-open="${key}" aria-label="Open ${esc(ex.title)}">Open</button></div>`;
  });
  for (const e of app.CALS.filter((c) => c.demo && earlierExampleFor(c.demo))) {
    const on = H.pick === e.id;
    cards.push(`<div class="ccard${on ? ' sel' : ''}" data-card="${e.id}"><button class="hpick" data-pick="${e.id}" aria-pressed="${on}">` +
      `<span class="ccov">${coverHTML(e)}</span><span class="tag">Example</span><b>${esc(shelfName(e))}</b><span class="cm">An earlier edition with your changes</span></button>` +
      `<button class="btn copen" data-open="${e.id}" aria-label="Open ${esc(shelfName(e))}">Open</button></div>`);
  }
  return cards.join('');
}

function lessonBand() {
  const ready = LESSONS.map((l, i) => ({ ...l, n: i + 1 })).filter((l) => l.ready);
  const soon = LESSONS.length - ready.length;
  const seen = watched();
  const next = ready.find((l) => !seen.has(l.id));
  const first = !own().length;
  if (!lessonsOn()) {
    return tuckSeen() ? '' : `<div class="ltuck"><span>Video lessons are tucked away. Turn on <b>Show lessons</b> at the top to bring them back.</span><button data-h="tuck">Got it</button></div>`;
  }
  return `<section class="lband" aria-label="Video lessons"><img class="lb-who" src="${new URL('june-and-ben.jpg', LESSON_ROOT).href}" alt="">` +
    `<div class="lb-intro"><h3>Video lessons</h3><p>Sit down at the kitchen table with June and Ben. Each lesson takes about four minutes.</p>` +
    `<span class="lb-more">${ready.length} ready now${soon ? `, ${soon} more on the way` : ''}</span><button class="lb-hide" data-h="hide">Hide lessons</button></div>` +
    `<div class="lb-tiles">${ready.map((l) => {
      const key = 'l:' + l.id;
      return `<div class="ltile${H.pick === key ? ' sel' : ''}"><span class="lt-img"><img src="${lessonFile(l.id, 'poster.jpg')}" alt="">` +
        `<button class="pl" data-play="${l.id}" aria-label="Play lesson ${l.n}, ${esc(l.title)}">▶</button></span>` +
        `<button class="lt-pick" data-pick="${key}" aria-pressed="${H.pick === key}"><span class="lt-txt"><small>${esc(l.where)}</small><b>${esc(l.title)}</b>` +
        (seen.has(l.id) ? '<span class="done">✓ Watched</span>' : `<span class="lt-m">${next && next.id === l.id ? `<span class="up">${first ? 'Start here' : 'Up next'}</span>` : ''}${l.len}</span>`) +
        `</span></button></div>`;
    }).join('')}</div></section>`;
}

function unsavedCount() {
  return own().filter((e) => fileState(e).k === 'changed').length;
}

function shelf() {
  const first = !own().length;
  const n = unsavedCount();
  const newCard = `<button class="ccard new${H.pick === 'new' ? ' sel' : ''}" data-pick="new" aria-pressed="${H.pick === 'new'}"><span class="plus">${ui('plus', 40)}</span>` +
    `<b>${first ? 'Start my first calendar' : 'Start a new calendar'}</b><span class="cm">${first ? 'Pick its year on the right' : 'Copy one of yours, or start fresh'}</span></button>`;
  return `<div class="hrow"><div class="ht"><h2>My calendars</h2>${n ? `<span class="sv n"><i></i>${n} not saved yet</span>` : ''}</div>` +
    (first ? '' : `<button class="btn" data-h="saveall">${ui('save', 22)}Save all my calendars</button><button class="btn" data-h="restore">${ui('open', 22)}Open a saved calendar</button>`) + `</div>` +
    (app.persisted === false ? `<p class="lowroom">This browser may clear the calendars it keeps when the ${here()} runs low on space. Save all your calendars to a file now and then.</p>` : '') +
    `<div class="cards">${own().map(ownCard).join('')}${newCard}${first ? '<div class="spot">Your calendars will sit here,<br>each with its cover.</div>' : ''}</div>` +
    lessonBand() +
    `<h3>Examples to look at</h3><p class="sub">Finished calendars to look through and practice on. Nothing you change in one touches yours.</p>` +
    `<div class="cards">${exampleCards()}</div>`;
}

const yearSelect = (id, v) => yearPicker(id, 'Year', v).replace('class="cp"', 'class="yr"');

function facts(e) {
  const total = e.total || 14;
  const f = fileState(e);
  return `<div class="facts">` +
    (e.done === total ? `<span class="okline"><b>✓ All ${total} pages finished</b></span>` : `<span><b>${e.done || 0} of ${total}</b> pages finished</span>`) +
    (e.cur != null && e.done !== total ? `<span class="m">You stopped on ${MN(e.cur)}</span>` : '') +
    statusLine(e) +
    (f.k === 'changed' ? `<span class="m">Kept on this ${here()}, not in a file yet</span>` : '') +
    (e.origin ? `<span class="m">${esc(e.origin)}</span>` : '') +
    `</div>`;
}

function ownPanel(e) {
  if (H.mode === 'remove') return removePanel(e);
  if (H.mode === 'rename') return renamePanel(e);
  const total = e.total || 14;
  const all = e.done === total;
  const ny = nextYear();
  const name = esc(shelfName(e));
  return `<h2>${name}</h2>${facts(e)}` +
    (H.undo && H.undo.id === e.id ? `<p class="undone">${esc(H.undo.msg)} <button class="lk" data-h="undo">Undo</button></p>` : '') +
    (all
      ? `<button class="btn main big wide" data-h="print">${ui('print', 22)}Print</button><button class="btn wide" data-h="open">Open my ${name}</button>`
      : `<button class="btn main big wide" data-h="open">Open my ${name}</button>` +
        (e.next != null && e.next !== e.cur ? `<button class="btn wide" data-h="goon">Go on with ${MN(e.next)} ${ui('right', 20)}</button>` : '')) +
    `<hr>` +
    `<button class="btn tool" data-h="save">${ui('save', 20)}Save this calendar</button>` +
    (all ? '' : `<button class="btn tool" data-h="print">${ui('print', 20)}Print</button>`) +
    `<button class="btn tool" data-h="startfrom">${ui('copy', 20)}Start ${ny} from this one</button>` +
    (twinSame(e) ? `<button class="btn tool" data-h="rename">Give it a name</button>` : '') +
    `<div class="links"><button class="lk" data-h="rename">Change its name or year</button><button class="rmlink" data-h="remove">Remove it</button></div>`;
}

function removePanel(e) {
  const f = fileState(e);
  const name = esc(shelfName(e));
  let note;
  if (e.fileName) {
    note = `It goes from this ${here()}. If you still have the file you saved on ${dayOf(e.fileSavedAt || e.fileAt)}, it can bring it back. Look in ${here() === 'iPad' ? 'Files' : 'Downloads'} for <b>${esc(e.fileName.replace(/\.json$/, ''))}</b>.` +
      (f.k === 'changed' ? ` Changes since ${dayOf(e.fileSavedAt || e.fileAt)} are not in that file.` : '');
  } else {
    note = `It goes from this ${here()}. It has never been saved to a file, so it can't be brought back.`;
  }
  return `<h2>${name}</h2>${facts(e)}` +
    `<div class="warn"><b>Remove the ${name}?</b><br>${note}</div>` +
    `<button class="btn wide" data-h="savefirst">${ui('save', 20)}Save it first</button>` +
    `<button class="btn danger wide" data-h="rmyes">Yes, remove it</button>` +
    `<button class="btn wide" data-h="cancel">Keep it</button>`;
}

function renamePanel(e) {
  return `<h2>${esc(shelfName(e))}</h2>` +
    `<label class="fld" for="hname">Its name</label><input id="hname" class="txt" maxlength="40" value="${esc(e.name || '')}" placeholder="${esc(e.demo ? shelfName({ ...e, name: '' }) : e.year + ' calendar')}">` +
    (e.demo ? '' : yearSelect('hyear', e.year)) +
    `<p>The name shows here, in the button at the top and in the file's name. It never changes what prints on the cover.</p>` +
    `<button class="btn main wide" data-h="renameok">Save the change</button><button class="btn wide" data-h="cancel">Cancel</button>`;
}

function examplePanel(ex) {
  const e = app.CALS.find((c) => c.demo === ex.id);
  if (H.mode === 'reset' && e) {
    return `<span class="tag">Example</span><h2>${esc(ex.title)}</h2>` +
      `<div class="warn"><b>Put ${esc(ex.title)} back the way it came?</b><br>Your practice changes in it are cleared. Your own calendars are not touched.</div>` +
      `<button class="btn wide" data-h="savefirst">${ui('save', 20)}Save my practice copy first</button>` +
      `<button class="btn danger wide" data-h="resetyes">Yes, put it back</button><button class="btn wide" data-h="cancel">Keep my changes</button>`;
  }
  return `<span class="tag">Example</span><h2>${esc(ex.title)}</h2>` +
    `<p class="ink">A finished calendar to look through and practice on. Nothing you change here touches your calendars.</p>` +
    (e && e.changedAt ? `<div class="facts"><span class="m">You tried a few changes in it</span></div>` : '') +
    `<button class="btn main big wide" data-h="open">Open ${esc(ex.title)}</button>` +
    (e ? `<button class="btn wide" data-h="save">${ui('save', 20)}Save my practice copy</button><div class="links"><button class="rmlink" data-h="reset">Put it back the way it came</button></div>` : '') +
    (ex === EXAMPLES[0] ? `<p>Lesson 1 uses this example, so you can follow along.</p>` : '');
}

function earlierPanel(e) {
  if (H.mode === 'remove') return removePanel(e);
  return `<span class="tag">Example</span><h2>${esc(shelfName(e))}</h2>` +
    `<p class="ink">An earlier edition of an example, with the changes you made in it.</p>` +
    `<button class="btn main big wide" data-h="open">Open it</button>` +
    `<button class="btn wide" data-h="save">${ui('save', 20)}Save my practice copy</button>` +
    `<div class="links"><button class="rmlink" data-h="remove">Remove it</button></div>`;
}

const KEEPS = (y, n) =>
  `<p class="kc"><b>Keeps</b> the cover, back cover, dedication and photo page with their photos and words, birthdays and dates that come every year, colors, words and verses, collage arrangements, and every picture in My pictures. A year standing on its own, like ${y} on the cover, becomes ${n}.</p>` +
  `<p class="kc"><b>Clears</b> on each month: every photo and caption, photo strips, notes, pictures and symbols in the day squares, hidden days, moved name labels and one-time dates. On every page, finished marks.</p>` +
  `<p class="kc">Holidays move to the right days by themselves.</p>`;

function startPanel() {
  const list = own();
  const year = H.year || nextYear();
  if (!list.length) {
    return `<h2>Welcome</h2><p class="ink big">Your calendars will be kept here, each with its cover.</p>` +
      yearSelect('hyear', year) +
      `<button class="btn main big wide" data-h="first">Start my ${year} calendar</button>` +
      `<p>It starts in the Keepsake look. You can change the look, and everything else, any time.</p>` +
      `<button class="btn wide" data-h="lesson1">▶ Watch lesson 1 first</button>` +
      `<hr><p>Have a calendar file from another computer or iPad?</p><button class="btn wide" data-h="restore">${ui('open', 20)}Open a saved calendar</button>` +
      `<p>Or open an example below to look around first.</p>`;
  }
  const src = list.find((c) => c.id === H.from) || list[0];
  const sn = esc(shelfName(src));
  return `<h2>Start a new calendar</h2>` + yearSelect('hyear', year) +
    `<p class="kc">Your ${sn} stays just as it is. The copy starts without the months' photos and notes.</p>` +
    `<button class="btn main big wide" data-h="copy">${ui('copy', 22)}Copy my ${sn}</button>` +
    `<button class="btn wide" data-h="fresh">${ui('palette', 20)}Start fresh with a look</button>` +
    `<hr><h3 class="kch">What the copy keeps and clears</h3>` + KEEPS(src.year, year);
}

function lessonPanel(id) {
  const n = LESSONS.findIndex((l) => l.id === id);
  const l = LESSONS[n];
  if (!l) return '';
  const [m, s] = l.len.split(':').map(Number);
  return `<span class="tag">Lesson ${n + 1} · ${esc(l.where)}</span><h2>${esc(l.title)}</h2>` +
    `<div class="facts"><span>${m} minutes${s ? ` ${s} seconds` : ''}</span>${watched().has(l.id) ? '<span class="okline"><b>✓ Watched</b></span>' : ''}</div>` +
    `<p class="ink">${esc(l.learn || '')}</p>` +
    `<button class="btn main big wide" data-h="watch">▶ Watch the lesson</button>` +
    `<p>At the end, Try it yourself opens the Bennett example on the right page.</p>`;
}

function restorePanel() {
  const r = H.restore;
  const row = (x, i) => {
    const nm = esc(x.c.name || shelfName({ year: x.c.state.year, demo: x.c.state.demo || false }));
    if (x.k === 'same') return `<div class="rrow"><span class="rck">✓</span><span><b>${nm}</b><br>Already here, just as it is in the file.</span></div>`;
    const note = x.k === 'new'
      ? `Not on this ${here()}. It will be added.`
      : `The file's copy changed ${x.fileAt ? dayOf(x.fileAt) : 'earlier'}. The one here changed ${new Date(x.hereAt).toDateString() === new Date().toDateString() ? 'today' : dayOf(x.hereAt)}. ${x.tick ? 'The file\'s copy is newer, so it will be added beside it.' : 'Tick it to add the older copy beside it.'}`;
    return `<label class="rrow"><input type="checkbox" data-row="${i}"${x.tick ? ' checked' : ''}><span><b>${nm}</b><br>${note}</span></label>`;
  };
  const n = r.rows.filter((x) => x.k !== 'same' && x.tick).length;
  return `<h2>Bring back from your file</h2><p class="ink">${r.o.calendars && r.o.calendars.length > 1 ? 'All my calendars' : 'A calendar'}, saved ${esc(r.fileDay)}</p>` +
    r.rows.map(row).join('') +
    `<button class="btn main big wide" data-h="bring"${n ? '' : ' disabled'}>Bring back ${n} calendar${n === 1 ? '' : 's'}</button>` +
    `<button class="btn wide" data-h="cancel">Cancel</button><p>Nothing on this ${here()} is changed or replaced.</p>`;
}

function panel() {
  if (H.mode === 'restore' && H.restore) return restorePanel();
  const p = H.pick;
  if (p === 'new') return startPanel();
  if (p && p.startsWith('l:')) return lessonPanel(p.slice(2));
  if (p && p.startsWith('ex:')) return examplePanel(exampleFor(p.slice(3)));
  const e = app.CALS.find((c) => c.id === p);
  if (!e) return startPanel();
  return e.demo ? earlierPanel(e) : ownPanel(e);
}

export function renderHome() {
  const h = $('#home');
  if (!h || !atHome()) return;
  if (!H.pick || (H.pick !== 'new' && !H.pick.startsWith('l:') && !H.pick.startsWith('ex:') && !app.CALS.some((c) => c.id === H.pick))) H.pick = defaultPick();
  const sh = h.querySelector('.shelf');
  const keep = sh ? sh.scrollTop : 0;
  h.innerHTML = `<div class="shelf">${shelf()}</div><aside class="side hside" aria-label="The calendar you picked">${panel()}</aside>`;
  h.querySelector('.shelf').scrollTop = keep;
  const lb = $('#lessonsbtn');
  if (lb) lb.setAttribute('aria-pressed', String(lessonsOn()));
  queueCovers();
}

function pick(p) {
  H.pick = p;
  H.mode = null;
  H.from = null;
  H.year = null;
  renderHome();
  $('#home .hside')?.scrollTo(0, 0);
}

// Opening a calendar: the same leave check today's app makes before switching.
export async function openCalendar(id, page) {
  const e = app.CALS.find((c) => c.id === id);
  if (!e) return false;
  if (id !== app.CID || app.placeholder) {
    const o = await getCal(id);
    if (!o) { app.hooks.toast('That calendar could not be opened'); return false; }
    if (!await useCal(o, id)) return false;
  }
  e.openedAt = Date.now();
  const entry = app.CALS.find((c) => c.id === id);
  if (entry) entry.openedAt = e.openedAt;
  if (page != null) app.S.cur = page;
  enterEditor();
  await saveNow();
  return true;
}

export function enterEditor({ push = true } = {}) {
  document.body.classList.remove('homeview');
  closeDlg();
  if (push) history.pushState({ v: 'edit', id: app.CID }, '');
  setLS('calmaker-view', null);
  try { sessionStorage.setItem('calmaker-view', app.CID); } catch (e) {}
  status();
  fit();
  app.hooks.render();
  $('#stage').scrollTop = 0;
}

// Leaving the editor saves her latest change first; if the browser refused it, she decides.
async function leaveEditor() {
  if (atHome()) return true;
  if (app.hooks.inOv()) app.hooks.closeOv();
  if (app.S && !app.placeholder) {
    await saveNow();
    if (app.saveFail && !app.S.demo && !await leaveUnsaved()) return false;
  }
  return true;
}

export function showHome(opts = {}) {
  document.body.classList.add('homeview');
  try { sessionStorage.removeItem('calmaker-view'); } catch (e) {}
  if (opts.pick) H.pick = opts.pick;
  else if (!opts.keep && app.CID && app.CALS.some((c) => c.id === app.CID && !c.demo)) H.pick = app.CID;
  else if (!opts.keep && app.S && app.S.demo) {
    const ex = exampleFor(app.S.demo);
    H.pick = ex ? 'ex:' + ex.id : app.CID;
  }
  H.mode = opts.mode || null;
  H.from = opts.from || null;
  H.year = null;
  if (app.CID && !app.placeholder) covers.delete('stale:' + app.CID);
  renderHome();
  window.scrollTo(0, 0);
}

// The My calendars button, and Start my own calendar inside an example.
export async function goHome(opts = {}) {
  if (!await leaveEditor()) return;
  const back = history.state && history.state.v === 'edit';
  showHome(opts);
  if (back) {
    homeByButton = true;
    history.back();
  } else history.replaceState({ v: 'home' }, '');
}
let homeByButton = false;

export async function onPop(e) {
  const s = e.state || {};
  if (s.v === 'home') {
    if (homeByButton) { homeByButton = false; return; }
    if (atHome()) return;
    if (!await leaveEditor()) { history.pushState({ v: 'edit', id: app.CID }, ''); return; }
    showHome();
  } else if (s.v === 'edit') {
    if (app.CALS.some((c) => c.id === s.id)) {
      if (s.id === app.CID && !app.placeholder) enterEditor({ push: false });
      else {
        const o = await getCal(s.id);
        if (o && await useCal(o, s.id)) enterEditor({ push: false });
        else history.replaceState({ v: 'home' }, '');
      }
    } else history.replaceState({ v: 'home' }, '');
  }
}

async function removeCal(id) {
  const wasOpen = id === app.CID;
  app.CALS = app.CALS.filter((c) => c.id !== id);
  covers.delete(id);
  await idbDel('cal:' + id);
  await idbDel('cover:' + id);
  if (wasOpen) {
    const next = own()[0];
    const o = next && await getCal(next.id);
    if (o) {
      app.S = o; app.CID = next.id; migrate(app.S); app.hist = []; app.fut = [];
      app.placeholder = false;
    } else {
      app.S = newCalendar(defaultYear());
      app.CID = 'c' + uid();
      app.placeholder = true;
    }
  }
  await idbPutMany({ cals: JSON.stringify(app.CALS), ...(app.placeholder ? {} : { cur: app.CID }) });
  await cleanPictures();
}

async function act(h, b) {
  const p = H.pick;
  const e = app.CALS.find((c) => c.id === p);
  const ex = p && p.startsWith('ex:') ? exampleFor(p.slice(3)) : null;
  const exEntry = ex && app.CALS.find((c) => c.demo === ex.id);
  switch (h) {
    case 'saveall': return makeBackup(true);
    case 'restore': { const f = $('#bfile'); f.value = ''; return f.click(); }
    case 'hide': setLS('calmaker-lessons', 'off'); setLS('calmaker-tuck', null); return renderHome();
    case 'tuck': setLS('calmaker-tuck', 'seen'); return renderHome();
    case 'open':
      if (ex) return openExample(ex);
      return openCalendar(p);
    case 'goon': return openCalendar(p, e.next);
    case 'print': if (await openCalendar(p)) $('#pdf').click(); return;
    case 'save': return makeBackup(false, { id: exEntry ? exEntry.id : p });
    case 'startfrom': H.pick = 'new'; H.from = p; H.mode = null; H.year = null; return renderHome();
    case 'rename': H.mode = 'rename'; renderHome(); return $('#hname')?.focus();
    case 'remove': H.mode = 'remove'; return renderHome();
    case 'reset': H.mode = 'reset'; return renderHome();
    case 'cancel': H.mode = null; H.restore = null; return renderHome();
    case 'savefirst': await makeBackup(false, { id: exEntry ? exEntry.id : p }); return renderHome();
    case 'rmyes': await removeCal(p); H.pick = null; H.mode = null; app.hooks.toast('Calendar removed'); return renderHome();
    case 'resetyes':
      if (exEntry) await removeCal(exEntry.id);
      H.mode = null;
      app.hooks.toast(`${ex.title} is back the way it came`);
      return renderHome();
    case 'renameok': return rename(e);
    case 'undo': return undoRename();
    case 'copy': return startCopy();
    case 'fresh': return openNewEmpty(+$('#hyear').value, () => enterEditor());
    case 'first': return startFirst();
    case 'lesson1': return openLesson(LESSONS[0].id, { home: true });
    case 'watch': return openLesson(p.slice(2), { home: true });
    case 'bring': return finishRestore();
  }
}

async function openExample(ex) {
  if (await showExample(ex)) {
    const e = app.CALS.find((c) => c.id === app.CID);
    if (e) e.openedAt = Date.now();
    enterEditor();
  }
}

async function startCopy() {
  const src = own().find((c) => c.id === H.from) || own()[0];
  const year = +$('#hyear').value;
  const st = src.id === app.CID && !app.placeholder ? app.S : await getCal(src.id);
  if (!st) return app.hooks.toast('That calendar could not be read');
  const n = cloneForNextYear(st, year);
  n.changedAt = Date.now();
  if (await useCal(n)) {
    enterEditor();
    app.hooks.toast(`Your ${year} calendar is ready. Your ${shelfName(src)} stays just as it was.`);
  }
}

async function startFirst() {
  const year = +$('#hyear').value;
  const n = newCalendar(year);
  n.changedAt = Date.now();
  if (await useCal(n)) {
    enterEditor();
    app.hooks.toast(`Your ${year} calendar is ready`);
  }
}

async function rename(e) {
  if (!e) return;
  const name = ($('#hname').value || '').trim().slice(0, 40);
  const ny = $('#hyear') ? +$('#hyear').value : e.year;
  const before = { id: e.id, entry: { ...e }, json: null };
  const msg = [];
  if (name !== (e.name || '')) {
    if (name) e.name = name; else delete e.name;
    msg.push('Name changed.');
  }
  if (ny !== e.year && CALENDAR_YEARS.includes(ny)) {
    const isOpen = e.id === app.CID && !app.placeholder;
    const st = isOpen ? app.S : await getCal(e.id);
    if (st) {
      before.json = JSON.stringify(st);
      applyYear(st, ny);
      st.savedAt = st.changedAt = Date.now();
      Object.assign(e, { year: ny, savedAt: st.savedAt, changedAt: st.changedAt, ...summarize(st) });
      if (isOpen) await saveNow();
      else await idbPut('cal:' + e.id, JSON.stringify(st));
      covers.delete(e.id);
      msg.push(`It is now for ${ny}.`);
    }
  }
  await idbPutMany({ cals: JSON.stringify(app.CALS) });
  H.mode = null;
  H.undo = msg.length ? { ...before, msg: msg.join(' ') } : null;
  renderHome();
}

async function undoRename() {
  const u = H.undo;
  H.undo = null;
  if (!u) return renderHome();
  const i = app.CALS.findIndex((c) => c.id === u.id);
  if (i < 0) return renderHome();
  app.CALS[i] = u.entry;
  if (u.json) {
    const st = JSON.parse(u.json);
    if (u.id === app.CID && !app.placeholder) { app.S = st; await saveNow(); app.CALS[i] = { ...u.entry }; }
    else await idbPut('cal:' + u.id, u.json);
    covers.delete(u.id);
  }
  await idbPutMany({ cals: JSON.stringify(app.CALS) });
  app.hooks.toast('Undone');
  renderHome();
}

export async function startRestore(file) {
  const read = await readBackupFile(file);
  if (!read) return;
  if (!atHome()) await goHome();
  if (read.rows.every((r) => r.k === 'same')) {
    app.hooks.openDlg(
      `<h3>${read.rows.length === 1 ? 'This calendar is already here' : 'Everything in this file is already here'}</h3>` +
      `<p style="margin:0">${read.rows.length === 1 ? 'It is just as it is in the file, so nothing needs to be brought back.' : 'Every calendar in it is just as it is in the file.'}</p>` +
      `<button class="btn main wide" data-x="close">OK</button>`
    );
    return;
  }
  H.mode = 'restore';
  H.restore = read;
  renderHome();
}

async function finishRestore() {
  const r = H.restore;
  const rows = r.rows.filter((x) => x.k !== 'same' && x.tick);
  const nc = await bringBack(r, rows);
  H.mode = null;
  H.restore = null;
  if (nc.length) {
    H.pick = nc.find((c) => !c.demo)?.id || ('ex:' + (exampleFor(nc[0].demo)?.id || ''));
    app.hooks.toast(nc.length === 1 ? '1 calendar brought back' : nc.length + ' calendars brought back');
  }
  renderHome();
}

// Each card shows a small picture of its cover, drawn off-screen with the tool the PDF uses.
async function loadCovers() {
  for (const e of app.CALS) {
    if (covers.has(e.id)) continue;
    try {
      const j = await idbGet('cover:' + e.id);
      if (j) covers.set(e.id, JSON.parse(j));
    } catch (err) {}
  }
}

async function drawCover(e) {
  const isOpen = e.id === app.CID && !app.placeholder;
  const state = isOpen ? app.S : await getCal(e.id).catch(() => null);
  if (!state) return null;
  if (!isOpen) migrate(state);
  for (const m of JSON.stringify(state.months[12] || {}).matchAll(/"(img_[A-Za-z0-9_\-]+)"/g)) {
    if (!app.imgs[m[1]]) {
      const d = await idbGet('img:' + m[1]);
      if (d) app.imgs[m[1]] = d;
    }
  }
  if (!window.html2canvas) {
    await loadScript('lib/html2canvas.min.js').catch(() => loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'));
  }
  await warm();
  const stage = $('#stage');
  const keep = { S: app.S, sel: app.sel, pv: app.PV, cur: state.cur, scale: stage.style.getPropertyValue('--s') };
  document.body.classList.add('covergen', 'exp');
  try {
    app.S = state;
    state.cur = 12;
    app.sel = null;
    app.skipSide = true;
    app.readonlyRender = true;
    setPV('top');
    stage.style.setProperty('--s', '1');
    app.hooks.render(1);
    await document.fonts.ready;
    await new Promise((r) => setTimeout(r, 80));
    stage.style.setProperty('--s', '1');
    const shot = window.html2canvas($('#top'), { scale: 0.4, backgroundColor: '#ffffff', logging: false, width: 1100, height: 850, windowWidth: 1400 });
    const c = await Promise.race([shot, new Promise((r) => setTimeout(r, 8000))]);
    if (!c) return null;
    return c.toDataURL('image/jpeg', 0.82);
  } finally {
    state.cur = keep.cur;
    app.S = keep.S;
    app.sel = keep.sel;
    app.readonlyRender = false;
    app.skipSide = false;
    stage.style.setProperty('--s', keep.scale);
    document.body.classList.remove('covergen', 'exp');
    setPV(keep.pv);
    app.hooks.render(1);
  }
}

function queueCovers() {
  if (coverJob) return;
  coverJob = (async () => {
    await new Promise((r) => setTimeout(r, 150));
    try {
      await loadCovers();
      for (const e of app.CALS) {
        if (coverStop || !atHome() || $('#dlg').classList.contains('open') || document.body.classList.contains('exp')) break;
        const c = covers.get(e.id);
        if (c && c.at >= (e.savedAt || 0)) continue;
        if (e.demo && !e.changedAt && !c) continue;
        const d = await drawCover(e).catch(() => null);
        if (!d) continue;
        const rec = { at: e.savedAt || Date.now(), d };
        covers.set(e.id, rec);
        await idbPut('cover:' + e.id, JSON.stringify(rec));
        const img = document.querySelector(`#home [data-card="${CSS.escape(e.demo && exampleFor(e.demo) ? 'ex:' + e.demo : e.id)}"] .ccov`);
        if (img) img.innerHTML = `<img src="${d}" alt="">`;
      }
    } finally {
      coverJob = null;
    }
  })();
}

export function bindHome() {
  const h = $('#home');
  let lastClick = { t: 0, id: null };
  h.addEventListener('click', async (ev) => {
    const t = ev.target;
    if (t.closest('[data-play],[data-open],[data-h]')) await quietCovers();
    const play = t.closest('[data-play]');
    if (play) return openLesson(play.dataset.play, { home: true });
    const op = t.closest('[data-open]');
    if (op) {
      const v = op.dataset.open;
      if (v.startsWith('ex:')) return openExample(exampleFor(v.slice(3)));
      return openCalendar(v);
    }
    const pk = t.closest('[data-pick]');
    if (pk) {
      const v = pk.dataset.pick;
      const now = Date.now();
      const dbl = lastClick.id === v && now - lastClick.t < 450 && !v.startsWith('l:') && v !== 'new';
      lastClick = { t: now, id: v };
      if (dbl) {
        if (v.startsWith('ex:')) return openExample(exampleFor(v.slice(3)));
        return openCalendar(v);
      }
      return pick(v);
    }
    const hb = t.closest('[data-h]');
    if (hb && !hb.disabled) act(hb.dataset.h, hb);
  });
  h.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.id === 'hyear' && H.pick === 'new') { H.year = +t.value; renderHome(); return; }
    if (t.dataset.row != null && H.restore) {
      H.restore.rows[+t.dataset.row].tick = t.checked;
      const keep = $('#home .hside').scrollTop;
      renderHome();
      $('#home .hside').scrollTop = keep;
    }
  });
  const lb = $('#lessonsbtn');
  lb.onclick = () => {
    const on = !lessonsOn();
    setLS('calmaker-lessons', on ? null : 'off');
    if (!on) setLS('calmaker-tuck', null);
    renderHome();
    if (on) $('#home .lband')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  $('#calbtn').onclick = () => goHome();
  window.addEventListener('popstate', onPop);
  Object.assign(app.hooks, { renderHome, goHome, enterEditor, quietCovers });
}
