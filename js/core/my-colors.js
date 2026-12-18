import { parseColor } from './contrast.js';

const KEY = 'calmaker-colors';
const MAX = 8;

export function toHex(c) {
  const v = parseColor(c);
  if (!v || v[3] === 0) return null;
  return '#' + v.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
}

// Newest first, no repeats, so the colors she reaches for stay in front.
export function addColor(list, c) {
  const h = toHex(c);
  if (!h) return list;
  return [h, ...list.filter((x) => x !== h)].slice(0, MAX);
}

export function myColors() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => /^#[0-9a-f]{6}$/.test(x)) : [];
  } catch (e) {
    return [];
  }
}

export function rememberColor(c) {
  try { localStorage.setItem(KEY, JSON.stringify(addColor(myColors(), c))); } catch (e) {}
}

export function forgetColor(c) {
  const h = toHex(c);
  try { localStorage.setItem(KEY, JSON.stringify(myColors().filter((x) => x !== h))); } catch (e) {}
}
