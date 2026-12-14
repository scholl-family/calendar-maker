import { $, esc } from '../core/util.js';
import { ui } from '../core/icons.js';

let toastTimer = null;

export function toast(text) {
  const el = $('#toast');
  if (!el) return;
  el.innerHTML = ui('check') + esc(text);
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2200);
}
