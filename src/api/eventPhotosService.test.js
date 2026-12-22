import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePhoto, photoFolder, PHOTO_BUCKET, MAX_PHOTO_SIZE } from './eventPhotosService.js';
test('Event photos use eurovision bucket and separate year folders', () => {
  assert.equal(PHOTO_BUCKET, 'eurovision');
  assert.equal(photoFolder(2026), 'gallery/2026/');
  assert.equal(photoFolder(2027), 'gallery/2027/');
  assert.throws(() => photoFolder('../2026'));
});
test('Only supported images of at most 50 MiB may upload', () => {
  assert.equal(validatePhoto({ type: 'image/jpeg', size: MAX_PHOTO_SIZE }), null);
  assert.match(validatePhoto({ type: 'image/jpeg', size: MAX_PHOTO_SIZE + 1 }), /50 MiB/);
  assert.match(validatePhoto({ type: 'text/html', size: 10 }), /JPEG/);
  assert.match(validatePhoto({ type: 'image/png', size: 0 }), /empty/);
});
