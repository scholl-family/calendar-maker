import { $, FREE, MN, esc, nextYear, uid } from '../core/util.js';
import { FONTS, FRAMES, SWATCH, fade2 } from '../core/palettes.js';
import { bgPrev, framePrev, ui } from '../core/icons.js';
import { app, CW, GS, M, PAGES, STN, curText, isDone, lay, pageState, pal, shp, sig } from '../state/store.js';
import { applyTLayout, dedMonth } from '../state/model.js';
import { change, snap } from '../state/history.js';
import { makeBackup, save } from '../state/persistence.js';
import { getFeatureActions, getFeatures } from '../features/registry.js';
import { setPanel } from './panels.js';
import { dpPos, focusText } from './interact.js';

const D = (k, title, body, force, ic) =>
  `<details class="grp" data-g="${k}"${app.openSec.has(k) || force ? ' open' : ''}>` +
  `<summary><span class="sl">${ic ? ui(ic, 18) : ''}${title}</span></summary><div class="gb">${body}</div></details>`;

const alignSeg = (act, cur) =>
  `<div class="seg" role="group" aria-label="Alignment">` +
  [['left', 'alignL', 'Align left'], ['center', 'alignC', 'Align center'], ['right', 'alignR', 'Align right']]
    .map(([v, ic, lb]) => `<button class="btn${cur === v ? ' on' : ''}" data-a="${act}" data-v="${v}" aria-label="${lb}" title="${lb}">${ui(ic, 18)}</button>`)
    .join('') +
  `</div>`;

const sideCloseBtn =
  `<button class="sclose" data-a="sideclose" title="Hide tools panel" aria-label="Hide tools panel">${ui('close', 18)}</button>`;

export function renderSide() {
  const S = app.S;
  const m = M();
  const side = $('#side');
  const p = pal(m);
  let h = '';
  const tx = curText();

  if (app.sel && document.body.classList.contains('side-shut')) setPanel('side', true);

  if (tx) {
    h =
      `<div class="shead"><button class="back" data-a="done">${ui('check', 18)}Done</button><h2>${ui('text', 18)}Words</h2>${sideCloseBtn}</div>` +
      `<p>Type on the page, or drag the blue Move tab.</p>` +
      `<div class="seg"><button class="btn" data-a="tsmall" title="Smaller text">A− Smaller</button><button class="btn" data-a="tbig" title="Bigger text">A+ Bigger</button></div>` +
      D('font', 'Font style',
        `<div class="fonts">${Object.entries(FONTS).map(([k, v]) => `<button class="btn${tx.font === k ? ' on' : ''}" data-a="tfont" data-v="${k}" style="font-family:${v[1]};font-size:19px;font-weight:${['script', 'fun', 'lobster', 'sketch'].includes(k) ? 400 : 700}">${v[0]}</button>`).join('')}</div>`,
        false, 'text'
      ) +
      D('color', 'Color & outline',
        `<div class="sw">${SWATCH.map((c) => `<button data-a="tcolor" data-v="${c}" style="background:${c}" aria-label="Color ${c}" aria-pressed="${tx.color === c}"></button>`).join('')}</div>` +
        `<div class="cpchip"><label for="tcp">Custom color</label><input type="color" id="tcp" value="${tx.color}"></div>` +
        `<div class="sublbl">Box behind words</div>` +
        `<div class="grid2 ctr">${[['', 'None', 'transparent'], ['rgba(255,255,255,.85)', 'White', '#ffffff'], ['main', 'Main color', p.fr], ['rgba(0,0,0,.45)', 'Dark', '#333333']].map(([v, l, c]) => {
          const on = v === 'main' ? tx.bg === p.fr : (tx.bg || '') === v;
          return `<button class="btn${on ? ' on' : ''}" data-a="tbg" data-v="${v}"><i class="chipdot" style="background:${c}"></i>${l}</button>`;
        }).join('')}</div>` +
        `<div class="sublbl">Letter outline</div>` +
        `<div class="grid2 ctr">${[['', 'None', 'transparent'], ['#ffffff', 'White', '#ffffff'], ['#000000', 'Black', '#000000'], ['main', 'Main color', p.fr]].map(([v, l, c]) => {
          const on = v === 'main' ? tx.outline === p.fr : (tx.outline || '') === v;
          return `<button class="btn${on ? ' on' : ''}" data-a="toutline" data-v="${v}"><i class="chipdot" style="background:${c}"></i>${l}</button>`;
        }).join('')}</div>` +
        `<button class="btn wide${tx.shadow ? ' on' : ''}" data-a="tshadow">${tx.shadow ? ui('check', 17) + 'Shadow on' : 'Add shadow'}</button>`,
        !!tx.outline, 'palette'
      ) +
      D('pos', 'Position & tilt',
        `<div class="sublbl">Alignment</div>${alignSeg('talign', tx.align || 'center')}` +
        `<div class="sublbl">Tilt</div>` +
        `<div class="seg"><button class="btn" data-a="trot" data-v="-5" aria-label="Tilt left" title="Tilt left">${ui('rotL', 18)}</button><button class="btn" data-a="trot" data-v="0" title="Make straight">Straight</button><button class="btn" data-a="trot" data-v="5" aria-label="Tilt right" title="Tilt right">${ui('rotR', 18)}</button></div>` +
        `<div class="sublbl">Nudge</div>` +
        `<div class="icbar"><button class="btn" data-a="mv" data-v="-10,0" aria-label="Left" title="Nudge left">◀</button><button class="btn" data-a="mv" data-v="0,-10" aria-label="Up" title="Nudge up">▲</button><button class="btn" data-a="mv" data-v="0,10" aria-label="Down" title="Nudge down">▼</button><button class="btn" data-a="mv" data-v="10,0" aria-label="Right" title="Nudge right">▶</button></div>` +
        `<button class="btn wide" data-a="tcenter">${ui('alignC', 18)}Center ${tx.on === 'bot' ? 'on collage' : 'on page'}</button>` +
        `<div class="grid2"><button class="btn" data-a="tcopy">${ui('copy', 18)}Copy</button><button class="btn${tx.lock ? ' on' : ''}" data-a="tlock">${ui(tx.lock ? 'unlock' : 'lock', 18)}${tx.lock ? 'Unlock' : 'Lock'}</button></div>`,
        false, 'move'
      ) +
      D('special', 'Special styles',
        `<div class="grid2"><button class="btn${tx.bubble ? ' on' : ''}" data-a="tbub">${ui('bubble', 18)}Bubble</button><button class="btn${tx.vert ? ' on' : ''}" data-a="tvert">${ui('text', 18)}${tx.vert ? 'Horizontal' : 'Vertical'}</button></div>` +
        (tx.vert
          ? `<label for="tvtext">Edit words</label><input type="text" id="tvtext" value="${esc(tx.text)}">`
          : `<div class="sublbl">Line width</div><div class="seg"><button class="btn" data-a="twid" data-v="-1">Narrower</button><button class="btn" data-a="twid" data-v="1">Wider</button>${tx.w ? '<button class="btn" data-a="twid" data-v="0">Auto</button>' : ''}</div>`) +
        (tx.bg && !tx.bubble ? `<div class="sublbl">Box corners</div><div class="seg"><button class="btn${!tx.sq ? ' on' : ''}" data-a="tsq" data-v="0">Rounded</button><button class="btn${tx.sq ? ' on' : ''}" data-a="tsq" data-v="1">Square</button></div>` : ''),
        false, 'spark'
      ) +
      `<div class="grid2"><button class="btn danger-soft" data-a="tdel">${ui('trash', 18)}Delete</button><button class="btn main" data-a="done">${ui('check', 18)}Done</button></div>`;
  } else if (app.sel && app.sel.k === 'dp') {
    const isP = app.sel.key.startsWith('p:');
    h =
      `<div class="shead"><button class="back" data-a="done">${ui('check', 18)}Done</button><h2>${ui('photo', 18)}${MN(S.cur)} ${isP ? app.sel.key.split(':')[1] : ''}</h2>${sideCloseBtn}</div>` +
      `<p>Drag to move. Drag the blue corner dot to resize.</p>` +
      `<div class="seg"><button class="btn" data-a="dsmall">${ui('zoomOut', 18)}Smaller</button><button class="btn" data-a="dbig">${ui('zoomIn', 18)}Bigger</button></div>` +
      `<button class="btn wide" data-a="dreset">${ui('reset', 18)}Reset position</button>` +
      (isP
        ? `<button class="btn danger-soft wide" data-a="ddel">${ui('trash', 18)}Remove photo</button>`
        : `<p class="note">This birthday photo comes from Important dates.</p><button class="btn wide" data-a="family">${ui('list', 18)}Important dates</button>`) +
      `<button class="btn main wide" data-a="done">${ui('check', 18)}Done</button>`;
  } else if (app.sel && app.sel.k === 'top') {
    h =
      `<div class="shead"><button class="back" data-a="done">${ui('check', 18)}Done</button><h2>${ui('photo', 18)}Big picture</h2>${sideCloseBtn}</div>` +
      `<button class="btn main wide" data-a="toppick">${ui('photo', 18)}Change picture</button>` +
      (m.top
        ? `<div class="sublbl">Crop & zoom</div>` +
          `<div class="seg"><button class="btn" data-a="tzout">${ui('zoomOut', 18)}Zoom out</button><button class="btn" data-a="tzin">${ui('zoomIn', 18)}Zoom in</button></div>` +
          `<button class="btn wide${app.cropMode ? ' main' : ''}" data-a="tcrop">${ui('crop', 18)}${app.cropMode ? 'Done sliding photo' : 'Slide photo in frame'}</button>` +
          (app.cropMode ? '<p>Drag directly on the picture to reposition it.</p>' : '') +
          (m.tz || m.tpx != null || m.tpy != null ? `<button class="btn wide" data-a="treset">${ui('reset', 18)}Reset crop</button>` : '') +
          `<button class="btn danger-soft wide" data-a="topdel">${ui('trash', 18)}Remove picture</button>`
        : '') +
      `<p class="note">Tip: You can also drop a photo file straight onto the page.</p>`;
  } else if (app.sel && app.sel.k === 'lists') {
    const lb = m.lbox;
    h =
      `<div class="shead"><button class="back" data-a="done">${ui('check', 18)}Done</button><h2>${ui('list', 18)}Birthday lists</h2>${sideCloseBtn}</div>` +
      `<p>Choose where this month’s lists appear:</p>` +
      `<button class="btn tool${!lb ? ' on' : ''}" data-a="lpos" data-v="auto">${ui('grid', 18)}Empty calendar days (auto)</button>` +
      `<button class="btn tool${lb && lb.x < 34 + CW() ? ' on' : ''}" data-a="lpos" data-v="coll">${ui('layout', 18)}Box on the collage</button>` +
      `<button class="btn tool${lb && lb.x >= 34 + CW() ? ' on' : ''}" data-a="lpos" data-v="free">${ui('move', 18)}Floating box (move anywhere)</button>` +
      (lb
        ? `<div class="sublbl">Text size & width</div>` +
          `<div class="seg"><button class="btn" data-a="lsize" data-v="-1.5">A−</button><button class="btn" data-a="lsize" data-v="1.5">A+</button><button class="btn" data-a="lwid" data-v="-30">Narrow</button><button class="btn" data-a="lwid" data-v="30">Wide</button></div>` +
          `<div class="sublbl">Box background</div>` +
          `<div class="seg">${[['', 'None'], ['rgba(255,255,255,.92)', 'White'], ['main', 'Theme']].map(([v, l]) => `<button class="btn${(v === 'main' ? lb.bg === p.soft : (lb.bg || '') === v) ? ' on' : ''}" data-a="lbg" data-v="${v}">${l}</button>`).join('')}</div>`
        : '<p class="note">Months with no empty days get an extra row, or move the list onto the collage.</p>') +
      `<button class="btn wide" data-a="family">${ui('list', 18)}Edit names & dates</button>` +
      `<button class="btn main wide" data-a="done">${ui('check', 18)}Done</button>`;
  } else if (app.sel && app.sel.k === 'slot' && m.slots[app.sel.i]) {
    const s = m.slots[app.sel.i];
    const hasCap = !!(s.cap || '').trim();
    h =
      `<div class="shead"><button class="back" data-a="done">${ui('check', 18)}Done</button><h2>${ui('photo', 18)}Photo</h2>${sideCloseBtn}</div>` +
      `<button class="btn main wide" data-a="spick">${ui('photo', 18)}${s.img ? 'Change photo' : 'Choose a photo'}</button>` +
      `<label for="scap">Caption on photo</label><input type="text" id="scap" value="${esc(s.cap)}" placeholder="e.g. June 2025">` +
      (s.img
        ? D('capfmt', 'Caption style',
            `<div class="seg"><button class="btn${s.capPos !== 'bottom' ? ' on' : ''}" data-a="scappos" data-v="top">${ui('topBar', 17)}Top</button><button class="btn${s.capPos === 'bottom' ? ' on' : ''}" data-a="scappos" data-v="bottom">${ui('botBar', 17)}Bottom</button></div>` +
            `<div class="seg">${[['', 'No box'], ['#ffffff', 'White'], ['main', 'Color']].map(([v, l]) => `<button class="btn${(v === 'main' ? s.capBg === p.fr : (s.capBg || '') === v) ? ' on' : ''}" data-a="scapbg" data-v="${v}">${l}</button>`).join('')}</div>` +
            `<div class="seg"><button class="btn" data-a="scapsz" data-v="-2">A−</button><button class="btn" data-a="scapsz" data-v="2">A+</button></div>` +
            alignSeg('scapal', s.capAl || 'center') +
            `<div class="sw">${['#ffffff', '#222222', '#c2183a', '#2f6b3c', '#1f4e8c', '#f2c230'].map((c) => `<button data-a="scapcol" data-v="${c}" style="background:${c}" aria-label="Words color ${c}" aria-pressed="${(s.capCol || '') === c}"></button>`).join('')}</div>`,
            hasCap, 'text'
          )
        : '') +
      (s.img
        ? D('shape', 'Size & shape',
            `<div class="seg"><button class="btn" data-a="ssmall">${ui('zoomOut', 18)}Smaller</button><button class="btn" data-a="sbig">${ui('zoomIn', 18)}Bigger</button></div>` +
            (FREE(S.cur) || s.tl ? `<button class="btn wide" data-a="sfill">${s.tl ? 'Fill spot again' : 'Fill whole page'}</button>` : '') +
            `<div class="tiles3">${[
              ['rect', 'Square', '<rect x="3" y="5" width="18" height="14"/>'],
              ['rounded', 'Rounded', '<rect x="3" y="5" width="18" height="14" rx="4"/>'],
              ['oval', 'Oval', '<ellipse cx="12" cy="12" rx="9" ry="8"/>'],
              ['arch', 'Arch', '<path d="M4 21V11a8 8 0 0 1 16 0v10Z"/>'],
              ['heart', 'Heart', '<path d="M12 21S3 15 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 6-9 12-9 12Z"/>'],
              ['star', 'Star', '<path d="m12 2 3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9Z"/>']
            ].map(([k, l, d]) => `<button class="btn tile${shp(s) === k ? ' on' : ''}" data-a="sshape" data-v="${k}"><svg viewBox="0 0 24 24" fill="currentColor" stroke="none">${d}</svg>${l}</button>`).join('')}</div>` +
            `<button class="btn wide${!s.nob ? ' on' : ''}" data-a="sbord">${s.nob ? 'Add white border' : 'White border on'}</button>`,
            false, 'frame'
          )
        : `<div class="seg"><button class="btn" data-a="ssmall">Smaller</button><button class="btn" data-a="sbig">Bigger</button></div>` +
          (FREE(S.cur) || s.tl ? `<button class="btn wide" data-a="sfill">${s.tl ? 'Fill spot again' : 'Fill whole page'}</button>` : '')) +
      (s.img
        ? D('crop', 'Crop & zoom',
            `<div class="seg"><button class="btn" data-a="szout">${ui('zoomOut', 18)}Zoom out</button><button class="btn" data-a="szin">${ui('zoomIn', 18)}Zoom in</button></div>` +
            `<button class="btn wide${app.cropMode ? ' main' : ''}" data-a="scrop">${ui('crop', 18)}${app.cropMode ? 'Done sliding photo' : 'Slide photo in frame'}</button>` +
            (app.cropMode ? '<p>Drag directly on the photo to slide it inside its frame.</p>' : ''),
            app.cropMode, 'crop'
          )
        : '') +
      D('arr', 'Arrange',
        `<div class="grid2"><button class="btn" data-a="sfront">${ui('front', 18)}Front</button><button class="btn" data-a="sback">${ui('back', 18)}Back</button><button class="btn" data-a="scopy">${ui('copy', 18)}Copy</button><button class="btn${s.lock ? ' on' : ''}" data-a="slock">${ui(s.lock ? 'unlock' : 'lock', 18)}${s.lock ? 'Unlock' : 'Lock'}</button></div>`,
        false, 'layout'
      ) +
      `<div class="grid2"><button class="btn danger-soft" data-a="sdel">${ui('trash', 18)}Remove</button><button class="btn main" data-a="done">${ui('check', 18)}Done</button></div>`;
  } else {
    const featureSide = getFeatures().map((f) => (f.renderSide ? f.renderSide(m, app.sel) : '')).join('');
    const moreSec = D('more', 'More options',
      `<button class="btn tool" data-a="family">${ui('list', 18)}Important dates</button>` +
      `<button class="btn tool" data-a="newyear">${ui('cal', 18)}Start ${S.year + 1} calendar</button>` +
      `<div class="grid2"><button class="btn" data-a="backup">${ui('save', 18)}Backup</button><button class="btn" data-a="restore">${ui('folder', 18)}Restore</button></div>` +
      `<button class="btn danger-soft wide" data-a="reset">${ui('reset', 18)}Start ${FREE(S.cur) ? MN(S.cur).toLowerCase() : 'this month'} over</button>`,
      false, 'sliders'
    );

    if (FREE(S.cur)) {
      const bg = m.bg || 'none';
      h =
        `<div class="hint">${ui('spark', 18)}<span>Click anything on the page to edit it.</span></div>` +
        `<section><div class="stitle">Add</div>` +
        `<div class="tiles"><button class="btn tile" data-a="addpic">${ui('photo', 24)}Picture</button><button class="btn tile" data-a="addtop">${ui('text', 24)}Words</button></div>` +
        (m.slots.some((x) => !x.img) ? `<button class="btn tool" data-a="fill">${ui('fill', 19)}Fill empty photo spots</button>` : '') +
        (S.cur === 14 ? `<p class="note">Leave blank to handwrite later, type here, or drop a photo of your letter and tap “Fill whole page”.</p>` : '') +
        `</section>` +
        `<section><div class="stitle">Background</div>` +
        `<div class="tiles">${[['none', 'Plain'], ['frame', 'Border'], ['stripes', 'Striped'], ['full', 'Full color']].map(([k, l]) => `<button class="btn tile prev${bg === k ? ' on' : ''}" data-a="bgset" data-v="${k}">${bgPrev(k, p)}${l}</button>`).join('')}</div>` +
        `<div class="cprow"><div class="cpchip"><label for="mc">Main</label><input type="color" id="mc" value="${p.fr}"></div><div class="cpchip"><label for="pc">Paper</label><input type="color" id="pc" value="${p.paper || '#ffffff'}"></div></div></section>` +
        (S.cur !== 12 ? `<section><div class="stitle">Dedication page</div><button class="btn tool" data-a="dedtog">${ui(S.ded ? 'trash' : 'text', 18)}${S.ded ? 'Remove dedication page' : 'Add dedication page'}</button></section>` : '') +
        featureSide +
        moreSec;
    } else {
      const showTop = app.PV !== 'bot';
      const showBot = app.PV !== 'top';
      h =
        `<div class="hint">${ui('spark', 18)}<span>Click any item to edit, or drop photos onto the page.</span></div>` +
        `<section><div class="stitle">Add</div><div class="tiles">` +
        (showTop ? `<button class="btn tile" data-a="addtop" title="Add words on the big picture">${ui('text', 23)}Top words</button>` : '') +
        (showBot ? `<button class="btn tile" data-a="addbot" title="Add words on the collage">${ui('text', 23)}Collage words</button>` : '') +
        (showTop ? `<button class="btn tile" data-a="addinset" title="Add a small photo on the big picture">${ui('inset', 23)}Inset photo</button>` : '') +
        (showBot ? `<button class="btn tile" data-a="addslot" title="Add a photo to the collage">${ui('photo', 23)}Collage photo</button>` : '') +
        (showBot ? `<button class="btn tile" data-a="addpage" title="Add a photo anywhere on the calendar page">${ui('photo', 23)}Page photo</button>` : '') +
        (showBot && m.slots.some((x) => !x.img) ? `<button class="btn tile" data-a="fill" title="Fill empty photo spots">${ui('fill', 23)}Fill empty</button>` : '') +
        `</div></section>` +
        `<section><div class="stitle">Layout</div><div class="tiles">` +
        (showTop ? `<button class="btn tile" data-a="tlayout" title="Big picture arrangement">${ui('frame', 23)}Top layout</button>` : '') +
        (showBot ? `<button class="btn tile" data-a="layout" title="Collage arrangement">${ui('layout', 23)}Collage</button>` : '') +
        (showBot ? `<button class="btn tile" data-a="lists" title="Where the birthday lists go">${ui('list', 23)}Birthday lists</button>` : '') +
        `</div></section>` +
        (showTop
          ? `<section><div class="stitle">Big picture frame</div>` +
            `<div class="tiles3">${FRAMES.map(([k, l]) => `<button class="btn tile prev${(m.frame || 'plain') === k ? ' on' : ''}" data-a="frame" data-v="${k}" title="${l}">${framePrev(k, m, p)}${l.split(' ')[0]}</button>`).join('')}</div>` +
            (m.frame === 'fade' ? `<div class="cpchip"><label for="fc2">Second color</label><input type="color" id="fc2" value="${fade2(m, p)}"></div>` : '') +
            `<div class="sublbl">Caption alignment</div>${alignSeg('capal', m.capAlign || 'center')}</section>`
          : '') +
        `<section><div class="stitle">Colors</div>` +
        `<div class="cprow"><div class="cpchip"><label for="mc">Main</label><input type="color" id="mc" value="${p.fr}"></div><div class="cpchip"><label for="pc">Paper</label><input type="color" id="pc" value="${p.paper || '#ffffff'}"></div></div>` +
        `<button class="btn tool" data-a="colors">${ui('palette', 19)}Themes & all colors</button></section>` +
        (showBot
          ? D('mtitle', 'Month banner',
              `<div class="fonts">${['friendly', 'comic', 'classic', 'elegant', 'tall', 'slab', 'rye', 'lobster'].map((k) => `<button class="btn${(m.tfont || 'friendly') === k ? ' on' : ''}" data-a="tfontm" data-v="${k}" style="font-family:${FONTS[k][1]}">${MN(S.cur)}</button>`).join('')}</div>` +
              `<div class="sublbl">Letter color</div><div class="seg">${[['', 'White'], ['main', 'Main'], ['#2a2a2a', 'Dark']].map(([v, l]) => `<button class="btn${(v === 'main' ? m.tcol === p.ac : (m.tcol || '') === v) ? ' on' : ''}" data-a="tcolm" data-v="${v}">${l}</button>`).join('')}</div>`,
              false, 'text'
            ) +
            D('gridset', 'Calendar squares',
              `<div class="sublbl">Day numbers</div><div class="seg">${[['s', 'Small'], ['m', 'Normal'], ['l', 'Large']].map(([k, l]) => `<button class="btn${(GS().num || 'm') === k ? ' on' : ''}" data-a="gset" data-v="num:${k}">${l}</button>`).join('')}</div>` +
              `<div class="sublbl">Calendar width</div><div class="seg">${[['n', 'Less'], ['m', 'Normal'], ['w', 'More']].map(([k, l]) => `<button class="btn${(GS().wide || 'm') === k ? ' on' : ''}" data-a="gset" data-v="wide:${k}">${l}</button>`).join('')}</div>` +
              `<div class="sublbl">Grid lines</div><div class="seg">${[['gray', 'Gray'], ['main', 'Main color']].map(([k, l]) => `<button class="btn${(GS().line || 'gray') === k ? ' on' : ''}" data-a="gset" data-v="line:${k}">${l}</button>`).join('')}</div>` +
              `<div class="sublbl">Square paper</div><div class="seg">${[['white', 'White'], ['ivory', 'Ivory'], ['tint', 'Tinted']].map(([k, l]) => `<button class="btn${(GS().paper || 'white') === k ? ' on' : ''}" data-a="gset" data-v="paper:${k}">${l}</button>`).join('')}</div>` +
              `<div class="sublbl">Birthday faces</div><div class="seg">${[['s', 'Small'], ['m', 'Normal'], ['l', 'Large']].map(([k, l]) => `<button class="btn${(GS().face || 'm') === k ? ' on' : ''}" data-a="gset" data-v="face:${k}">${l}</button>`).join('')}</div>`,
              false, 'grid'
            )
          : '') +
        featureSide +
        moreSec;
    }
  }

  if (!app.sel) {
    const st = pageState(S.cur);
    h =
      `<div class="shead"><div class="fin ${st}" style="flex:1"><div class="fst">` +
      (isDone(m)
        ? `<b>${ui('check', 17)}Finished</b>`
        : `<b>${STN[st]}</b>${m.done && !isDone(m) ? '<span style="font-size:12.5px;color:#7a5600">Changed since finished</span>' : ''}`) +
      `</div>${isDone(m) ? `<button class="btn" data-a="unfin">Undo</button>` : `<button class="btn${st === 'ready' ? ' main' : ''}" data-a="fin">${ui('check', 16)}Finish</button>`}</div>${sideCloseBtn}</div>` +
      h;
  }

  if (S.demo && !app.sel) {
    h =
      `<div class="demo"><b>This is an example calendar.</b><span>When you're ready, start your own and the example names and pictures go away.</span>` +
      `<button class="btn main wide" data-a="mine">Start my own calendar</button></div>` +
      h;
  }

  if (app.hooks.inOv()) {
    const c = (k) => PAGES().filter((i) => pageState(i) === k).length;
    h =
      `<div class="shead"><h2>${ui('pages', 18)}All pages</h2>${sideCloseBtn}</div>` +
      `<p>Click any page to work on it.</p>` +
      ['done', 'ready', 'part', 'empty'].map((k) => `<div style="display:flex;justify-content:space-between;align-items:center;font-size:16px"><span class="stt st-${k}">${STN[k]}</span><b>${c(k)}</b></div>`).join('') +
      `<button class="btn main wide" data-a="print">Make PDF to print</button>` +
      `<button class="btn wide" data-a="ovback">Back to ${MN(S.cur)}</button>`;
  }

  const open = document.body.classList.contains('toolsopen') || !!app.sel || app.hooks.inOv();
  side.classList.toggle('shut', !open);
  side.innerHTML = `<button class="btn wide ttog" data-a="ttog">${open ? 'Hide the tools' : 'Show the tools'}</button>` + h;

  // Bind live input controls inside sidebar
  const tcp = $('#tcp');
  if (tcp) {
    tcp.addEventListener('focus', () => snap(), { once: true });
    tcp.addEventListener('input', (e) => {
      tx.color = e.target.value;
      save();
      app.skipSide = true;
      app.hooks.render(1);
      app.skipSide = false;
    });
  }
  const tv = $('#tvtext');
  const tx2 = curText();
  if (tv && tx2) {
    let sn = false;
    tv.addEventListener('input', (e) => {
      if (!sn) { snap(); sn = true; }
      tx2.text = e.target.value;
      save();
      app.skipSide = true;
      app.hooks.render(1);
      app.skipSide = false;
    });
  }
  const f2 = $('#fc2');
  if (f2) {
    let sn = false;
    f2.addEventListener('input', (e) => {
      if (!sn) { snap(); sn = true; }
      m.fr2 = e.target.value;
      save();
      app.skipSide = true;
      app.hooks.render(1);
      app.skipSide = false;
    });
  }
  [['#mc', 'fr'], ['#pc', 'paper']].forEach(([q, k]) => {
    const el = $(q);
    if (!el) return;
    let sn = false;
    el.addEventListener('input', (e) => {
      if (!sn) { snap(); sn = true; }
      const P = pal(m);
      m.custom = { ...P, name: 'My colors', [k]: e.target.value };
      if (k === 'fr' && P.soft === P.fr) m.custom.soft = e.target.value;
      save();
      app.skipSide = true;
      app.hooks.render(1);
      app.skipSide = false;
    });
    el.addEventListener('change', () => renderSide());
  });
  const sc = $('#scap');
  if (sc) {
    let snapped = false;
    sc.addEventListener('input', (e) => {
      if (!snapped) { snap(); snapped = true; }
      m.slots[app.sel.i].cap = e.target.value;
      save();
      const el = document.querySelector(`.slot[data-s="${app.sel.i}"]`);
      let bb = el.querySelector('b');
      if (!bb) { bb = document.createElement('b'); el.prepend(bb); }
      (bb.querySelector('span') || bb).textContent = e.target.value;
      const cf = side.querySelector('[data-g="capfmt"]');
      if (cf && e.target.value.trim()) cf.open = true;
    });
  }
}

export function bindSide(dialogs) {
  const side = $('#side');
  side.addEventListener('toggle', (e) => {
    const d = e.target;
    if (d && d.dataset && d.dataset.g) {
      if (d.open) app.openSec.add(d.dataset.g);
      else app.openSec.delete(d.dataset.g);
    }
  }, true);

  side.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    const v = b.dataset.v;
    const S = app.S;
    const m = M();
    const tx = curText();
    const s = app.sel && app.sel.k === 'slot' ? m.slots[app.sel.i] : null;
    const box = $('#box');

    const A = {
      done: () => { app.sel = null; app.cropMode = false; app.hooks.render(); },
      sideclose: () => { setPanel('side', false); },
      tbig: () => change(() => { tx.size = Math.min(160, Math.round(tx.size * 1.15)); }),
      tsmall: () => change(() => { tx.size = Math.max(10, Math.round(tx.size / 1.15)); }),
      tfont: () => change(() => { tx.font = v; }),
      trot: () => change(() => { tx.rot = v === '0' ? 0 : (tx.rot || 0) + (+v); }),
      talign: () => change(() => { tx.align = v; }),
      tbg: () => change(() => { tx.bg = v === 'main' ? pal(m).fr : v; }),
      sbord: () => change(() => { s.nob = !s.nob; }),
      bgset: () => change(() => { m.bg = v; }),
      backup: () => makeBackup(),
      newyear: () => dialogs.openNewYear(),
      mine: () => {
        app.hooks.openDlg(
          `<h3>Start your own calendar?</h3>` +
          `<p style="margin:0">This clears the example. The pictures you added yourself stay in My pictures.</p>` +
          `<button class="btn main wide" data-x="ok">Yes, start my own ${nextYear()} calendar</button>` +
          `<button class="btn wide" data-x="close">Not yet</button>`
        );
        box.onclick = (ev) => {
          const btn = ev.target.closest('[data-x]');
          if (!btn) return;
          app.hooks.closeDlg();
          if (btn.dataset.x === 'ok') dialogs.startMine();
        };
      },
      restore: () => { const f = $('#bfile'); f.value = ''; f.click(); },
      addpic: () => change(() => {
        m.slots.push({ on: 'top', img: null, cap: '', x: 400, y: 250, w: 300, h: 240, shape: 'rect' });
        app.sel = { k: 'slot', i: m.slots.length - 1 };
      }),
      tcolor: () => change(() => { tx.color = v; }),
      tshadow: () => change(() => { tx.shadow = tx.shadow ? 0 : 1; }),
      mv: () => change(() => { const [dx, dy] = v.split(',').map(Number); tx.x += dx; tx.y += dy; }),
      tcenter: () => {
        const el = document.querySelector(`.tbox[data-t="${tx.id}"]`);
        const c = tx.on === 'bot' ? $('#coll') : null;
        if (!el) return;
        const L = c ? c.offsetLeft : 0;
        const W = c ? c.offsetWidth : 1100;
        change(() => { tx.x = Math.max(0, Math.round(L + (W - el.offsetWidth) / 2)); }, 1);
      },
      tdel: () => {
        change(() => { m.texts = m.texts.filter((t) => t !== tx); app.sel = null; });
        app.hooks.toast('Words removed. Press Undo to bring them back.');
      },
      toppick: () => dialogs.pickFile((id) => change(() => { m.top = id; delete m.tz; delete m.tpx; delete m.tpy; })),
      topdel: () => change(() => { m.top = null; delete m.tz; delete m.tpx; delete m.tpy; app.cropMode = false; }),
      tzin: () => change(() => { m.tz = Math.min(5, +((m.tz || 1) * 1.2).toFixed(3)); }),
      tzout: () => change(() => { m.tz = Math.max(1, +((m.tz || 1) / 1.2).toFixed(3)); }),
      tcrop: () => { app.cropMode = !app.cropMode; app.hooks.render(); },
      treset: () => change(() => { delete m.tz; delete m.tpx; delete m.tpy; }),
      fill: () => {
        const n = m.slots.filter((x) => !x.img).length;
        dialogs.openLib((ids) => {
          change(() => {
            let k = 0;
            m.slots.forEach((x) => { if (!x.img && k < ids.length) x.img = ids[k++]; });
          });
          app.hooks.toast(ids.length === 1 ? '1 photo added' : ids.length + ' photos added');
        }, 3000, false, null, { multi: n });
      },
      print: () => $('#pdf').click(),
      ovback: () => { app.hooks.closeOv(); app.hooks.render(); },
      fin: () => { change(() => { m.done = sig(m); }, 1); app.hooks.toast(MN(S.cur) + ' is marked finished'); },
      unfin: () => change(() => { delete m.done; }, 1),
      ttog: () => {
        if (!$('#side').classList.contains('shut')) {
          document.body.classList.remove('toolsopen');
          app.sel = null;
          app.cropMode = false;
        } else {
          document.body.classList.add('toolsopen');
        }
        app.hooks.render();
      },
      spick: () => dialogs.pickFile((id) => change(() => { s.img = id; }), 900),
      sfill: () => change(() => {
        if (s.tl && m.tlay) {
          const i = m.slots.filter((x) => x.tl).indexOf(s);
          applyTLayout(m, m.tlay);
          app.sel = { k: 'slot', i: m.slots.indexOf(m.slots.filter((x) => x.tl)[i]) };
          return;
        }
        const g = m.bg === 'stripes' ? 50 : m.bg === 'frame' ? 44 : 0;
        Object.assign(s, { x: g, y: g, w: 1100 - 2 * g, h: 850 - 2 * g });
        delete s.zoom;
        delete s.px;
        delete s.py;
      }, 1),
      sbig: () => change(() => {
        const F = FREE(S.cur) || lay(s) !== 'coll';
        s.w = Math.min(F ? 1100 : CW(), Math.round(s.w * 1.12));
        s.h = Math.min(F ? 850 : 782, Math.round(s.h * 1.12));
      }),
      ssmall: () => change(() => {
        s.w = Math.max(60, Math.round(s.w / 1.12));
        s.h = Math.max(60, Math.round(s.h / 1.12));
      }),
      sshape: () => change(() => { s.shape = v; delete s.round; }),
      szin: () => change(() => { s.zoom = Math.min(5, +((s.zoom || 1) * 1.2).toFixed(3)); }),
      szout: () => change(() => { s.zoom = Math.max(1, +((s.zoom || 1) / 1.2).toFixed(3)); }),
      scrop: () => { app.cropMode = !app.cropMode; app.hooks.render(); },
      sfront: () => change(() => { m.slots.splice(app.sel.i, 1); m.slots.push(s); app.sel.i = m.slots.length - 1; }),
      sback: () => change(() => { m.slots.splice(app.sel.i, 1); m.slots.unshift(s); app.sel.i = 0; }),
      scopy: () => {
        change(() => {
          const c = JSON.parse(JSON.stringify(s));
          c.x = s.x + 24;
          c.y = s.y + 24;
          delete c.lock;
          m.slots.push(c);
          app.sel = { k: 'slot', i: m.slots.length - 1 };
        });
        app.hooks.toast('Copy made. Drag it where you want it.');
      },
      slock: () => {
        change(() => { s.lock = !s.lock; });
        app.hooks.toast(s.lock ? 'This photo will stay put' : 'You can move this photo again');
      },
      tcopy: () => {
        change(() => {
          const c = JSON.parse(JSON.stringify(tx));
          c.id = uid();
          c.y = Math.min(800, tx.y + 40);
          c.x = tx.x + 20;
          delete c.lock;
          m.texts.push(c);
          app.sel = { k: 'text', id: c.id };
        });
        app.hooks.toast('Copy made. Drag it where you want it.');
      },
      toutline: () => change(() => {
        tx.outline = v === 'main' ? pal(m).fr : v || undefined;
        if (!tx.outline) delete tx.outline;
      }),
      frame: () => change(() => { m.frame = v; if (m.tlay) applyTLayout(m, m.tlay); }, 1),
      capal: () => change(() => { m.capAlign = v; }, 1),
      tfontm: () => change(() => { m.tfont = v; }, 1),
      tcolm: () => change(() => {
        if (v === 'main') m.tcol = pal(m).ac;
        else if (v) m.tcol = v;
        else delete m.tcol;
      }, 1),
      scappos: () => change(() => { s.capPos = v; }, 1),
      scapsz: () => change(() => { s.capSize = Math.max(10, Math.min(40, (s.capSize || 16) + +v)); }, 1),
      scapal: () => change(() => { s.capAl = v; }, 1),
      scapcol: () => change(() => { s.capCol = v; }, 1),
      scapbg: () => change(() => {
        if (v === 'main') s.capBg = pal(m).fr;
        else if (v) s.capBg = v;
        else delete s.capBg;
      }, 1),
      tlock: () => {
        change(() => { tx.lock = !tx.lock; });
        app.hooks.toast(tx.lock ? 'These words will stay put' : 'You can move these words again');
      },
      sdel: () => {
        change(() => { m.slots.splice(app.sel.i, 1); app.sel = null; });
        app.hooks.toast('Photo removed. Press Undo to bring it back.');
      },
      addtop: () => {
        change(() => {
          const fr = FREE(S.cur) && (m.bg || 'none') !== 'full';
          const t = { id: uid(), on: 'top', text: 'Type your words', x: 420, y: 330, size: 44, font: 'friendly', color: fr ? '#333333' : '#ffffff', shadow: fr ? 0 : 1 };
          m.texts.push(t);
          app.sel = { k: 'text', id: t.id };
        });
        focusText();
      },
      addbot: () => {
        change(() => {
          const t = { id: uid(), on: 'bot', text: 'Type here', x: 120, y: 360, size: 34, font: 'friendly', color: '#ffffff', shadow: 1 };
          m.texts.push(t);
          app.sel = { k: 'text', id: t.id };
        });
        focusText();
      },
      addslot: () => change(() => {
        m.slots.push({ img: null, cap: '', x: 140, y: 300, w: 180, h: 150, round: false });
        app.sel = { k: 'slot', i: m.slots.length - 1 };
      }),
      tlayout: () => dialogs.openTLayout(),
      dedtog: () => {
        const on = !S.ded;
        change(() => {
          S.ded = on ? 1 : 0;
          if (on && !S.months[14]) S.months[14] = dedMonth();
          if (on) S.cur = 14;
          else if (S.cur === 14) S.cur = 13;
          app.sel = null;
        });
        app.hooks.toast(on ? 'Dedication page added before the back cover' : 'Dedication page taken out. Your words are kept if you add it again.');
      },
      tbub: () => change(() => {
        tx.bubble = !tx.bubble;
        if (tx.bubble && (tx.color === '#ffffff' || tx.color === '#fff')) tx.color = '#222222';
      }, 1),
      tvert: () => change(() => { tx.vert = !tx.vert; }, 1),
      tsq: () => change(() => { tx.sq = v === '1'; }, 1),
      twid: () => {
        const el = document.querySelector(`.tbox[data-t="${tx.id}"]`);
        const cur = tx.w || (el ? el.offsetWidth : 300);
        change(() => {
          if (v === '0') delete tx.w;
          else tx.w = Math.max(80, Math.min(1000, Math.round(cur * (v > 0 ? 1.15 : .85))));
        }, 1);
      },
      lists: () => { app.sel = { k: 'lists' }; app.hooks.render(); },
      lpos: () => change(() => {
        if (v === 'auto') delete m.lbox;
        else {
          const K = CW();
          m.lbox = v === 'coll'
            ? { x: 34 + Math.round(K * .12), y: 300, w: Math.round(K * .76), size: 15, bg: 'rgba(255,255,255,.92)' }
            : { x: 34 + K + 40, y: 620, w: 250, size: 14, bg: '' };
        }
      }, 1),
      lsize: () => change(() => { m.lbox.size = Math.max(10, Math.min(30, m.lbox.size + +v)); }, 1),
      lwid: () => change(() => { m.lbox.w = Math.max(140, Math.min(700, m.lbox.w + +v)); }, 1),
      lbg: () => change(() => { m.lbox.bg = v === 'main' ? pal(m).soft : v; }, 1),
      gset: () => {
        const [k, val] = v.split(':');
        change(() => {
          const g = GS();
          if (k === 'wide') {
            const r = ({ n: 520, m: 450, w: 390 }[val] || 450) / CW();
            const oc = CW();
            const nx = (x) => Math.round(34 + (x - 34) * r);
            for (const i of Array(12).keys()) {
              const mm = S.months[i];
              if (!mm) continue;
              mm.slots.forEach((x) => { if (lay(x) === 'coll') { x.x = Math.round(x.x * r); x.w = Math.round(x.w * r); } });
              mm.texts.forEach((t) => { if (t.on === 'bot' && t.x < 34 + oc) { t.x = nx(t.x); if (t.w) t.w = Math.round(t.w * r); } });
              if (mm.lbox && mm.lbox.x < 34 + oc) { mm.lbox.x = nx(mm.lbox.x); mm.lbox.w = Math.max(140, Math.round(mm.lbox.w * r)); }
            }
          }
          g[k] = val;
        }, 1);
      },
      addinset: () => dialogs.pickFile((id) => change(() => {
        m.slots.push({ on: 'top', img: id, cap: '', x: 70, y: 62, w: 230, h: 170, shape: 'rect' });
        app.sel = { k: 'slot', i: m.slots.length - 1 };
      })),
      addpage: () => dialogs.pickFile((id) => change(() => {
        const f0 = new Date(S.year, S.cur, 1).getDay();
        m.slots.push({ on: 'page', img: id, cap: '', x: f0 > 1 ? 510 : 830, y: f0 > 1 ? 180 : 690, w: 120, h: 100, shape: 'rect' });
        app.sel = { k: 'slot', i: m.slots.length - 1 };
      })),
      dbig: () => change(() => {
        const el = document.querySelector(`.dp[data-pk="${app.sel.key}"]`);
        const o = dpPos(app.sel.key, el);
        o.w = Math.min(110, Math.round(o.w * 1.2));
        o.h = Math.min(130, Math.round(o.h * 1.2));
      }),
      dsmall: () => change(() => {
        const el = document.querySelector(`.dp[data-pk="${app.sel.key}"]`);
        const o = dpPos(app.sel.key, el);
        o.w = Math.max(14, Math.round(o.w / 1.2));
        o.h = Math.max(14, Math.round(o.h / 1.2));
      }),
      dreset: () => change(() => {
        const arr = app.sel.key.split(':');
        if (arr[0] === 'f') delete m.fpos[arr[1]];
        else { const o = m.days[arr[1]][+arr[2]]; delete o.x; delete o.y; delete o.w; delete o.h; }
      }),
      ddel: () => {
        change(() => { const arr = app.sel.key.split(':'); m.days[arr[1]].splice(+arr[2], 1); app.sel = null; });
        app.hooks.toast('Photo removed. Press Undo to bring it back.');
      },
      layout: () => dialogs.openLayout(),
      colors: () => dialogs.openColors(),
      family: () => dialogs.openFamily(),
      reset: () => dialogs.openReset(),
      ...getFeatureActions()
    };

    if (A[a]) A[a]({ v, m, tx, s, b });
  });
}
