import { $, esc } from '../core/util.js';
import { ui } from '../core/icons.js';

let toastTimer = null;

// Long messages stay up long enough to read; warnings say something did not happen.
export function toast(text, { warn = false } = {}) {
  const el = $('#toast');
  if (!el) return;
  el.innerHTML = ui(warn ? 'warn' : 'check') + esc(text);
  el.classList.toggle('warn', warn);
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), Math.max(3000, 1500 + 60 * String(text).length));
}
