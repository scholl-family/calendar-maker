import test from 'node:test';
import assert from 'node:assert/strict';

import { datedFields, readExif, readPhotoMeta } from '../../js/core/photo-meta.js';
import { coverScale } from '../../js/ui/picture.js';
import { exifBlock } from '../exif-fixture.js';

test('readExif prefers the date the photo was taken over the date it was edited', () => {
  assert.deepEqual(readExif(exifBlock()), { taken: '2025-06-14', camera: 'Apple iPhone 15' });
  assert.deepEqual(readExif(exifBlock({ le: false })), { taken: '2025-06-14', camera: 'Apple iPhone 15' });
});

test('readExif does not repeat the maker when the model already names it', () => {
  assert.equal(readExif(exifBlock({ make: 'Canon', model: 'Canon EOS R6' })).camera, 'Canon EOS R6');
});

test('readExif returns nothing for files without photo details', () => {
  assert.deepEqual(readExif(new Uint8Array([0xff, 0xd8, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])), {});
  assert.deepEqual(readExif(new Uint8Array(0)), {});
});

test('datedFields feeds the month filter from a typed date', () => {
  assert.deepEqual(datedFields('2024-12-25'), { taken: '2024-12-25', takenYear: 2024, takenMonth: 11 });
  assert.deepEqual(datedFields(''), {});
});

test('readPhotoMeta ignores a file date that is only the moment it was picked', async () => {
  const now = Date.UTC(2026, 11, 14);
  const fresh = new File([new Uint8Array(20)], 'image.jpg', { lastModified: now - 1000 });
  assert.deepEqual(await readPhotoMeta(fresh, now), {});
  const old = new File([new Uint8Array(20)], 'image.jpg', { lastModified: Date.UTC(2025, 2, 15, 12) });
  assert.equal((await readPhotoMeta(old, now)).takenMonth, 2);
  const tagged = new File([exifBlock()], 'image.jpg', { lastModified: now });
  assert.equal((await readPhotoMeta(tagged, now)).taken, '2025-06-14');
});

test('coverScale grows a tilted picture just enough to fill its frame', () => {
  assert.equal(coverScale(400, 300, 0), 1);
  const k = coverScale(400, 300, 10);
  const a = 10 * Math.PI / 180;
  assert.ok(400 * k * Math.cos(a) - 300 * k * Math.sin(a) >= 0);
  assert.ok(Math.abs(k - (Math.cos(a) + (4 / 3) * Math.sin(a))) < 1e-9);
});
