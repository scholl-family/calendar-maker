import { $, FREE, defaultYear, uid } from './core/util.js';
import { rasterizeSamples } from './core/sample.js';
import { removeSlot, moveWords } from './state/collage.js';
import { app, calName, M, CW, lay } from './state/store.js';
import { migrate, newCalendar } from './state/model.js';
import { idbGet, openDB } from './state/idb.js';
import { change, redo, undo } from './state/history.js';
import { checkCanSave, cleanPictures, getCal, loadImgs, makeBackup, restoreBackupFile, save, saveNow, scanOther, updIdx, useCal } from './state/persistence.js';
import { render as renderSheet } from './render/sheet.js';
import { toast } from './ui/toast.js';
import { bindPanels, fit } from './ui/panels.js';
import { createSheetBinder } from './ui/interact.js';
import { bindSide, cleanDay, focusDay, renderSide } from './ui/side.js';
import { bindDialogs, closeDlg, openCals, openColors, openDlg, openFamily, openLayout, openLib, openLooks, openNewYear, openReset, openTLayout, pickFile, startMine, welcomeBack } from './ui/dialogs.js';
import { openHelp } from './ui/help.js';
import { bindOverview, closeOv, inOv, openOverview, openViewer } from './ui/overview.js';
import { bindPrint } from './pdf/export.js';

function leaveDay() {
  if (app.sel && app.sel.k === 'day') cleanDay(M(), app.sel.d);
  app.symOpen = false;
  app.addWhere = false;
}

// Clicking a day opens it in the side panel; autofocus the note on desktop, but skip on touch so the iPad keyboard stays out of the way.
function openDay(d, isTouch = false) {
  if (inOv()) closeOv();
  if (!(app.sel && app.sel.k === 'day' && app.sel.d === d)) {
    leaveDay();
    app.sel = { k: 'day', d };
    app.dayVisit = { d, m: app.S.cur, snapped: false };
  }
  render();
  const coarse = isTouch || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  if (!coarse) {
    setTimeout(() => {
      const n = document.querySelector('#side .dnote');
      if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    }, 0);
  }
}

const bindSheet = createSheetBinder({ pickFile, openDay });

function render(keepSel) {
  renderSheet(keepSel, bindSheet);
}

function go(i) {
  if (inOv()) closeOv();
  leaveDay();
  app.S.cur = i;
  app.sel = null;
  save();
  render();
  $('#stage').scrollTop = 0;
}

// Register cross-layer hooks so core/state modules stay decoupled from UI modules.
Object.assign(app.hooks, {
  render,
  renderSide,
  openOverview,
  closeOv,
  inOv,
  openCals,
  openDlg,
  closeDlg,
  toast,
  fit,
  go,
  openDay,
  openViewer
});

// Wire top-level controls
$('#undo').onclick = undo;
$('#redo').onclick = redo;
$('#libbtn').onclick = () => openLib();
$('#datesbtn').onclick = () => openFamily();
if ($('#looksbtn')) $('#looksbtn').onclick = () => openLooks();
$('#help').onclick = openHelp;
$('#calbtn').onclick = openCals;
$('#strip').addEventListener('click', (e) => {
  const b = e.target.closest('[data-m]');
  if (b) go(+b.dataset.m);
});
$('#saved').addEventListener('click', () => {
  if (app.saveFail) makeBackup(true);
});
$('#bfile').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (f) restoreBackupFile(f);
});

// Clicking empty sheet background clears selection
['#top', '#bot'].forEach((selId) => {
  $(selId).addEventListener('pointerdown', (e) => {
    const el = $(selId);
    if (e.target === el || e.target.classList.contains('mat') || e.target.id === 'coll' || e.target.classList.contains('layer')) {
      if (app.sel || app.addWhere) { leaveDay(); app.sel = null; render(); }
    }
  });
});

// Clicking or tapping the empty workspace around the page clears selection too.
{
  const stage = $('#stage');
  const EMPTY = '#stage, #pages, .wrap, #rings, #stagebar, .stage-right, #mtitle, #backbar';
  const onEmpty = (e) => {
    if (inOv() || !(e.target instanceof Element) || !e.target.matches(EMPTY) && !e.target.closest('#rings')) return false;
    // A press on the stage's own scrollbar lands outside its client box.
    const r = stage.getBoundingClientRect();
    return e.clientX - r.left - stage.clientLeft < stage.clientWidth && e.clientY - r.top - stage.clientTop < stage.clientHeight;
  };
  const letGo = () => {
    if (app.sel || app.addWhere) { leaveDay(); app.sel = null; app.cropMode = false; render(); }
  };
  const touches = new Map();
  let tap = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') {
      if (e.button === 0 && onEmpty(e)) letGo();
      return;
    }
    touches.set(e.pointerId, true);
    tap = touches.size === 1 && onEmpty(e) ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  });
  stage.addEventListener('pointermove', (e) => {
    if (tap && e.pointerId === tap.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) tap = null;
  });
  const end = (e) => {
    touches.delete(e.pointerId);
    if (e.type === 'pointerup' && tap && e.pointerId === tap.id && touches.size === 0) letGo();
    if (!tap || e.pointerId === tap.id) tap = null;
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
}

// Global keyboard shortcuts
document.addEventListener('keydown', (e) => {
  const dlg = $('#dlg');
  if (!dlg.classList.contains('open')) {
    const typing = document.activeElement && (document.activeElement.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
    if (e.key === 'Escape' && (app.sel || app.addWhere)) {
      const d = app.sel && app.sel.k === 'day' ? app.sel.d : null;
      leaveDay();
      app.sel = null;
      app.cropMode = false;
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      render();
      if (d != null) focusDay(d);
      return;
    }
    if (!typing && (e.key === 'Enter' || e.key === ' ') && document.activeElement && document.activeElement.classList.contains('day')) {
      e.preventDefault();
      openDay(+document.activeElement.dataset.d);
      return;
    }
    if (!typing && app.sel?.k === 'slot' && !app.cropMode && !e.metaKey && !e.ctrlKey && e.key.startsWith('Arrow')) {
      const m = M(), s = m.slots[app.sel.i];
      if (!s || s.lock) return;
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const full = FREE(app.S.cur) || lay(s) !== 'coll';
      const x = s.x + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0);
      const y = s.y + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0);
      if (x + s.w < 20 || x > (full ? 1100 : CW()) - 20 || y + s.h < 20 || y > (full ? 850 : 782) - 20) return;
      change(() => { moveWords(m.texts, s, { x, y }); Object.assign(s, { x, y }); });
      return;
    }
    if (!typing && app.sel && (e.key === 'Delete' || e.key === 'Backspace')) {
      const m = M();
      if (app.sel.k === 'slot') {
        change(() => { removeSlot(m, app.sel.i, CW()); app.sel = null; });
        toast('Photo removed. Press Undo to bring it back.');
      }
      return;
    }
  }
  if (dlg.classList.contains('open')) {
    if (e.key === 'Escape') ($('#box')._onEscape || (() => closeDlg(true)))();
    return;
  }
  const ed = document.activeElement && (document.activeElement.isContentEditable || /INPUT|TEXTAREA/.test(document.activeElement.tagName));
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !ed) {
    e.preventDefault();
    if (e.shiftKey) redo();
    else undo();
  }
});

bindPanels();
bindDialogs();
bindSide({ openNewYear, startMine, pickFile, openLib, openTLayout, openLayout, openColors, openFamily, openReset, openLooks });
bindOverview(go);
bindPrint({ go, openFamily, openOverview });

// Startup sequence
(async function boot() {
  await openDB();
  try { const r = await idbGet('cals'); app.CALS = r ? JSON.parse(r) : []; } catch (e) { app.CALS = []; }
  try { const r = await idbGet('lib'); app.LIB = r ? JSON.parse(r) : []; } catch (e) { app.LIB = []; }

  let lsCur = null;
  try { lsCur = localStorage.getItem('calmaker-cur'); } catch (e) {}
  app.CID = (await idbGet('cur')) || lsCur || null;

  let j = app.CID ? await idbGet('cal:' + app.CID) : null;
  if (!j && !app.CALS.length) j = await idbGet('state'); // v1 fallback
  try {
    const lj = localStorage.getItem('calmaker-state');
    if (lj && (lsCur || null) === (app.CID || null)) {
      const a = j ? (JSON.parse(j).savedAt || 0) : -1;
      if ((JSON.parse(lj).savedAt || 0) > a) j = lj;
    }
  } catch (e) {}
  try { app.S = j ? JSON.parse(j) : null; } catch (e) { app.S = null; }

  if (!app.S && app.CALS.length) {
    for (const c of app.CALS) {
      const k = await idbGet('cal:' + c.id);
      if (k) {
        try { app.S = JSON.parse(k); app.CID = c.id; break; } catch (e) {}
      }
    }
  }
  if (!app.CID) app.CID = 'c' + uid();

  let first = false;
  if (!app.S) {
    app.S = newCalendar(defaultYear());
    first = true;
  }
  if (migrate(app.S)) save();

  await loadImgs();
  if (!app.CALS.some((c) => c.id === app.CID)) updIdx();
  await scanOther();
  await cleanPictures();
  fit();
  render();

  const canSave = await checkCanSave();
  if (!canSave) {
    await saveNow();
  } else if (first) {
    await saveNow();
    setTimeout(() => toast(`Your ${app.S.year} calendar is ready. To look at an example, click ${calName()} at the top.`), 400);
  } else if (app.S.demo) {
    const own = app.CALS.filter((c) => !c.demo && c.id !== app.CID).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))[0];
    const o = own && await getCal(own.id);
    if (o) await useCal(o, own.id);
    else await useCal(newCalendar(defaultYear()));
  } else if (!app.S.demo && app.S.savedAt && Date.now() - app.S.savedAt > 3 * 3600e3) {
    setTimeout(() => welcomeBack(go), 500);
  }

  await rasterizeSamples();
  app.skipSide = true;
  render(1);
  app.skipSide = false;
})();
