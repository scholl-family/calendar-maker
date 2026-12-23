export const $ = (selector) => document.querySelector(selector);

export const onTouch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

// Copy is written for a mouse; on a touch screen "click" reads "tap".
export const tapWords = (s) => (onTouch() ? s.replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap') : s);

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DIM = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export const MN = (i) =>
  i === 12 ? 'Cover' : i === 13 ? 'Back cover' : i === 14 ? 'Dedication' : i === 15 ? 'Photo page' : MONTHS[i];

export const sheetLabel = (i, which) => (i >= 12 ? MN(i) : `${MN(i)} · ${which === 'bot' ? 'calendar page' : 'picture page'}`);

export const MN3 = (i) => (i >= 12 ? MN(i) : MONTHS[i].slice(0, 3));

export const FREE = (i) => i >= 12;

export const famKey = (f) =>
  `${(f.name || '').trim().toLowerCase()}|${f.kind}|${f.m}|${f.d}`;

export const ord = (n) =>
  n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));

// One line of a calendar page's Birthdays / Anniversaries / Graduations list.
export function famLine(f, year, day = f.d) {
  const when = `${MONTHS[f.m].slice(0, 3)} ${day}`;
  const n = f.y ? year - f.y : 0;
  const more =
    f.kind === 'g' && f.y ? `class of ${f.y}`
      : n > 0 && f.kind === 'b' ? `turns ${n}`
        : n > 0 && f.kind === 'a' ? `${n} year${n === 1 ? '' : 's'}`
          : '';
  return `${f.name} — ${when}${more ? ' · ' + more : ''}`;
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const svgURI = (s) => 'data:image/svg+xml,' + encodeURIComponent(s);

export function shade(hex, t) {
  const h = (hex || '#888').replace('#', '');
  if (h.length < 6) return hex;
  const v = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
  return '#' + v.map((x) => Math.round(t > 0 ? x + (255 - x) * t : x * (1 + t)).toString(16).padStart(2, '0')).join('');
}

export const hm = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function when(t) {
  if (!t) return '';
  const d = new Date(t);
  const n = new Date();
  if (d.toDateString() === n.toDateString()) {
    return 'today at ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString([], {
    month: 'long',
    day: 'numeric',
    year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric'
  });
}

export function nextYear(now = new Date()) {
  return now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
}

export const CALENDAR_YEARS = Array.from({ length: 10 }, (_, i) => 2026 + i);

export function defaultYear(suggested = nextYear()) {
  return Math.max(CALENDAR_YEARS[0], Math.min(CALENDAR_YEARS.at(-1), suggested));
}

export function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}
