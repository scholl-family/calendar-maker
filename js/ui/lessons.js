import { $, esc } from '../core/util.js';
import { ui } from '../core/icons.js';
import { LESSONS, examplePhoto, lessonFile, markWatched, watched } from '../core/lessons.js';
import { app } from '../state/store.js';
import { isBennett } from '../state/example.js';
import { closeDlg, openBennett, openDlg, openHelp } from './dialogs.js';

const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export function lessonShelf() {
  const seen = watched();
  return `<section class="lessons" aria-labelledby="ls-h">` +
    `<div class="ls-head"><b id="ls-h">Learn with June and Ben</b><small>Short lessons at the kitchen table. June knows the stories. Ben knows the buttons.</small></div>` +
    `<div class="ls-row">${LESSONS.map((l, i) => {
      const img = l.ready ? lessonFile(l.id, 'poster.jpg') : examplePhoto(l.pic);
      const state = !l.ready ? 'Coming soon' : seen.has(l.id) ? `${ui('check', 16)} Watched · ${l.len}` : l.len;
      return `<button class="ls-card${l.ready ? '' : ' soon'}" data-lesson="${l.id}"${l.ready ? '' : ' disabled'}>` +
        `<img src="${img}" alt="" loading="lazy"><span class="ls-n">${i + 1}</span>` +
        `<b>${esc(l.title)}</b><small>${esc(l.where)}</small><em>${state}</em></button>`;
    }).join('')}</div></section>`;
}

export async function openLesson(id) {
  const n = LESSONS.findIndex(l => l.id === id);
  const l = LESSONS[n];
  if (!l || !l.ready) return;
  let info = { chapters: [], transcript: [] };
  try { info = await (await fetch(lessonFile(l.id, 'lesson.json'))).json(); } catch { /* the video still plays without chapters */ }
  openDlg(
    `<h3>Lesson ${n + 1} · ${esc(l.title)}</h3>` +
    `<div class="lp-video"><video id="lpv" controls playsinline preload="metadata" poster="${lessonFile(l.id, 'poster.jpg')}" src="${lessonFile(l.id, 'lesson.mp4')}">` +
    `<track kind="captions" srclang="en" label="Captions" src="${lessonFile(l.id, 'captions.vtt')}" default></video></div>` +
    `<div class="lp-tools"><button class="btn" data-x="cc" aria-pressed="true">Captions on</button><button class="btn" data-x="slow" aria-pressed="false">Play a little slower</button></div>` +
    (info.chapters.length ? `<div class="lp-ch" role="list">${info.chapters.map(c =>
      `<button class="btn" data-t="${c.t}" role="listitem"><span>${mmss(c.t)}</span>${esc(c.title)}</button>`).join('')}</div>` : '') +
    `<p class="lp-try"><b>Your turn.</b> ${esc(l.tryIt)}</p>` +
    `<div class="lp-acts"><button class="btn main" data-x="try">Try it yourself</button><button class="btn" data-x="back">${ui('left', 18)} All lessons</button></div>` +
    (info.transcript.length ? `<details class="lp-read"><summary>Read along</summary>${info.transcript.map(t =>
      `<p><b>${t.who === 'J' ? 'June' : 'Ben'}:</b> ${esc(t.text)}</p>`).join('')}</details>` : ''),
    { noAutoFocus: true }
  );
  const box = $('#box');
  box.classList.add('big');
  const v = $('#lpv');
  const marks = [...box.querySelectorAll('.lp-ch [data-t]')];
  v.addEventListener('timeupdate', () => {
    let on = null;
    for (const b of marks) if (v.currentTime >= +b.dataset.t - .05) on = b;
    marks.forEach(b => b.classList.toggle('on', b === on));
  });
  v.addEventListener('ended', () => markWatched(l.id));
  box.onclick = async e => {
    const b = e.target.closest('[data-x],[data-t]');
    if (!b) return;
    if (b.dataset.t != null) { v.currentTime = +b.dataset.t; v.play().catch(() => {}); return; }
    const x = b.dataset.x;
    if (x === 'close') return closeDlg();
    if (x === 'back') { v.pause(); return openHelp(); }
    if (x === 'cc') {
      const on = b.getAttribute('aria-pressed') !== 'true';
      for (const t of v.textTracks) t.mode = on ? 'showing' : 'hidden';
      b.setAttribute('aria-pressed', on);
      b.textContent = on ? 'Captions on' : 'Captions off';
      return;
    }
    if (x === 'slow') {
      const on = b.getAttribute('aria-pressed') !== 'true';
      v.playbackRate = on ? .85 : 1;
      b.setAttribute('aria-pressed', on);
      return;
    }
    if (x === 'try') {
      v.pause();
      closeDlg();
      if (!isBennett(app.S.demo) && !await openBennett()) return;
      app.hooks.go(l.page);
    }
  };
}
