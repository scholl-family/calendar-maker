import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { LESSONS } from '../../js/core/lessons.js';
import { tips } from '../../js/core/tips.js';

const here = p => new URL(`../../${p}`, import.meta.url);

test('every lesson has a unique id, an example picture and a page to try it on', () => {
  assert.equal(new Set(LESSONS.map(l => l.id)).size, LESSONS.length);
  for (const l of LESSONS) {
    assert.ok(fs.existsSync(here(`examples/bennett/photos/${l.pic}`)), `${l.id} picture ${l.pic}`);
    assert.ok(Number.isInteger(l.page) && l.page >= 0 && l.page <= 15, `${l.id} page`);
    assert.ok(l.title && l.where && l.learn && l.tryIt, `${l.id} words`);
  }
});

test('a ready lesson ships its video, poster, captions and chapters', () => {
  const ready = LESSONS.filter(l => l.ready);
  assert.ok(ready.length >= 1);
  for (const l of ready) {
    for (const f of ['lesson.mp4', 'poster.jpg', 'captions.vtt', 'lesson.json']) {
      assert.ok(fs.existsSync(here(`lessons/${l.id}/${f}`)), `${l.id}/${f}`);
    }
    assert.match(fs.readFileSync(here(`lessons/${l.id}/captions.vtt`), 'utf8'), /^WEBVTT/);
    const info = JSON.parse(fs.readFileSync(here(`lessons/${l.id}/lesson.json`), 'utf8'));
    const times = info.chapters.map(c => c.t);
    assert.deepEqual(times, [...times].sort((a, b) => a - b), `${l.id} chapters in order`);
    assert.ok(times.every(t => t >= 0 && t < info.length));
    // June and Ben carry every lesson; a grandchild (Owen, O) may call out once, as in a cold open.
    assert.ok(info.transcript.length > 0 && info.transcript.every(t => ['J', 'B', 'O'].includes(t.who)));
    assert.equal(info.transcript.find(t => t.who !== 'O').who, 'J', `${l.id}: June speaks first at the table`);
    assert.ok(l.notes?.length >= 3, `${l.id}: June's notes`);
  }
});

test('Ben\'s tips have a picture for every topic and point only at real lessons', () => {
  for (const touch of [false, true]) {
    const all = tips(touch);
    assert.equal(all.length, 8);
    for (const [name, pic, , items] of all) {
      assert.ok(fs.existsSync(here(`examples/bennett/photos/${pic}`)), `${name} picture`);
      assert.ok(items.length >= 1);
      for (const [q, a, n] of items) {
        assert.ok(q.endsWith('?') && a, q);
        if (n) assert.ok(LESSONS[n - 1], `${q} points at lesson ${n}`);
      }
    }
  }
  assert.doesNotMatch(JSON.stringify(tips(true)), /on the right|on the left|Double-click/, 'iPad tips name the iPad places');
});
