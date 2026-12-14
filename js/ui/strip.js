import { $ } from '../core/util.js';
import { app, M, slotPicture, tsrc } from '../state/store.js';
import { change } from '../state/history.js';
import { loosePhotos, gridOverlap, STRIP_LIMIT } from '../render/strip.js';

const displayed = () => document.querySelectorAll('#bot .strip-frame').length;
const candidates = m => loosePhotos(m, $('#bot')).slice(0, STRIP_LIMIT - (m.strip?.length || 0));
const number = n => n === 1 ? '1 picture' : n + ' pictures';

export function gridWarning(m) {
  const missing = (m.strip?.length || 0) - displayed();
  if (missing > 0) return `<button class="btn strip-alert" data-a="strip" data-v="${displayed()}">${number(missing)} off the page. Make room</button>`;
  const hit = gridOverlap($('#bot .grid'));
  if (!hit) return '';
  const day = hit.el.closest('.day')?.dataset.d;
  if (hit.index == null) return `<button class="btn strip-alert" data-a="lists">The movable list may hide part of day ${day}. Show me</button>`;
  return `<button class="btn strip-alert" data-a="overlap" data-v="${hit.index}">A photo may hide ${day ? 'part of day ' + day : 'a family list'}. Show me</button>`;
}

export function stripPanel(m) {
  const photos = m.strip || [];
  const n = photos.length, i = app.sel.i;
  const visible = displayed();
  const loose = candidates(m);
  const at = m.stripAt || 'start';
  const actual = $('#bot .photo-strip')?.dataset.run;
  const choices = [['start', 'Before'], ['end', 'After'], ['row', 'Own row']];
  const pic = photos[i];
  const slider = (k, label, min, max, value) =>
    `<label class="strip-crop">${label}<input type="range" min="${min}" max="${max}" step="0.05" value="${pic[k] ?? value}" data-crop="${k}"></label>`;
  return `<div class="shead"><h2>Pictures in empty squares</h2></div>` +
    `<p>Choose before or after the dates. Pictures can switch ends to leave room for names.</p>` +
    `<div class="seg">${choices.map(([k, label]) => `<button class="btn" data-a="stripat" data-v="${k}" aria-pressed="${at === k}">${label}</button>`).join('')}</div>` +
    (actual && actual !== at ? `<p>They fit ${actual === 'end' ? 'after the last day' : 'before the 1st'} this month.</p>` : '') +
    (visible < n ? `<div class="strip-alert" role="status">${number(n - visible)} marked below won’t print. ${at === 'row' ? 'Move any photos or words covering the bottom row.' : 'Try Own row, or move the pictures you want to the front.'}</div>` : '') +
    (n ? `<div class="strip-picks">${photos.map((p, j) => `<button class="btn" data-a="strip" data-v="${j}" aria-label="Picture ${j + 1}${j >= visible ? ', off page' : ''}" aria-pressed="${j === i}" style="background-image:url('${tsrc(p.img)}')">${j >= visible ? '<span>Off page</span>' : ''}</button>`).join('')}</div>` : '') +
    (n < STRIP_LIMIT ? '<button class="btn main wide" data-a="stripadd">Choose pictures</button>' : '') +
    (loose.length ? `<button data-a="stripuse" class="btn wide">Move ${number(loose.length)} already here into the strip</button>` : '') +
    (pic ? `<div class="sublbl">Picture ${i + 1} of ${n}</div>` +
      `<div class="seg"><button class="btn" data-a="stripmove" data-v="-1" ${i ? '' : 'disabled'}>Move left</button><button class="btn" data-a="stripmove" data-v="1" ${i === n - 1 ? 'disabled' : ''}>Move right</button></div>` +
      (i < visible ? slider('zoom', 'Zoom', 1, 3, 1) + slider('px', 'Left / right', 0, 1, .5) + slider('py', 'Up / down', 0, 1, .5) : '') +
      '<button class="rmlink" data-a="stripdel">Remove this picture from strip</button>' : '');
}

export function selectStrip(i = 0) {
  app.addWhere = false;
  app.sel = { k: 'strip', i };
  app.hooks.render(1);
}

export function stripActions(dialogs) {
  const m = M();
  const i = app.sel?.i;
  const add = (photos, loose = []) => change(() => {
    if (loose.length) m.slots = m.slots.filter(s => !loose.includes(s));
    app.sel = { k: 'strip', i: m.strip?.length || 0 };
    m.strip = [...(m.strip || []), ...photos];
  });
  return {
    strip: ({ v }) => selectStrip(+v || 0),
    overlap: ({ v }) => { app.sel = { k: 'slot', i: +v }; app.hooks.render(); },
    stripat: ({ v }) => change(() => { m.stripAt = v; }),
    stripadd: () => dialogs.openLib(ids => add(ids.map(slotPicture)), 3000, false, null, { multi: STRIP_LIMIT - (m.strip?.length || 0) }),
    stripuse: () => {
      const loose = candidates(m);
      add(loose.map(({ img, zoom, px, py }) => ({ img, zoom, px, py })), loose);
    },
    stripdel: () => change(() => {
      m.strip.splice(i, 1);
      app.sel.i = Math.max(0, Math.min(i, m.strip.length - 1));
      if (!m.strip.length) { delete m.strip; delete m.stripAt; }
    }),
    stripmove: ({ v }) => change(() => {
      const j = i + Number(v);
      [m.strip[i], m.strip[j]] = [m.strip[j], m.strip[i]];
      app.sel.i = j;
    })
  };
}
