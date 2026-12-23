import { $, esc } from '../core/util.js';
import { LESSONS, LESSON_ROOT, examplePhoto, lessonFile, markWatched, watched } from '../core/lessons.js';
import { tips } from '../core/tips.js';
import { app } from '../state/store.js';
import { isBennett } from '../state/example.js';
import { ENVELOPE, closeDlg, openBennett, openDedication, openDlg } from './dialogs.js';

// Matches the app's own layout switch: months across the top, tools under the page.
const narrow = () => matchMedia('(max-width: 1024px)').matches;
const touch = () => matchMedia('(pointer: coarse)').matches;
const st = { tab: 'tips', topic: 0, open: -1, scroll: 0 };
const portrait = `<img class="hb-jb" src="${new URL('june-and-ben.jpg', LESSON_ROOT).href}" alt="">`;

// What My calendars shows: 'lessons' and 'examples' are on unless switched off here.
export const shows = k => { try { return localStorage.getItem('calmaker-' + k) !== 'off'; } catch (e) { return true; } };
const setShows = (k, on) => { try { if (on) localStorage.removeItem('calmaker-' + k); else localStorage.setItem('calmaker-' + k, 'off'); } catch (e) {} };
const SHOWS = [['lessons', 'Video lessons'], ['examples', 'Examples']];
const showRow = () => `<div class="hb-show">${SHOWS.map(([k, name]) =>
  `<button class="hb-sw" role="switch" data-show="${k}" aria-checked="${shows(k)}"><span class="sw" aria-hidden="true"><i></i></span>${name}</button>`).join('')}</div>`;

function tipsHTML() {
  const all = tips(narrow(), touch());
  const [name, , color, items] = all[st.topic];
  const list = all.map(([g, p, c], i) =>
    `<button class="hb-tp" data-topic="${i}" style="--tc:${c}" aria-current="${i === st.topic}"><img src="${examplePhoto(p)}" alt="">${g}</button>`).join('');
  return `<nav class="hb-topics" aria-label="Topics">${list}</nav>` +
    `<section class="hb-qs" style="--tc:${color}"><h4 class="hb-qh"><img src="${examplePhoto(all[st.topic][1])}" alt="">${name}</h4>` +
    items.map(([q, a, n], i) => {
      const l = n && LESSONS[n - 1];
      const watch = l && l.ready && shows('lessons') ? `<button class="hb-watch" data-lesson="${l.id}"><span>▶</span>Watch it in lesson ${n}</button>` : '';
      const body = (Array.isArray(a) ? a : [a]).map(x => (Array.isArray(x) ? `<ol>${x.map(li => `<li>${li}</li>`).join('')}</ol>` : `<p>${x}</p>`)).join('');
      return `<details data-q="${i}"${i === st.open ? ' open' : ''}><summary>${q}</summary><div class="hb-ans">${body}${watch}</div></details>`;
    }).join('') + '</section>';
}

function lessonsHTML() {
  const seen = watched();
  const ready = LESSONS.map((l, i) => ({ ...l, n: i + 1 })).filter(l => l.ready);
  const soon = LESSONS.map((l, i) => ({ ...l, n: i + 1 })).filter(l => !l.ready);
  return ready.map((l, i) => {
    const done = seen.has(l.id);
    return `<button class="hb-start" data-lesson="${l.id}"><span class="hb-pic"><img src="${lessonFile(l.id, 'poster.jpg')}" alt=""><span class="hb-pl">▶</span></span>` +
      `<span><small>${i === 0 && !done ? 'Start here · ' : ''}Lesson ${l.n}</small><b>${esc(l.where)}</b><i>${esc(l.title)}</i>` +
      `<span class="hb-go">▶ ${done ? 'Watch again' : 'Watch'} · ${l.len}</span>${done ? '<span class="hb-done">✓ Watched</span>' : ''}</span></button>`;
  }).join('') +
    (soon.length ? `<h4 class="hb-soonh">Coming soon</h4><div class="hb-soon">${soon.map(l =>
      `<div class="hb-sc"><img src="${examplePhoto(l.pic)}" alt=""><span><b>${l.n} · ${esc(l.where)}</b><i>${esc(l.title)}</i></span></div>`).join('')}</div>` : '');
}

const fade = bd => bd.classList.toggle('more', bd.scrollHeight - bd.scrollTop - bd.clientHeight > 4);
function wireBody() {
  const bd = $('#box .hb-bd');
  bd.addEventListener('scroll', () => fade(bd));
  bd.addEventListener('toggle', e => {
    const d = e.target;
    if (d.open) {
      st.open = +d.dataset.q;
      for (const o of bd.querySelectorAll('details[open]')) if (o !== d) o.open = false;
      d.scrollIntoView({ block: 'nearest' });
    } else if (st.open === +d.dataset.q) st.open = -1;
    fade(bd);
  }, true);
  requestAnimationFrame(() => fade(bd));
  return bd;
}

// Opening Help from the app starts fresh on Ben's tips; coming back from a lesson or the letter keeps her place.
export function openHelp(keep) {
  if (keep !== true) Object.assign(st, { tab: 'tips', topic: 0, open: -1, scroll: 0 });
  if (keep === 'lessons') st.tab = 'lessons';
  if (!shows('lessons')) st.tab = 'tips';
  $('.turnnote')?.remove();
  const tipsView = st.tab === 'tips';
  openDlg(
    `<div class="hb-hd">${portrait}<div><h3>${tipsView ? "Ben's tips" : 'Video lessons'}</h3><p>${tipsView ? 'Quick answers while you work.' : 'Sit down at the kitchen table with June and Ben.'}</p></div>${showRow()}</div>` +
    `<div class="hb-bd${tipsView ? ' hb-tipsview' : ''}">${tipsView ? tipsHTML() : lessonsHTML()}</div>` +
    `<div class="hb-ft"><button class="dedlink" data-x="ded">${ENVELOPE}<b>For Mom</b></button>` +
    (!shows('lessons') ? '' : tipsView ? `<button class="btn" data-tab="lessons">▶ Video lessons</button>` : `<button class="btn" data-tab="tips">← Ben's tips</button>`) + `</div>`,
    { noAutoFocus: true }
  );
  const box = $('#box');
  box.classList.add('helpbox');
  const bd = wireBody();
  bd.scrollTop = st.scroll;
  bd.querySelector('details[open]')?.scrollIntoView({ block: 'nearest' });
  $('#dlg').onclick = e => { if (e.target === e.currentTarget) closeDlg(); };
  box.onclick = e => {
    const b = e.target.closest('[data-tab],[data-topic],[data-lesson],[data-x],[data-show]');
    if (!b) return;
    if (b.dataset.show) {
      const k = b.dataset.show;
      setShows(k, !shows(k));
      app.hooks.renderHome?.();
      if (k === 'lessons') { st.scroll = bd.scrollTop; openHelp(true); }
      else b.setAttribute('aria-checked', String(shows(k)));
      return $(`#box .hb-sw[data-show=${k}]`)?.focus();
    }
    if (b.dataset.tab) {
      Object.assign(st, { tab: b.dataset.tab, scroll: 0 });
      openHelp(true);
      return $('#box .hb-ft [data-tab]')?.focus();
    }
    if (b.dataset.topic) {
      Object.assign(st, { topic: +b.dataset.topic, open: -1, scroll: 0 });
      openHelp(true);
      return $(`#box .hb-tp[data-topic="${st.topic}"]`)?.focus({ preventScroll: true });
    }
    if (b.dataset.lesson) { st.scroll = bd.scrollTop; return openLesson(b.dataset.lesson); }
    if (b.dataset.x === 'ded') { st.scroll = bd.scrollTop; openDedication(); }
  };
}

function backToHelp(id) {
  openHelp(true);
  const from = $(`#box details[open] [data-lesson="${id}"]`) || $(`#box .hb-start[data-lesson="${id}"]`);
  from?.focus({ preventScroll: true });
}

function showTurn(text) {
  $('.turnnote')?.remove();
  const n = document.createElement('div');
  n.className = 'turnnote';
  n.setAttribute('role', 'status');
  n.innerHTML = `<b>Your turn</b><p>${esc(text)}</p><button class="btn">Got it</button>`;
  n.querySelector('button').onclick = () => n.remove();
  document.body.append(n);
}

export function openLesson(id, opts = {}) {
  const home = !!opts.home;
  const n = LESSONS.findIndex(l => l.id === id);
  const l = LESSONS[n];
  if (!l || !l.ready) return;
  openDlg(
    `<div class="hb-hd">${portrait}<div><h3>Lesson ${n + 1} · ${esc(l.where)}</h3><p>${esc(l.title)} · ${l.len}</p></div></div>` +
    `<div class="hb-bd"><div class="hb-player">` +
    `<video id="lpv" controls playsinline preload="metadata" poster="${lessonFile(l.id, 'poster.jpg')}" src="${lessonFile(l.id, 'lesson.mp4')}">` +
    `<track kind="captions" srclang="en" label="Captions" src="${lessonFile(l.id, 'captions.vtt')}" default></video>` +
    `<div class="hb-notes">${l.notes ? `<div class="recipe"><div class="rt">June's notes</div><ol>${l.notes.map(x => `<li>${x}</li>`).join('')}</ol></div>` : ''}` +
    `<p class="hb-turn"><b>Your turn</b>${esc(l.tryIt)}</p></div></div></div>` +
    `<div class="hb-ft"><button class="btn" data-x="back">← Back to ${home ? 'My calendars' : st.tab === 'tips' ? "Ben's tips" : 'Video lessons'}</button><button class="btn main" data-x="try">Try it yourself</button></div>`,
    { noAutoFocus: true, onEscape: () => (home ? closeDlg() : backToHelp(l.id)) }
  );
  const box = $('#box');
  box.classList.add('helpbox');
  wireBody();
  const v = $('#lpv');
  v.addEventListener('play', () => markWatched(l.id), { once: true });
  box.onclick = async e => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'back') {
      v.pause();
      if (home) { closeDlg(); return app.hooks.renderHome(); }
      return backToHelp(l.id);
    }
    if (x === 'try') {
      v.pause();
      closeDlg();
      if (!(app.S && !app.placeholder && isBennett(app.S.demo)) && !await openBennett()) return;
      if (document.body.classList.contains('homeview')) app.hooks.enterEditor();
      app.hooks.go(l.page);
      showTurn(l.tryIt);
    }
  };
}
