import { $ } from '../core/util.js';
import { app, M } from './store.js';
import { removeWords } from './collage.js';
import { save } from './persistence.js';

export function btns() {
  const u = $('#undo');
  const r = $('#redo');
  if (u) u.disabled = !app.hist.length;
  if (r) r.disabled = !app.fut.length;
}

export function snap() {
  app.hist.push(JSON.stringify(app.S));
  if (app.hist.length > 150) app.hist.shift();
  app.fut = [];
  btns();
}

export function change(fn, keepSel) {
  snap();
  fn();
  save();
  app.hooks.render(keepSel);
}

// Words she added but left blank go away once she moves on; all: even the box still selected.
export function dropBlankWords(all = false) {
  if (!app.S || app.readonlyRender) return;
  const m = M();
  const sel = !all && app.sel?.k === 'text' ? app.sel.id : null;
  const gone = m.texts.filter((t) => t.added && t.id !== sel && !(t.text || '').trim());
  if (!gone.length) return;
  for (const t of gone) {
    removeWords(m, t.id);
    document.querySelectorAll(`.tbox[data-t="${t.id}"], .grip[data-g="${t.id}"]`).forEach((el) => el.remove());
    if (app.addedWords?.id === t.id && app.addedWords.before === app.hist.at(-1)) app.hist.pop();
    if (app.sel?.id === t.id) app.sel = null;
  }
  save();
  btns();
}

export function undo() {
  if (!app.hist.length) return;
  app.hooks.toast('Undone');
  app.fut.push(JSON.stringify(app.S));
  app.S = JSON.parse(app.hist.pop());
  app.sel = null;
  save();
  app.hooks.render();
  if (app.hooks.inOv()) app.hooks.openOverview();
}

export function redo() {
  if (!app.fut.length) return;
  app.hooks.toast('Redone');
  app.hist.push(JSON.stringify(app.S));
  app.S = JSON.parse(app.fut.pop());
  app.sel = null;
  save();
  app.hooks.render();
  if (app.hooks.inOv()) app.hooks.openOverview();
}
