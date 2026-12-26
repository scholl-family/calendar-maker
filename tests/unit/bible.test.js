import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BOOKS, checkRef, cutPassage, indexBible, pairQuotes, parseQuery, passage, refLabel, searchBibles, stepVerse, wordSpan, wordsIn } from '../../js/core/bible.js';
import { freeSpot } from '../../js/core/arrange.js';
import { parseBook } from '../../scripts/build-bible.js';

const load = (name) => JSON.parse(fs.readFileSync(new URL(`../../bible/${name}.json`, import.meta.url))).books;
const bsb = load('bsb');
const kjv = load('kjv');
const book = (name) => BOOKS.findIndex((b) => b.name === name);
const at = (books, name, chapter, verse) => books[book(name)][chapter - 1][verse - 1];

test('both Bibles have every book, chapter and verse number', () => {
  assert.equal(BOOKS.length, 66);
  assert.equal(BOOKS[book('Song of Solomon')].keys[0], 'songofsolomon');
  for (const books of [bsb, kjv]) {
    assert.equal(books.length, 66);
    assert.equal(books.flat().length, 1189);
    assert.equal(books.flat(2).length, 31102);
    assert.ok(books.flat(2).every((v) => !/[\\|{}]|\s\s|^\s|\s$/.test(v)), 'no markup left in the words');
  }
  assert.deepEqual(bsb.map((b) => b.map((c) => c.length)), kjv.map((b) => b.map((c) => c.length)));
});

test('verses keep their numbers around the ones a Bible leaves out', () => {
  assert.equal(at(bsb, 'Matthew', 17, 21), '');
  assert.match(at(bsb, 'Matthew', 17, 22), /gathered together in Galilee/);
  assert.match(at(kjv, 'Matthew', 17, 21), /prayer and fasting/);
  assert.equal(bsb.flat(2).filter((v) => !v).length, 16);
  assert.equal(kjv.flat(2).filter((v) => !v).length, 0);
});

test('psalm headings are not part of the verse, and poetry keeps its lines', () => {
  assert.equal(at(bsb, 'Psalms', 23, 1), 'The LORD is my shepherd;\nI shall not want.');
  assert.equal(at(kjv, 'Psalms', 23, 1), 'The LORD is my shepherd; I shall not want.');
  assert.ok(bsb[book('Psalms')].every((chapter) => chapter[0]));
  assert.equal(at(bsb, 'Exodus', 20, 26).includes('’’'), false);
});

test('the converter stores verses by number and drops notes and headings', () => {
  const chapters = parseBook('\\c 1\n\\s1 Heading\n\\p \\v 1 One\\f + \\fr 1:1 \\ft note\\f* here\n\\d \\v 2 A title.\n\\q1 Two\n\\q2 lines\n\\sp Speaker\n\\q1 carry on\n\\p \\v 4 \\w Four|strong="H1"\\w* \\add is\\add* here');
  assert.deepEqual(chapters, [['One here', 'Two\nlines\ncarry on', '', 'Four is here']]);
});

test('typed places are understood', () => {
  const ref = (text) => {
    const q = parseQuery(text);
    return q.kind === 'ref' ? [BOOKS[q.book].name, q.chapter, q.from, q.to] : q;
  };
  assert.deepEqual(ref('John 3:16'), ['John', 3, 16, 16]);
  assert.deepEqual(ref('john 3 16.'), ['John', 3, 16, 16]);
  assert.deepEqual(ref('ps 23'), ['Psalms', 23, null, null]);
  assert.deepEqual(ref('Psalm one hundred nineteen verse one hundred five'), ['Psalms', 119, 105, 105]);
  assert.deepEqual(ref('1 cor 13:4-7'), ['1 Corinthians', 13, 4, 7]);
  assert.deepEqual(ref('First Corinthians chapter 13 verses 4 through 7'), ['1 Corinthians', 13, 4, 7]);
  assert.deepEqual(ref('John chapter three verse sixteen'), ['John', 3, 16, 16]);
  assert.deepEqual(ref('Song of Songs 2:1'), ['Song of Solomon', 2, 1, 1]);
  assert.deepEqual(ref('Proverbs 3 5 6'), ['Proverbs', 3, 5, 6]);
  assert.deepEqual(ref('1 john 4 7 8'), ['1 John', 4, 7, 8]);
  assert.deepEqual(ref('Jude 24-25'), ['Jude', 1, 24, 25]);
  assert.deepEqual(ref('Jude 1'), ['Jude', 1, null, null]);
  assert.deepEqual(ref('Revelations 21:4'), ['Revelation', 21, 4, 4]);
  assert.equal(parseQuery('Phillipians 4:13').kind, 'suggest');
  assert.equal(parseQuery('Jhon 3:16').book, book('John'));
  assert.equal(parseQuery('John 3:16-4:2').kind, 'error');
  assert.equal(parseQuery('3:16').kind, 'error');
});

test('words are searched, and a book name also offers the book', () => {
  assert.deepEqual(parseQuery('still waters'), { kind: 'words', words: 'still waters', book: null, near: null });
  assert.equal(parseQuery('Mark').book, book('Mark'));
  assert.equal(parseQuery('mark').kind, 'words');
  assert.equal(parseQuery('Phillipians').near, book('Philippians'));
  for (const word of ['love', 'peace', 'grace', 'hope', 'joy', 'is', 'am', 'the lord is my shepherd']) {
    const q = parseQuery(word);
    assert.equal(q.kind, 'words', word);
    assert.equal(q.book, null, word);
    assert.equal(q.near, null, word);
  }
});

test('out of range says how much there is', () => {
  const check = (text) => checkRef(bsb, parseQuery(text));
  assert.equal(check('John 3:99').error, 'John 3 has 36 verses.');
  assert.equal(check('John 30:1').error, 'John has 21 chapters.');
  assert.equal(check('Jude 99').error, 'Jude has 25 verses.');
  assert.equal(check('John 3:35-99').to, 36);
});

test('references read the way Bibles print them', () => {
  const label = (text) => {
    const r = checkRef(bsb, parseQuery(text));
    return refLabel(r, bsb[r.book][r.chapter - 1].length);
  };
  assert.equal(label('psalms 23:2'), 'Psalm 23:2');
  assert.equal(label('ps 23'), 'Psalm 23');
  assert.equal(label('ps 23:1-6'), 'Psalm 23');
  assert.equal(label('john 3:16-18'), 'John 3:16–18');
  assert.equal(label('jude 24-25'), 'Jude 24–25');
});

test('a passage runs prose together and keeps poetry on its lines', () => {
  const ref = (text) => checkRef(bsb, parseQuery(text));
  assert.equal(passage(bsb, ref('ps 23:2-3')).split('\n').length, 5);
  assert.equal(passage(bsb, ref('john 3:16-17')).includes('\n'), false);
  assert.equal(passage(bsb, ref('matt 17:21')), '');
  const verses = bsb[book('Matthew')][16];
  assert.equal(stepVerse(verses, 20, 1), 22);
  assert.equal(stepVerse(verses, 22, -1), 20);
  assert.equal(stepVerse(verses, verses.length, 1), null);
});

test('search finds the King James wording she remembers', () => {
  const indexes = { bsb: indexBible(bsb), kjv: indexBible(kjv) };
  const [first] = searchBibles(indexes, 'still waters');
  assert.deepEqual([BOOKS[first.book].name, first.chapter, first.verse, first.in], ['Psalms', 23, 2, ['kjv']]);
  const [shepherd] = searchBibles(indexes, 'The Lord is my shepherd');
  assert.deepEqual([shepherd.chapter, shepherd.verse, shepherd.in], [23, 1, ['bsb', 'kjv']]);
  assert.deepEqual(searchBibles(indexes, 'zzzz'), []);
  assert.deepEqual(searchBibles(indexes, '  '), []);
});

test('part of a passage keeps its lines and drops the comma left by the cut', () => {
  const verse = 'This is the day which the LORD hath made; we will rejoice.';
  assert.equal(cutPassage(verse, 0, 8), 'This is the day which the LORD hath made');
  assert.equal(cutPassage(verse, 9, 11), 'we will rejoice.');
  assert.equal(cutPassage(verse, 0, wordsIn(verse).length - 1), verse);
  assert.equal(cutPassage('The LORD is my shepherd;\nI shall not want.\nHe makes', 3, 8), 'my shepherd;\nI shall not want.');
  assert.equal(cutPassage('“I am the life,” He said.', 0, 3), '“I am the life”');
});

test('the reference names only the verses whose words are kept', () => {
  const psalm = bsb[book('Psalms')][22];
  assert.deepEqual(wordSpan(psalm, { from: 1, to: 4 }), { from: 1, to: 4 });
  assert.deepEqual(wordSpan(psalm, { from: 1, to: 4 }, { first: 9, last: 16 }), { from: 2, to: 2 });
  assert.deepEqual(wordSpan(psalm, { from: 1, to: 4 }, { first: 3, last: 12 }), { from: 1, to: 2 });
  const matthew = bsb[book('Matthew')][16];
  assert.deepEqual(wordSpan(matthew, { from: 20, to: 21 }), { from: 20, to: 20 });
  assert.equal(wordSpan(matthew, { from: 21, to: 21 }), null);
});

test('a verse goes over a photo rather than over a title', () => {
  const photo = [0, 0, 1000, 600], title = [300, 640, 400, 60];
  const at = freeSpot([photo, title], 600, 160, [0, 0, 1000, 800], [title]);
  assert.ok(at.y + 160 <= 640, JSON.stringify(at));
});

test('quote marks always come in pairs on the page', () => {
  assert.equal(pairQuotes('one of your hired servants.”’'), 'one of your hired servants.');
  assert.equal(pairQuotes('Jesus answered, “I am the way.'), 'Jesus answered, “I am the way.”');
  assert.equal(pairQuotes('“Be still, and know.'), 'Be still, and know.');
  assert.equal(pairQuotes('we will serve the LORD!”'), 'we will serve the LORD!');
  assert.equal(pairQuotes('He said, “Go.” Peter’s boat'), 'He said, “Go.” Peter’s boat');
  assert.equal(pairQuotes('God said, “Say: ‘I AM has sent me.'), 'God said, “Say: ‘I AM has sent me.’”');
});

test('the ways people write a verse all find it', () => {
  const place = (q) => {
    const r = parseQuery(q);
    return [r.kind, BOOKS[r.book]?.name, r.chapter, r.from, r.to, r.tr];
  };
  for (const q of ['John 3:16 KJV', 'John 3:16 (King James)']) assert.deepEqual(place(q), ['ref', 'John', 3, 16, 16, 'kjv'], q);
  for (const q of ['St. John 3:16', 'John 3, 16', 'John 3 v. 16', 'John 3:16b', 'John 3:16 NIV', 'John chapter 3, verse 16']) {
    assert.deepEqual(place(q), ['ref', 'John', 3, 16, 16, null], q);
  }
  for (const q of ['John 3:16, 17', 'John 3:17-16', 'John 3:16 and 17']) assert.deepEqual(place(q), ['ref', 'John', 3, 16, 17, null], q);
  for (const q of ['Jude verses 24-25', 'Jude 24, 25']) assert.deepEqual(place(q), ['ref', 'Jude', 1, 24, 25, null], q);
  assert.match(parseQuery('Psalm 23:1, 4').message, /in a row/);
  assert.match(parseQuery('John verse 16').message, /Which chapter/);
  for (const q of ['is one', 'chosen one', 'times seven']) assert.equal(parseQuery(q).kind, 'words', q);
  assert.equal(BOOKS[parseQuery('First John').book].name, '1 John');
});
