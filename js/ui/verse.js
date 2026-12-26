// "Add a Bible verse": type a place, search words, or read by book. All three end on the chapter.
import { $, esc, onTouch, tapWords } from '../core/util.js';
import {
  BOOKS, TRANSLATIONS, bookTitle, checkRef, cutPassage, indexBible, keepLastPair, oneChapter, pairQuotes, parseQuery, passage, refLabel, searchBibles, stepVerse, wordSpan, wordsIn
} from '../core/bible.js';
import { fitVerse, loadVerseFont } from '../render/verse-fit.js';
import { closeDlg, openDlg } from './dialogs.js';

const KEY = 'calmaker-bible';
const PAGE = 50;
const TOO_LONG = 5000; // no page holds this much at a readable size

const LOVED = [
  ['Psalm 118:24', 'This is the day'], ['Psalm 23:1-4', 'The Lord is my shepherd'], ['John 3:16', 'God so loved the world'],
  ['Proverbs 3:5-6', 'Trust in the Lord'], ['Philippians 4:13', 'I can do all things'], ['Joshua 24:15', 'As for me and my house'],
  ['Numbers 6:24-26', 'The Lord bless you'], ['1 Corinthians 13:4-7', 'Love is patient'], ['Ecclesiastes 3:1', 'A time for everything'],
  ['Isaiah 40:31', 'Wings like eagles'], ['Matthew 28:6', 'He is risen'], ['Luke 2:10-11', 'Good news of great joy']
];

// The text is fetched the first time the window opens, never at startup.
const books = {}, loading = {}, indexes = {};

function load(tr) {
  if (books[tr]) return Promise.resolve(books[tr]);
  return (loading[tr] ||= fetch(new URL(`../../bible/${tr}.json`, import.meta.url))
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((data) => (books[tr] = data.books))
    .finally(() => { delete loading[tr]; }));
}

const lastUsed = () => {
  try { return localStorage.getItem(KEY) === 'kjv' ? 'kjv' : 'bsb'; } catch { return 'bsb'; }
};
const remember = (tr) => {
  try { localStorage.setItem(KEY, tr); } catch { /* private window: just not remembered */ }
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function openVerse({ area, onAdd }) {
  // pref is the Bible she chose; tr is the one on screen, which a search hit may change for a while.
  const pref = lastUsed();
  // want: the verses she asked for; ref has only those this Bible has words for.
  // part: the first and last word kept, when she wants only some of the passage; last is null until she picks it.
  const st = { pref, tr: pref, view: 'start', ref: null, want: null, part: null, trail: [], hits: [], shown: PAGE, resultsAt: 0, opened: null, asked: null, failed: null, go: null, adding: false, note: '', retry: null, seq: 0 };

  openDlg(
    `<h3>Add a Bible verse</h3>` +
    `<div class="vfind">` +
    `<input type="text" id="vq" placeholder="A verse like John 3:16, or words you remember" aria-label="A verse like John 3:16, or words you remember" autocomplete="off" spellcheck="false" enterkeyhint="search">` +
    `<button class="btn main" data-bv="find">Find</button>` +
    `<button class="btn" data-bv="books">Browse the books</button></div>` +
    `<div class="vpane" tabindex="-1"></div>` +
    `<div class="vfoot"></div>`,
    {
      noAutoFocus: true,
      onCancel: () => $('#side [data-a="addverse"]')?.focus({ preventScroll: true }),
      onEscape: () => (st.view === 'part' && !st.adding ? actions.verses() : closeDlg(true))
    }
  );
  const box = $('#box');
  box.classList.add('big', 'verse');
  const input = box.querySelector('#vq');
  const pane = box.querySelector('.vpane');
  const foot = box.querySelector('.vfoot');
  // On a tablet, focusing the box would raise the keyboard over the verses.
  (onTouch() ? pane : input).focus({ preventScroll: true });

  const open = () => input.isConnected && $('#dlg').classList.contains('open');
  const stale = (seq) => seq !== st.seq || !open();
  const chapter = () => books[st.tr][st.ref.book][st.ref.chapter - 1];

  // A slow font must not hold up adding for long.
  const fontReady = Promise.race([loadVerseFont(), new Promise((r) => setTimeout(r, 3000))]);
  const other = st.tr === 'bsb' ? 'kjv' : 'bsb';
  load(st.tr).catch(() => {}).then(() => load(other)).then(() => { if (open() && st.view === 'failed') draw(); }).catch(() => {});
  fontReady.then(() => { if (open()) draw(); });

  const quote = (ref, part) => {
    const text = passage(books[st.tr], ref);
    const words = pairQuotes(part ? cutPassage(text, part.first, part.last) : text);
    return `${keepLastPair(words)}\n${label(ref, part)}`;
  };
  // Names only the verses whose words are really there.
  const label = (ref, part) => refLabel({ ...ref, ...wordSpan(chapter(), ref, part) }, chapter().length);
  const fits = (text) => (text.length > TOO_LONG ? null : fitVerse(text, area));

  const BACK = { start: 'Back', results: 'Results', books: 'Books', chapters: 'Chapters' };
  const backButton = () => (st.trail.length
    ? `<button class="btn vback" data-bv="back">‹ ${BACK[st.trail.at(-1)]}</button>` : '');

  const views = {
    start: () =>
      `<p class="vhint">Type where it is, like <b>Psalm 23</b>, or a few words you remember, like <b>still waters</b>. Or start with a well-loved verse:</p>` +
      `<div class="vloved">${LOVED.map(([ref, start]) =>
        `<button class="btn" data-bv="loved" data-n="${ref}"><span>${start}</span><small>${ref.replace('-', '–')}</small></button>`).join('')}</div>`,
    message: () => `<p class="vhint" role="status">${esc(st.note)}</p>`,
    failed: () => {
      const spare = st.go && Object.keys(TRANSLATIONS).find((k) => books[k]);
      return `<p class="vhint" role="alert">The ${TRANSLATIONS[st.failed]} Bible couldn’t be loaded. Check the internet, then try again.</p>` +
      `<div class="vline"><button class="btn main" data-bv="retry">Try again</button>` +
      (spare ? `<button class="btn" data-bv="instead" data-n="${spare}">Use the ${TRANSLATIONS[spare]} Bible</button>` : '') + `</div>`;
    },
    suggest: () => {
      const r = st.asked;
      return `<p class="vhint">There is no book by that name.</p><div class="vline"><button class="btn main" data-bv="meant">Did you mean ${esc(refLabel(r, 0))}?</button></div>`;
    },
    books: () => [['Old Testament', 0, 39], ['New Testament', 39, 66]].map(([title, from, to]) =>
      `<h4>${title}</h4><div class="vbooks">${BOOKS.slice(from, to).map((b, i) =>
        `<button class="btn" data-bv="book" data-n="${from + i}">${esc(bookTitle(from + i))}</button>`).join('')}</div>`).join(''),
    chapters: () =>
      `<div class="vline">${backButton()}<h4>${esc(BOOKS[st.ref.book].name)}: choose a chapter</h4></div>` +
      `<div class="vchapters">${books[st.tr][st.ref.book].map((_, i) => `<button class="btn" data-bv="chapter" data-n="${i + 1}">${i + 1}</button>`).join('')}</div>`,
    results: () => {
      const { asked, hits } = st;
      const onlyBook = !hits.length && (asked.book ?? asked.near) != null;
      const rows = hits.slice(0, st.shown).map((h, i) => {
        const tr = h.in.includes(st.pref) ? st.pref : h.in[0];
        return `<button class="vhit" data-bv="hit" data-n="${i}"><b>${esc(bookTitle(h.book))} ${h.chapter}:${h.verse}</b>` +
          `<span>${esc(books[tr][h.book][h.chapter - 1][h.verse - 1].replace(/\n/g, ' '))}</span>` +
          `<small>${h.in.length > 1 ? 'Both' : TRANSLATIONS[h.in[0]]}</small></button>`;
      }).join('');
      return (asked.book != null ? `<div class="vline"><button class="btn${onlyBook ? ' main' : ''}" data-bv="book" data-n="${asked.book}">Open the book of ${esc(BOOKS[asked.book].name)}</button></div>` : '') +
        (asked.near != null ? `<div class="vline"><button class="btn${onlyBook ? ' main' : ''}" data-bv="book" data-n="${asked.near}">Did you mean the book of ${esc(BOOKS[asked.near].name)}?</button></div>` : '') +
        (onlyBook ? '' : `<h4 role="status">${hits.length ? `${plural(hits.length, 'verse')} found. ${tapWords('Click one to read it.')}` : 'No verses have those words. Try fewer words, or other words.'}</h4>`) +
        (st.note ? `<p class="vhint">${esc(st.note)}</p>` : '') +
        rows +
        (hits.length > st.shown ? `<div class="vline"><button class="btn" data-bv="showmore">Show more</button></div>` : '');
    },
    chapter: () => {
      const { book, chapter: n, from, to } = st.ref;
      const verses = chapter();
      const count = books[st.tr][book].length;
      const title = oneChapter(book) ? bookTitle(book) : `${bookTitle(book)} ${n}`;
      // One Tab stop for all the verses, so Tab goes on to the buttons; the arrow keys move between verses.
      const stop = from ?? stepVerse(verses, 0, 1);
      const rows = verses.map((text, i) => {
        const v = i + 1;
        const on = from != null && v >= from && v <= to;
        return text
          ? `<button class="vrow${on ? ' on' : ''}" data-bv="verse" data-n="${v}" aria-pressed="${on}"${v === stop ? '' : ' tabindex="-1"'}><b>${v}</b><span>${esc(text)}</span></button>`
          : `<div class="vrow gone${on ? ' on' : ''}"><b>${v}</b><span>Left out of the ${TRANSLATIONS[st.tr]} Bible.</span>` +
            `<button class="btn" data-bv="kjv" data-n="${v}">Show in King James</button></div>`;
      }).join('');
      return `<div class="vhead">${backButton()}<h4>${esc(title)}</h4>` +
        (from == null && fits(quote({ ...st.ref, from: 1, to: verses.length })) ? `<button class="btn" data-bv="whole">Choose the whole chapter</button>` : '') +
        `<div class="seg" role="group" aria-label="Which Bible">${Object.entries(TRANSLATIONS).map(([k, label]) =>
          `<button class="btn${st.tr === k ? ' on' : ''}" data-bv="tr" data-n="${k}" aria-pressed="${st.tr === k}">${label}</button>`).join('')}</div>` +
        `<p class="vdo">${tapWords(from == null ? 'Click a verse to choose it.'
          : stepVerse(verses, to, 1) ? 'Click the next verse to add it too.'
            : stepVerse(verses, from, -1) ? 'Click the verse before to add it too.' : 'The whole chapter is chosen.')}</p></div>` +
        rows +
        `<div class="vline">${[n > 1 && `‹ Read ${bookTitle(book)} ${n - 1}`, n < count && `Read ${bookTitle(book)} ${n + 1} ›`].map((label, i) =>
          (label ? `<button class="btn" data-bv="turn" data-n="${i ? n + 1 : n - 1}">${esc(label)}</button>` : '')).join('')}</div>`;
    },
    part: () => {
      let n = 0;
      const lines = passage(books[st.tr], st.ref).split('\n').map((line) => wordsIn(line).map((w) =>
        `<button class="vword" data-bv="word" data-n="${n++}" aria-pressed="false">${esc(w)}</button>`).join('')).join('<br>');
      return `<div class="vhead"><button class="btn vback" data-bv="verses">‹ Verses</button><h4 role="status"></h4></div><p class="vwords">${lines}</p>`;
    }
  };

  // Lights the chosen words in place: a long passage has hundreds.
  function drawPart() {
    const { part } = st;
    pane.querySelectorAll('.vword').forEach((w, i) => {
      const on = !!part && i >= part.first && i <= (part.last ?? part.first);
      if (on === w.classList.contains('on')) return;
      w.classList.toggle('on', on);
      w.setAttribute('aria-pressed', on);
    });
    pane.querySelector('h4').textContent = tapWords(!part ? 'Click the first word you want.'
      : part.last == null ? 'Now click the last word you want.' : 'Click more words to add them, or an end word to drop it.');
    drawFoot();
  }

  function drawFoot() {
    const chosen = st.view === 'part' || (st.view === 'chapter' && st.ref.from != null);
    if (!chosen) {
      foot.innerHTML = `<button class="btn main" data-bv="add" disabled>Add to page</button>`;
      return;
    }
    const { from, to } = st.ref;
    const verses = chapter();
    const has = !!passage(books[st.tr], st.ref);
    const cutting = st.view === 'part';
    const ready = has && (!cutting || st.part?.last != null);
    const long = ready && !fits(quote(st.ref, st.part));
    const last = stepVerse(verses, to, -1);
    const problem = !has ? `The ${TRANSLATIONS[st.tr]} Bible leaves this verse out.`
      : long ? `Too long for one page. Choose fewer ${cutting ? 'words' : 'verses'}.` : '';
    foot.innerHTML =
      `<b class="vref">${esc(label(st.ref, st.part))}</b>` +
      `<span class="vmsg${problem ? ' warn' : ''}" role="status">${problem}</span>` +
      (cutting ? `<button class="btn" data-bv="over"${st.part ? '' : ' disabled'}>Start over</button>` : `<button class="btn" data-bv="less"${last != null && last >= from ? '' : ' disabled'}>One less verse</button>` +
      `<button class="btn" data-bv="more"${stepVerse(verses, to, 1) != null ? '' : ' disabled'}>One more verse</button>` +
      `<button class="btn" data-bv="part"${has ? '' : ' disabled'}>Use part of it</button>`) +
      `<button class="btn main" data-bv="add"${problem || !ready ? ' disabled' : ''}>Add to page</button>`;
  }

  // Normally only the verses scroll; in a very short window the whole box does.
  const scroller = () => (getComputedStyle(pane).overflowY === 'visible' ? box : pane);

  // to: 'top' for a new view, 'chosen' to bring the picked verse into sight, else stay put.
  function draw(to) {
    const sc = scroller();
    const y = sc.scrollTop;
    const held = box.contains(document.activeElement) && document.activeElement.dataset;
    pane.innerHTML = views[st.view]();
    st.view === 'part' ? drawPart() : drawFoot();
    sc.scrollTop = !to ? y : sc === box && st.view !== 'start' ? pane.offsetTop : 0;
    const on = to === 'chosen' && pane.querySelector('.vrow.on');
    if (on && st.ref.from > 1) {
      const over = covered(sc);
      sc.scrollTop = topOf(on, sc) - Math.max((sc.clientHeight - over.bottom) / 3, over.top + 8);
    }
    if (held) refocus(held);
  }

  const topOf = (el, sc) => el.offsetTop - (sc === pane ? pane.offsetTop : 0);
  // What sits over the scrolling part: the chapter heading, or the buttons in a very short window.
  const covered = (sc) => (sc === pane
    ? { top: pane.querySelector('.vhead')?.offsetHeight || 0, bottom: 0 } : { top: 0, bottom: foot.offsetHeight });

  // Redrawing drops the focus; put it back where her hands were.
  function refocus({ bv, n }) {
    if (document.activeElement && document.activeElement !== document.body) return;
    const again = bv && (box.querySelector(`[data-bv="${bv}"]${n === undefined ? '' : `[data-n="${n}"]`}:not([disabled])`) ||
      (/^(less|more)$/.test(bv) && foot.querySelector('.btn:not([disabled]):not(.main)')));
    (again || pane.querySelector('.vrow.on, .vword') || pane).focus({ preventScroll: true });
  }

  const rowOf = (v) => pane.querySelector(`button.vrow[data-n="${v}"]`);

  // Scrolls only as far as it takes to see the row, clear of the heading.
  function reveal(row) {
    if (!row) return;
    const sc = scroller(), top = topOf(row, sc), over = covered(sc);
    sc.scrollTop = Math.max(sc.scrollTop, top + row.offsetHeight + 8 + over.bottom - sc.clientHeight);
    sc.scrollTop = Math.min(sc.scrollTop, top - over.top);
  }

  const say = (note, view = 'message') => {
    st.view = view;
    st.note = note;
    draw('top');
  };

  // Runs `then` with the Bible to show once its text is here, unless she has moved on to something else.
  async function withBible(tr, then) {
    const seq = ++st.seq;
    if (!books[tr]) {
      say('Getting the Bible ready…');
      try {
        await load(tr);
      } catch {
        if (stale(seq)) return;
        st.retry = () => withBible(tr, then);
        st.failed = tr;
        st.go = then;
        say('', 'failed');
        return;
      }
      if (stale(seq)) return;
    }
    then(tr);
  }

  const openRef = (ref, { tr = st.tr, trail = st.trail, to = 'chosen', keep = false } = {}) => {
    const y = scroller().scrollTop;
    return withBible(tr, (shown) => {
      st.tr = shown;
      if (keep) remember(st.pref = shown);
      const r = checkRef(books[shown], ref);
      if (r.error) return say(r.error);
      st.want = { from: ref.from, to: ref.to };
      st.ref = r.from == null ? r : { ...r, ...wordSpan(books[shown][r.book][r.chapter - 1], r) };
      st.part = null;
      st.trail = trail;
      st.view = 'chapter';
      draw(to);
      if (!to) scroller().scrollTop = y;
    });
  };

  const openBook = (book, trail) => {
    if (oneChapter(book)) return openRef({ book, chapter: 1, from: null }, { tr: st.pref, trail, to: 'top' });
    return withBible(st.pref, (shown) => {
      st.tr = shown;
      st.ref = { book, chapter: 1, from: null, to: null };
      st.trail = trail;
      st.view = 'chapters';
      draw('top');
    });
  };

  async function search(asked) {
    const seq = ++st.seq;
    say('Searching…');
    const all = Object.keys(TRANSLATIONS).map(load);
    const settled = Promise.allSettled(all);
    // One Bible is enough to search; the other gets a few seconds more.
    await Promise.any(all).catch(() => {});
    const got = await Promise.race([settled, new Promise((r) => setTimeout(r, 3000))]);
    if (stale(seq)) return;
    const have = Object.keys(TRANSLATIONS).filter((k) => books[k]);
    if (!have.length) {
      st.retry = () => search(asked);
      st.failed = st.pref;
      st.go = null;
      say('', 'failed');
      return;
    }
    // Let "Searching…" show, and the window stay awake, while the first search builds its index.
    for (const k of have) {
      await new Promise((r) => setTimeout(r, 20));
      if (stale(seq)) return;
      indexes[k] ||= indexBible(books[k]);
    }
    st.hits = searchBibles(Object.fromEntries(have.map((k) => [k, indexes[k]])), asked.words);
    st.asked = asked;
    st.shown = PAGE;
    st.trail = [];
    st.note = have.length > 1 ? '' : `Only the ${TRANSLATIONS[have[0]]} Bible was searched. ` +
      (got ? 'The other one didn’t load.' : `The other one is still loading. ${tapWords('Click Find again in a minute to search both.')}`);
    st.view = 'results';
    draw('top');
  }

  function find() {
    const q = parseQuery(input.value);
    if (q.kind === 'empty') return input.focus();
    st.tr = st.pref;
    st.trail = [];
    if (onTouch()) pane.focus({ preventScroll: true });
    if (q.kind === 'ref') return openRef(q, { tr: q.tr || st.pref });
    if (q.kind === 'words') return search(q);
    if (q.kind === 'suggest') {
      return withBible(q.tr || st.pref, (shown) => {
        const r = checkRef(books[shown], q);
        if (r.error) return say(r.error);
        st.asked = { ...r, tr: shown };
        st.view = 'suggest';
        draw('top');
      });
    }
    st.seq++;
    say(q.message);
  }

  const pick = (from, to = from) => {
    st.want = { from, to };
    Object.assign(st.ref, { from, to }, from && wordSpan(chapter(), { from, to }));
    st.part = null;
    draw();
  };

  const actions = {
    find,
    books: () => { st.seq++; input.value = ''; st.tr = st.pref; st.trail = []; st.view = 'books'; draw('top'); },
    book: (n) => openBook(+n, [st.view]),
    chapter: (n) => openRef({ book: st.ref.book, chapter: +n, from: null }, { trail: [...st.trail, 'chapters'], to: 'top' }),
    turn: (n) => openRef({ book: st.ref.book, chapter: +n, from: null }, { to: 'top' }),
    hit: (n) => {
      const h = st.hits[+n];
      st.resultsAt = scroller().scrollTop;
      st.opened = n;
      openRef({ book: h.book, chapter: h.chapter, from: h.verse, to: h.verse },
        { tr: h.in.includes(st.pref) ? st.pref : h.in[0], trail: ['results'] });
    },
    loved: (ref) => openRef(parseQuery(ref), { tr: st.pref, trail: ['start'] }),
    meant: () => openRef(st.asked, { tr: st.asked.tr }),
    back: () => {
      st.seq++;
      st.view = st.trail.pop();
      draw('top');
      if (st.view !== 'results') return;
      scroller().scrollTop = st.resultsAt;
      pane.querySelector(`.vhit[data-n="${st.opened}"]`)?.focus({ preventScroll: true });
    },
    showmore: () => {
      const next = st.shown;
      st.shown += PAGE;
      draw();
      const row = pane.querySelector(`.vhit[data-n="${next}"]`);
      row?.focus({ preventScroll: true });
      reveal(row);
    },
    retry: () => st.retry(),
    instead: (k) => { st.pref = k; withBible(k, st.go); },
    // The verse before or after joins the choice, one at either end leaves it, any other starts again.
    verse: (n) => {
      const v = +n, verses = chapter(), { from, to } = st.ref;
      if (from == null) return pick(v);
      if (v === from && v === to) return;
      if (v === from) return pick(stepVerse(verses, from, 1), to);
      if (v === to) return pick(from, stepVerse(verses, to, -1));
      if (v === stepVerse(verses, to, 1)) return pick(from, v);
      if (v === stepVerse(verses, from, -1)) return pick(v, to);
      pick(v);
    },
    whole: () => pick(1, chapter().length),
    more: () => { pick(st.ref.from, stepVerse(chapter(), st.ref.to, 1)); reveal(rowOf(st.ref.to)); },
    less: () => { pick(st.ref.from, stepVerse(chapter(), st.ref.to, -1)); reveal(rowOf(st.ref.to)); },
    part: () => { st.part = null; st.view = 'part'; draw('top'); },
    // First word, then last. After that it works like the verses: outside adds, an end word drops.
    // Inside does nothing, so a stray click can't undo the choice.
    word: (n) => {
      const w = +n, { first, last } = st.part || {};
      if (first === undefined) st.part = { first: w, last: null };
      else if (w === first && (last == null || last === first)) return;
      else if (last == null) st.part = { first: Math.min(first, w), last: Math.max(first, w) };
      else if (w < first || w > last) st.part = { first: Math.min(first, w), last: Math.max(last, w) };
      else if (w === first) st.part = { first: first + 1, last };
      else if (w === last) st.part = { first, last: last - 1 };
      else return;
      drawPart();
    },
    over: () => { st.part = null; drawPart(); },
    verses: () => { st.part = null; st.view = 'chapter'; draw('chosen'); },
    tr: (k) => openRef({ ...st.ref, ...st.want }, { tr: k, to: false, keep: true }),
    kjv: (n) => openRef({ ...st.ref, from: +n, to: +n }, { tr: 'kjv' }),
    add: async () => {
      // What she sees now is what gets added, however long the font takes.
      const text = quote(st.ref, st.part);
      st.adding = true;
      await fontReady;
      st.adding = false;
      if (!open()) return;
      const fit = fits(text);
      if (!fit) return drawFoot();
      closeDlg(false);
      onAdd(text, fit);
    }
  };

  box.onclick = async (e) => {
    const b = e.target.closest('[data-bv]');
    if (!b || st.adding) return;
    const { bv, n } = b.dataset;
    await actions[bv](n);
    if (open()) refocus({ bv, n });
  };

  box.onkeydown = (e) => {
    // Enter only ever finds; adding takes the button.
    if (e.target === input && e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat && !e.isComposing && !st.adding) find();
      return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.matches('button.vrow')) {
      e.preventDefault();
      const row = rowOf(stepVerse(chapter(), +e.target.dataset.n, e.key === 'ArrowDown' ? 1 : -1));
      row?.focus({ preventScroll: true });
      reveal(row);
      return;
    }
    if (e.key !== 'Tab') return;
    const stops = [...box.querySelectorAll('button:not([disabled]):not([tabindex="-1"]),input')];
    const first = stops[0], last = stops.at(-1);
    if (e.shiftKey ? e.target === first : e.target === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };

  draw('top');
}
