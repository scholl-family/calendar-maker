// Turns eBible.org USFM into the verse files in bible/. See bible/README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'bible');
const LINE = '\u0001';
const CHAPTER = '\u0002';
const VERSE = '\u0003';
const CODES = ('GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV').split(' ');

export function parseBook(usfm) {
  const text = usfm
    .replace(/\r/g, '')
    .replace(/\\(f|x)\b[\s\S]*?\\\1\*/g, '')
    // A psalm title can share its line with the verse number: keep the number, drop the title.
    .replace(/^\\d[ \t]+(\\v[ \t]+\d+).*$/gm, '$1')
    // Headings and titles are whole lines; a verse carries on after them.
    .replace(/^\\(?:id|ide|usfm|h|toc\d?|mt\d?|ms\d?|mr|s\d?|sr|r|d|sp|qa|rem|cl|cp)(?![a-z\d*]).*$/gm, '')
    .replace(/\\\+?w\s+([^|\\]*)(?:\|[^\\]*)?\\\+?w\*/g, '$1')
    .replace(/\\c\s+(\d+)/g, `${CHAPTER}$1${CHAPTER}`)
    .replace(/\\v\s+(\d+)\S*[ \t]?/g, `${VERSE}$1${VERSE}`)
    .replace(/\\qs\*/g, '')
    .replace(/\\(?:q\d?|qr|qc|qm\d?|qs)(?![a-z\d*])/g, LINE)
    .replace(/\\\+?[a-z]+\d?\*/g, '')
    .replace(/\\\+?[a-z]+\d?[ \t]?/g, '')
    .replace(/¶/g, '');

  const chapters = [];
  const parts = text.split(CHAPTER);
  for (let i = 1; i < parts.length; i += 2) {
    const verses = [];
    const bits = parts[i + 1].split(VERSE);
    for (let j = 1; j < bits.length; j += 2) {
      const number = +bits[j];
      // Stored by number: some translations leave verses out altogether.
      while (verses.length < number) verses.push('');
      verses[number - 1] = bits[j + 1].split(LINE).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
    }
    chapters[+parts[i] - 1] = verses;
  }
  return chapters;
}

// Stray marks in the publisher's USFM that its plain text edition does not have.
const tidyBSB = (v) => v.replace(/’’/g, '').replace(/ ?\. \. \./g, '');

function build(dir, name, source, tidy = (v) => v) {
  const byCode = new Map(fs.readdirSync(dir).filter((f) => f.endsWith('.usfm')).map((f) => {
    const usfm = fs.readFileSync(path.join(dir, f), 'utf8');
    return [usfm.match(/\\id\s+(\w{3})/)?.[1], usfm];
  }));
  const books = CODES.map((code) => {
    if (!byCode.has(code)) throw new Error(`${dir}: no book ${code}`);
    return parseBook(byCode.get(code)).map((chapter) => chapter.map(tidy));
  });
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ source, books }));
  const verses = books.flat(2);
  console.log(`${name}: ${books.flat().length} chapters, ${verses.length} verses, ${verses.filter((v) => !v).length} left out`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [bsb, kjv] = process.argv.slice(2);
  if (!bsb || !kjv) {
    console.error('Usage: node scripts/build-bible.js <bsb_usfm folder> <eng-kjv2006_usfm folder>');
    process.exit(1);
  }
  fs.mkdirSync(OUT, { recursive: true });
  build(bsb, 'bsb', 'Berean Standard Bible, public domain. bereanbible.com/bsb_usfm.zip, November 2026.', tidyBSB);
  build(kjv, 'kjv', 'King James Version, public domain outside the United Kingdom. eBible.org eng-kjv2006.');
}
