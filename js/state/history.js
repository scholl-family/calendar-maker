import { $ } from '../core/util.js';
import { app } from './store.js';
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
