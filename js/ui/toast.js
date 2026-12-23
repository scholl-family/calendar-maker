import { $, esc } from '../core/util.js';
import { ui } from '../core/icons.js';

let toastTimer = null;
export const hideToast = () => $('#toast')?.classList.remove('on');

// Just under the row of buttons on screen, so it never sits on a control she may want next.
function toastTop() {
  if ($('#dlg.open')) return 10;
  const row = ['.ovhead', '#stagebar', '#home .hrow', 'header'].map($).find((el) => el?.getClientRects().length);
  return Math.round(row ? row.getBoundingClientRect().bottom : 0) + 8;
}

// Long messages stay up long enough to read; warnings say something did not happen.
export function toast(text, { warn = false } = {}) {
  const el = $('#toast');
  if (!el) return;
  el.innerHTML = ui(warn ? 'warn' : 'check') + esc(text);
  el.classList.toggle('warn', warn);
  el.style.top = toastTop() + 'px';
  el.onclick = hideToast;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, Math.max(3000, 1500 + 60 * String(text).length));
}
