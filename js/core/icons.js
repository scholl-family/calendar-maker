import { fade2 } from './palettes.js';

export const ICONS = {
  grad:   ['Graduation cap', '<path d="M24 8 3 18l21 10 21-10Z" fill="#1d2d5c"/><path d="M12 23v9c0 3 6 6 12 6s12-3 12-6v-9l-12 6Z" fill="#2b3f7a"/><path d="M41 19v12" stroke="#d9a400" stroke-width="2"/><circle cx="41" cy="32" r="2.4" fill="#d9a400"/>'],
  star:   ['Star',           '<path d="M24 3l5.6 13.4L44 17.6l-11 9.5 3.4 14.2L24 33.7 11.6 41.3 15 27.1 4 17.6l14.4-1.2Z" fill="#f2b51d" stroke="#b07d0a" stroke-width="1.5"/>'],
  candle: ['Candle',         '<path d="M24 4c4 5 5 8 0 12-5-4-4-7 0-12Z" fill="#f5a623"/><rect x="17" y="17" width="14" height="26" rx="2" fill="#8e6fb5"/><rect x="17" y="17" width="5" height="26" fill="#b09ad0"/>'],
  pink:   ['Pink candle',    '<path d="M24 4c4 5 5 8 0 12-5-4-4-7 0-12Z" fill="#f5a623"/><rect x="17" y="17" width="14" height="26" rx="2" fill="#e07aa6"/><rect x="17" y="17" width="5" height="26" fill="#f2a9c6"/>'],
  white:  ['White candle',   '<path d="M24 4c4 5 5 8 0 12-5-4-4-7 0-12Z" fill="#f5a623"/><rect x="17" y="17" width="14" height="26" rx="2" fill="#f3f0ea" stroke="#bbb"/>'],
  heart:  ['Heart',          '<path d="M24 42S5 30 5 17a9.5 9.5 0 0 1 19-3 9.5 9.5 0 0 1 19 3c0 13-19 25-19 25Z" fill="#d6304f"/>'],
  cake:   ['Cake',           '<rect x="8" y="24" width="32" height="18" rx="3" fill="#f2c1d1"/><path d="M8 30q4 4 8 0t8 0 8 0 8 0" fill="none" stroke="#fff" stroke-width="3"/><rect x="22" y="12" width="4" height="12" fill="#6fa8dc"/><path d="M24 4c3 4 3 6 0 8-3-2-3-4 0-8Z" fill="#f5a623"/>'],
  gift:   ['Gift',           '<rect x="7" y="18" width="34" height="24" rx="2" fill="#2f7d4f"/><rect x="5" y="13" width="38" height="8" rx="2" fill="#3c9a63"/><rect x="21" y="13" width="6" height="29" fill="#d6304f"/><path d="M24 13c-6-9-14-5-9 0m9 0c6-9 14-5 9 0" fill="none" stroke="#d6304f" stroke-width="3"/>'],
  cross:  ['Cross',          '<rect x="20" y="4" width="8" height="40" fill="#7a4e2d"/><rect x="10" y="13" width="28" height="8" fill="#7a4e2d"/>'],
  tree:   ['Tree',           '<path d="M24 4 40 34H8Z" fill="#2f7d4f"/><rect x="21" y="34" width="6" height="9" fill="#6b4a2a"/><circle cx="20" cy="24" r="2.5" fill="#d6304f"/><circle cx="29" cy="28" r="2.5" fill="#f2b51d"/><circle cx="25" cy="16" r="2.5" fill="#6fa8dc"/>'],
  leaf:   ['Autumn leaf',    '<path d="M24 44V22M24 4c10 8 14 18 0 30C10 22 14 12 24 4Z" fill="#d2691e" stroke="#8b3a0f" stroke-width="2"/>'],
  flower: ['Flower',         '<g fill="#e87aa0"><circle cx="24" cy="12" r="7"/><circle cx="35" cy="21" r="7"/><circle cx="31" cy="34" r="7"/><circle cx="17" cy="34" r="7"/><circle cx="13" cy="21" r="7"/></g><circle cx="24" cy="24" r="6" fill="#f2b51d"/>'],
  sun:    ['Sun',            '<circle cx="24" cy="24" r="10" fill="#f2b51d"/><g stroke="#f2b51d" stroke-width="3" stroke-linecap="round"><path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M10 38l4-4M34 14l4-4"/></g>'],
  flag:   ['Flag',           '<rect x="8" y="6" width="3" height="38" fill="#666"/><rect x="11" y="8" width="30" height="20" fill="#fff"/><g fill="#c0303f"><rect x="11" y="8" width="30" height="3"/><rect x="11" y="14" width="30" height="3"/><rect x="11" y="20" width="30" height="3"/><rect x="11" y="26" width="30" height="2"/></g><rect x="11" y="8" width="13" height="11" fill="#1d3b6b"/>'],
  bell:   ['Bell',           '<path d="M24 6c-8 0-12 6-12 14v10l-4 6h32l-4-6V20c0-8-4-14-12-14Z" fill="#f2b51d" stroke="#b07d0a" stroke-width="1.5"/><circle cx="24" cy="40" r="4" fill="#b07d0a"/>'],
  church: ['Church',         '<path d="M24 4v8M20 8h8" stroke="#555" stroke-width="2.5"/><path d="M14 22 24 12l10 10v22H14Z" fill="#f3efe6" stroke="#777" stroke-width="1.5"/><path d="M21 44v-9a3 3 0 0 1 6 0v9Z" fill="#8a5a3a"/>'],
  pumpkin:  ['Pumpkin',      '<path d="M24 12c-1-4 1-7 4-8" stroke="#4e6b2e" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="15" cy="28" rx="10" ry="13" fill="#e07a1f"/><ellipse cx="33" cy="28" rx="10" ry="13" fill="#e07a1f"/><ellipse cx="24" cy="28" rx="9" ry="14" fill="#f08c2a"/>'],
  snow:     ['Snowflake',    '<g stroke="#4a90c8" stroke-width="3" stroke-linecap="round" fill="none"><path d="M24 4v40M6.7 14l34.6 20M6.7 34l34.6-20"/><path d="M19 8l5 5 5-5M19 40l5-5 5 5M8 21l7-1-3-6M40 27l-7 1 3 6M8 27l7 1-3 6M40 21l-7-1 3-6"/></g>'],
  shamrock: ['Shamrock',     '<g fill="#2f8a43"><circle cx="24" cy="14" r="8"/><circle cx="15" cy="25" r="8"/><circle cx="33" cy="25" r="8"/></g><path d="M24 24c0 8 2 14 6 20" stroke="#2f8a43" stroke-width="3.5" fill="none" stroke-linecap="round"/>'],
  music:    ['Music note',   '<path d="M19 36V10l20-5v25" stroke="#333" stroke-width="3.5" fill="none" stroke-linejoin="round"/><ellipse cx="14" cy="37" rx="6" ry="5" fill="#333"/><ellipse cx="34" cy="31" rx="6" ry="5" fill="#333"/>'],
  balloon:  ['Balloon',      '<path d="M24 34c-8 0-13-8-13-16a13 13 0 0 1 26 0c0 8-5 16-13 16Z" fill="#d6404f"/><path d="M22 34h4l-2 3Z" fill="#b8323f"/><path d="M24 37c-3 3 3 5 0 9" stroke="#777" stroke-width="1.6" fill="none"/><ellipse cx="18" cy="14" rx="3" ry="5" fill="#fff" opacity=".35"/>'],
};

export const UI = {
  cal:     '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  pages:   '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  text:    '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  photo:   '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 8"/>',
  layout:  '<rect x="3" y="3" width="8" height="10" rx="1"/><rect x="13" y="3" width="8" height="6" rx="1"/><rect x="13" y="11" width="8" height="10" rx="1"/><rect x="3" y="15" width="8" height="6" rx="1"/>',
  palette: '<path d="M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8Z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7" r="1.2"/>',
  list:    '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M4 9h16M9 4v17"/><path d="M8 2v4M16 2v4"/>',
  reset:   '<path d="M4 4v6h6"/><path d="M5 15a8 8 0 1 0 2-9L4 10"/>',
  help:    '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7v.5"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  left:    '<path d="m15 5-7 7 7 7"/>',
  right:   '<path d="m9 5 7 7-7 7"/>',
  close:   '<path d="M6 6l12 12M18 6 6 18"/>',
  check:   '<path d="m5 12 5 5 9-10"/>',
  boxOn:   '<rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor"/><path d="m7.5 12 3 3 6-6.5" style="stroke:var(--panel,#fff)" stroke-width="2.6"/>',
  boxOff:  '<rect x="3" y="3" width="18" height="18" rx="4"/>',
  panelL:  '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  panelR:  '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  trash:   '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>',
  copy:    '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  lock:    '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock:  '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.4-2"/>',
  crop:    '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
  zoomIn:  '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>',
  zoomOut: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
  alignL:  '<path d="M4 6h16M4 12h10M4 18h14"/>',
  alignC:  '<path d="M4 6h16M7 12h10M5 18h14"/>',
  alignR:  '<path d="M4 6h16M10 12h10M6 18h14"/>',
  rotL:    '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  rotR:    '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  front:   '<rect x="8" y="3" width="13" height="13" rx="2"/><path d="M5 9H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-1"/>',
  back:    '<rect x="3" y="8" width="13" height="13" rx="2"/><path d="M10 5V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-1"/>',
  save:    '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  folder:  '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  bubble:  '<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5Z"/>',
  frame:   '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="7" y="8" width="10" height="8" rx="1"/>',
  grid:    '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="var(--panel)"/><circle cx="15" cy="17" r="2.5" fill="var(--panel)"/>',
  move:    '<path d="M12 2v20M2 12h20M12 2l-3 3m3-3 3 3M12 22l-3-3m3 3 3-3M2 12l3-3m-3 3 3 3M22 12l-3-3m3 3-3 3"/>',
  fill:    '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><path d="M17 13v8M13 17h8"/>',
  inset:   '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="6" y="7" width="7" height="6" rx="1"/>',
  spark:   '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
  topBar:  '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M7 8h10"/>',
  botBar:  '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M7 16h10"/>'
};

export const ui = (k, sz = 20) =>
  `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI[k] || ''}</svg>`;

export const icon = (k) => {
  const o = ICONS[k === 'cap' ? 'grad' : k];
  return o ? `<svg viewBox="0 0 48 48" aria-hidden="true">${o[1]}</svg>` : '';
};

export function bgPrev(k, p) {
  const fr = p.fr;
  const pp = p.paper || '#fff';
  if (k === 'none') return `<svg viewBox="0 0 46 32"><rect x="1" y="1" width="44" height="30" rx="2" fill="${pp}" stroke="#b9b0a6" stroke-width="1.5"/></svg>`;
  if (k === 'frame') return `<svg viewBox="0 0 46 32"><rect x="1" y="1" width="44" height="30" rx="2" fill="${pp}" stroke="#b9b0a6"/><rect x="5" y="4" width="36" height="24" fill="none" stroke="${fr}" stroke-width="3.5"/></svg>`;
  if (k === 'stripes') return `<svg viewBox="0 0 46 32"><rect x="1" y="1" width="44" height="30" rx="2" fill="${pp}" stroke="#b9b0a6"/><rect x="5" y="4" width="36" height="24" fill="none" stroke="${fr}" stroke-width="4" stroke-dasharray="4 2.5"/></svg>`;
  return `<svg viewBox="0 0 46 32"><rect x="1" y="1" width="44" height="30" rx="2" fill="${fr}"/></svg>`;
}

export function framePrev(k, m, p) {
  const fr = p.fr;
  const f2 = fade2(m, p);
  if (k === 'double') return `<svg viewBox="0 0 46 32"><rect x="1" y="1" width="44" height="30" rx="2" fill="${fr}"/><rect x="4" y="4" width="38" height="21" fill="none" stroke="#fff" stroke-width="1.2"/><rect x="7" y="7" width="32" height="15" fill="#dfe7ee" stroke="#fff" stroke-width="1.2"/></svg>`;
  if (k === 'fade') return `<svg viewBox="0 0 46 32"><defs><linearGradient id="fg${fr.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fr}"/><stop offset="1" stop-color="${f2}"/></linearGradient></defs><rect x="1" y="1" width="44" height="30" rx="2" fill="url(#fg${fr.slice(1)})"/><rect x="5" y="4" width="36" height="20" fill="#dfe7ee" stroke="#fff" stroke-width="1.2"/></svg>`;
  if (k === 'float') return `<svg viewBox="0 0 46 32"><rect x="1" y="1" width="44" height="30" rx="2" fill="${fr}"/><rect x="7" y="6" width="35" height="19" fill="rgba(0,0,0,.3)"/><rect x="5" y="4" width="35" height="19" fill="#dfe7ee"/></svg>`;
  if (k === 'stripes') return `<svg viewBox="0 0 46 32"><rect x="1" y="1" width="44" height="30" rx="2" fill="#f4efe6" stroke="${fr}" stroke-width="4" stroke-dasharray="4 2"/><rect x="6" y="5" width="34" height="19" fill="#dfe7ee" stroke="#fff" stroke-width="1.5"/></svg>`;
  if (k === 'thin') return `<svg viewBox="0 0 46 32"><rect x="1" y="1" width="44" height="30" rx="2" fill="${fr}"/><rect x="3" y="3" width="40" height="22" fill="#dfe7ee"/></svg>`;
  return `<svg viewBox="0 0 46 32"><rect x="1" y="1" width="44" height="30" rx="2" fill="${fr}"/><rect x="5" y="4" width="36" height="20" fill="#dfe7ee" stroke="#fff" stroke-width="1.5"/></svg>`;
}
