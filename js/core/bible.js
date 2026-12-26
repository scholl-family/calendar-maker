// Finding Bible verses: book names, typed references and word search. The text itself is in bible/.

export const TRANSLATIONS = { bsb: 'Berean', kjv: 'King James' };

// Name first, then other spellings and short forms (no spaces).
export const BOOKS = [
  'Genesis gen ge gn', 'Exodus exod exo ex', 'Leviticus lev lv', 'Numbers num nm', 'Deuteronomy deut deu dt', 'Joshua josh jos',
  'Judges judg jdg', 'Ruth ru', '1 Samuel 1sam 1sa', '2 Samuel 2sam 2sa', '1 Kings 1kgs 1ki', '2 Kings 2kgs 2ki',
  '1 Chronicles 1chron 1chr 1ch', '2 Chronicles 2chron 2chr 2ch', 'Ezra ezr', 'Nehemiah neh', 'Esther esth est', 'Job jb',
  'Psalms psalm psa pss psm ps', 'Proverbs proverb prov prv pr', 'Ecclesiastes eccles eccl ecc', 'Song of Solomon song songofsongs canticles sos',
  'Isaiah isa is', 'Jeremiah jer', 'Lamentations lam', 'Ezekiel ezek eze', 'Daniel dan dn', 'Hosea hos', 'Joel jl', 'Amos am',
  'Obadiah obad ob', 'Jonah jon jnh', 'Micah mic', 'Nahum nah', 'Habakkuk hab', 'Zephaniah zeph zep', 'Haggai hag', 'Zechariah zech zec',
  'Malachi mal', 'Matthew matt mat mt', 'Mark mrk mk', 'Luke luk lk', 'John jhn jn', 'Acts ac', 'Romans rom ro',
  '1 Corinthians 1cor 1co', '2 Corinthians 2cor 2co', 'Galatians gal', 'Ephesians eph', 'Philippians phil php', 'Colossians col',
  '1 Thessalonians 1thess 1thes 1th', '2 Thessalonians 2thess 2thes 2th', '1 Timothy 1tim 1ti', '2 Timothy 2tim 2ti', 'Titus tit',
  'Philemon philem phlm phm', 'Hebrews heb', 'James jas jm', '1 Peter 1pet 1pe 1pt', '2 Peter 2pet 2pe 2pt', '1 John 1jhn 1jn',
  '2 John 2jhn 2jn', '3 John 3jhn 3jn', 'Jude jud', 'Revelation revelations apocalypse rev re'
].map((line) => {
  const words = line.split(' ');
  // Leading words with a capital (and the "of" between them) make up the name.
  let n = 1;
  while (n < words.length && /^(?:[A-Z]|of$)/.test(words[n])) n++;
  const name = words.slice(0, n).join(' ');
  return { name, keys: [name.toLowerCase().replace(/ /g, ''), ...words.slice(n)] };
});

export const PSALMS = 18;
const SINGLE_CHAPTER = new Set(['Obadiah', 'Philemon', '2 John', '3 John', 'Jude']);
export const oneChapter = (book) => SINGLE_CHAPTER.has(BOOKS[book].name);
export const bookTitle = (book) => (book === PSALMS ? 'Psalm' : BOOKS[book].name);

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

// "one hundred nineteen" -> "119", "three sixteen" -> "3 16"
function numberWords(text) {
  const out = [];
  let value = null, last = '';
  const flush = () => {
    if (value != null) out.push(String(value));
    value = null;
    last = '';
  };
  for (const word of text.replace(/([a-z])-(?=[a-z])/g, '$1 ').split(' ')) {
    const one = ONES.indexOf(word);
    const ten = TENS.indexOf(word);
    if (one >= 0) {
      if (!(last === 'hundred' || (last === 'ten' && one < 10))) flush();
      value = (value || 0) + one;
      last = 'one';
    } else if (ten >= 0) {
      if (last !== 'hundred') flush();
      value = (value || 0) + (ten + 2) * 10;
      last = 'ten';
    } else if (word === 'hundred' && last === 'one') {
      value *= 100;
      last = 'hundred';
    } else if (!(word === 'and' && last === 'hundred')) {
      flush();
      out.push(word);
    }
  }
  flush();
  return out.join(' ');
}

// Swapped neighboring letters count once, so "jhon" is one step from "john".
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function findBook(key) {
  const exact = BOOKS.findIndex((b) => b.keys.includes(key));
  if (exact >= 0) return exact;
  if (key.length < 3) return null;
  const starts = BOOKS.map((b, i) => (b.keys[0].startsWith(key) ? i : -1)).filter((i) => i >= 0);
  return starts.length === 1 ? starts[0] : null;
}

function nearBook(key, limit) {
  let best = null, score = limit + 1;
  BOOKS.forEach((b, i) => {
    // Full names only: short forms are a letter or two apart from each other.
    for (const k of i === PSALMS ? [b.keys[0], 'psalm'] : [b.keys[0]]) {
      const d = distance(key, k);
      if (d < score) { score = d; best = i; }
    }
  });
  return best;
}

const ordinals = (s) => s.replace(/^(?:first|1st|i) /, '1 ').replace(/^(?:second|2nd|ii) /, '2 ').replace(/^(?:third|3rd|iii) /, '3 ');

// "16, 17" is a run of verses; "1, 4" is not.
const joinRun = (s) => s.replace(/:(\d+(?: ?, ?\d+)+)$/, (all, list) => {
  const n = list.split(',').map(Number);
  return n.every((v, i) => !i || v === n[i - 1] + 1) ? `:${n[0]}-${n.at(-1)}` : all;
});

// What did she type: a place in the Bible, or words to look for?
export function parseQuery(input) {
  const typed = String(input || '').toLowerCase().replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim().replace(/[.,!?;:]+$/, '');
  if (!typed) return { kind: 'empty' };
  if (/^\d+ ?: ?\d+/.test(typed)) return { kind: 'error', message: 'Which book? Type it like John 3:16.' };

  // "John 3:16 KJV" names the Bible too.
  const named = typed.match(/\d[a-c]?[ ,]*\(?\b(kjv|king james|bsb|berean|nkjv|niv|esv|nlt|nasb)\b[a-z ]*\)?$/)?.[1];
  const tr = /^k/.test(named) ? 'kjv' : /^b/.test(named) ? 'bsb' : null;

  let ref = numberWords(ordinals(typed
    .replace(/(\d[a-c]?)[ ,]*\(?\b(?:kjv|king james|bsb|berean|nkjv|niv|esv|nlt|nasb)\b[a-z ]*\)?$/, '$1')
    .replace(/^(?:the )?(?:gospel|book) (?:of|according to) /, '')
    .replace(/^(?:st\.?|saint) /, '')))
    .replace(/\b(?:chapters?|chap|ch)\b\.?/g, ' ')
    .replace(/\b(?:verses?|ver|vs|vv?)\b\.?/g, ':')
    .replace(/(\d) *\b(?:through|thru|to)\b *(?=\d)/g, '$1-')
    .replace(/[–—]/g, '-')
    .replace(/[ ,]*:[ ,:]*/g, ':')
    .replace(/([:-]\d+)[a-c]\b/g, '$1')
    .replace(/ +/g, ' ')
    .trim();
  ref = ref.replace(/(\d) *\band\b *(?=\d)/g, ref.includes(':') ? '$1,' : '$1-');
  if (!ref.includes(':')) {
    const single = oneChapter(findBook((ref.match(/^(?:[123] ?)?[a-z ]+/)?.[0] || '').replace(/ /g, '')) ?? 0);
    ref = single ? ref.replace(/ (?=\d+ ?,)/, ':') : ref.replace(/(\d) ?, ?(?=\d)/, '$1:');
  }
  ref = joinRun(ref).replace(/^((?:[123] ?)?[a-z ]+\d+ \d+) (\d+)$/, '$1-$2');
  if (/^[123]? ?[a-z ]+\d+:\d+[-\d]*(?: ?, ?\d+[-\d]*)+$/.test(ref)) {
    return { kind: 'error', message: 'Type one verse, or verses in a row, like Psalm 23:1-4.' };
  }

  const across = ref.match(/^(?:[123] ?)?[a-z]+(?: [a-z]+)* ?\d+:\d+ ?- ?\d+:\d+$/);
  if (across) return { kind: 'error', message: 'Please choose verses from one chapter at a time.' };

  const m = ref.match(/^((?:[123] ?)?[a-z]+(?: [a-z]+)*)\.? ?(\d+)?(?:[: .](\d+))?(?: ?- ?(\d+))?$/);
  if (m && (m[2] ?? m[3]) !== undefined) {
    const key = m[1].replace(/ /g, '');
    let book = findBook(key);
    // "chosen one" and "is one" are words to look for, so a spelled-out number needs the book's full name.
    const spelled = !/\d/.test(typed);
    if (spelled && book != null && !(BOOKS[book].keys[0] === key || (key.length > 4 && BOOKS[book].keys.includes(key)))) book = null;
    const guess = book == null && !spelled && m[2] !== undefined ? nearBook(key, key.length < 5 ? 1 : 2) : null;
    const kind = book != null ? 'ref' : 'suggest';
    book = book ?? guess;
    if (book != null) {
      if (m[2] === undefined && !oneChapter(book)) return { kind: 'error', message: `Which chapter? Type it like ${bookTitle(book)} 3:16.` };
      let [chapter, from, to] = [+(m[2] ?? 1), m[3] && +m[3], m[4] && +m[4]];
      if (oneChapter(book) && from === undefined && !(chapter === 1 && to === undefined)) [chapter, from] = [1, chapter];
      else if (from === undefined && to !== undefined) return { kind: 'error', message: 'Please choose one chapter at a time.' };
      if (to < from) [from, to] = [to, from];
      return { kind, book, chapter, from: from ?? null, to: to ?? from ?? null, tr };
    }
  }

  // Words. A book's full name (or a near miss of one) also offers to open that book.
  const key = ordinals(typed).replace(/ /g, '');
  const whole = BOOKS.findIndex((b) => b.keys[0] === key || ['psalm', 'revelations', 'songofsongs'].includes(key) && b.keys.includes(key));
  const near = whole < 0 && key.length >= 5 && /^\d?\D+$/.test(key) ? nearBook(key, key.length >= 8 ? 2 : 1) : null;
  return { kind: 'words', words: typed, book: whole >= 0 ? whole : null, near };
}

// Fits a typed reference to the chapters that exist.
export function checkRef(books, { book, chapter, from, to }) {
  const chapters = books[book];
  const name = bookTitle(book);
  if (chapter < 1 || chapter > chapters.length) {
    return { error: `${BOOKS[book].name} has ${chapters.length} chapter${chapters.length === 1 ? '' : 's'}.` };
  }
  const count = chapters[chapter - 1].length;
  if (from == null) return { book, chapter, from: null, to: null };
  if (from < 1 || from > count) return { error: `${oneChapter(book) ? name : `${name} ${chapter}`} has ${count} verses.` };
  return { book, chapter, from, to: Math.max(from, Math.min(to ?? from, count)) };
}

export function refLabel({ book, chapter, from, to }, count) {
  const name = bookTitle(book);
  const span = from == null || (from === 1 && to === count && count > 1) ? '' : `${from}${to > from ? `–${to}` : ''}`;
  if (oneChapter(book)) return span ? `${name} ${span}` : name;
  return `${name} ${chapter}${span ? `:${span}` : ''}`;
}

// The chosen verses as words for a page: poetry keeps its lines, prose runs on.
export function passage(books, { book, chapter, from, to }) {
  const verses = books[book][chapter - 1].slice(from - 1, to).filter(Boolean);
  return verses.reduce((out, v, i) => (i ? out + (v.includes('\n') || verses[i - 1].includes('\n') ? '\n' : ' ') + v : v), '');
}

// The next or previous verse that has words; some translations leave verses out.
export function stepVerse(verses, from, step) {
  for (let v = from + step; v >= 1 && v <= verses.length; v += step) if (verses[v - 1]) return v;
  return null;
}

// The first and last verse that give words to the page: verses left out don't count, nor do words cut off.
export function wordSpan(verses, { from, to }, part) {
  const of = [];
  for (let v = from; v <= to; v++) for (const _ of wordsIn(verses[v - 1])) of.push(v);
  if (!of.length) return null;
  return part ? { from: of[part.first], to: of[part.last ?? part.first] } : { from: of[0], to: of.at(-1) };
}

// A space that can't break, so the last line on the page is never one lonely word.
export const keepLastPair = (s) => s.replace(/ (?=\S+$)/, '\u00a0');

export const plain = (s) => String(s).toLowerCase().replace(/æ/g, 'ae').replace(/[’‘']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function indexBible(books) {
  const out = [];
  books.forEach((chapters, b) => chapters.forEach((verses, c) => verses.forEach((text, v) => {
    if (text) out.push([b, c + 1, v + 1, ` ${plain(text)} `]);
  })));
  return out;
}

// One row per verse: every word in any order, with the exact phrase first.
export function searchBibles(indexes, query) {
  const phrase = plain(query);
  const words = phrase.split(' ').filter(Boolean);
  if (!words.length) return [];
  // Longer words match their endings too (shepherd, shepherds); "be" must not match "before".
  const wanted = words.map((w) => (w.length < 3 ? ` ${w} ` : ` ${w}`));
  const hits = new Map();
  for (const [key, list] of Object.entries(indexes)) {
    for (const [book, chapter, verse, text] of list) {
      if (!wanted.every((w) => text.includes(w))) continue;
      const id = book * 1e6 + chapter * 1e3 + verse;
      let hit = hits.get(id);
      if (!hit) hits.set(id, (hit = { book, chapter, verse, all: [], exact: [] }));
      hit.all.push(key);
      if (text.includes(` ${phrase}`)) hit.exact.push(key);
    }
  }
  return [...hits.values()]
    .map(({ book, chapter, verse, all, exact }) => ({ book, chapter, verse, exact: !!exact.length, in: exact.length ? exact : all }))
    .sort((a, b) => b.exact - a.exact || a.book - b.book || a.chapter - b.chapter || a.verse - b.verse);
}

export const wordsIn = (text) => text.split(/\s+/).filter(Boolean);

// Words first..last of a passage, line breaks kept, without the comma or colon the cut leaves dangling.
export function cutPassage(text, first, last) {
  const parts = text.trim().split(/(\s+)/);
  const cut = parts.slice(first * 2, last * 2 + 1).join('');
  return last * 2 + 1 < parts.length ? cut.replace(/[,;:—–-]+([”’]*)$/, '$1') : cut;
}

// A speech often opens in one verse and closes in another. One still open at the end is closed there;
// a mark with no partner goes, and so does one that would only wrap the whole passage.
export function pairQuotes(text) {
  const raw = [...text], c = [...raw];
  let open = -1;
  c.forEach((ch, i) => {
    if (ch === '“') open >= 0 ? (c[i] = '') : (open = i);
    if (ch === '”') open >= 0 ? (open = -1) : (c[i] = '');
  });
  // ’ is also an apostrophe: only one after punctuation closes a quotation.
  let inner = -1;
  c.forEach((ch, i) => {
    if (ch === '‘') inner = i;
    if (ch === '’' && /[.,!?;:—”]/.test(raw[i - 1] || '')) inner >= 0 ? (inner = -1) : (c[i] = '');
  });
  if (inner >= 0 && /’(?!\p{L})/u.test(c.slice(inner).join(''))) inner = -1;
  let end = '';
  for (const [at, mark] of [[inner, '’'], [open, '”']]) {
    if (at === 0) c[0] = '';
    else if (at > 0) end += mark;
  }
  return c.join('') + end;
}
