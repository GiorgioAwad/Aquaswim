import { test } from 'node:test';
import assert from 'node:assert/strict';
import { targetBox, uploadPathFor, MAX_SIDE, QUALITY, MAX_UPLOAD_BYTES } from '../../admin/src/lib/images.js';
import { uploadPath, MAX_IMAGE_BYTES } from '../../server/images.js';

test('los límites coinciden con la especificación y con el servidor', () => {
  assert.equal(MAX_SIDE, 2000);
  assert.equal(QUALITY, 0.82);
  assert.equal(MAX_UPLOAD_BYTES, MAX_IMAGE_BYTES);
});

test('targetBox reduce al lado máximo sin agrandar', () => {
  assert.deepEqual(targetBox(4000, 3000), { sx: 0, sy: 0, sw: 4000, sh: 3000, width: 2000, height: 1500 });
  assert.deepEqual(targetBox(1000, 3000), { sx: 0, sy: 0, sw: 1000, sh: 3000, width: 667, height: 2000 });
  assert.deepEqual(targetBox(800, 600), { sx: 0, sy: 0, sw: 800, sh: 600, width: 800, height: 600 });
});

test('targetBox recorta al centro y da el tamaño exacto pedido', () => {
  assert.deepEqual(targetBox(2400, 1600, { crop: [1200, 630] }), { sx: 0, sy: 170, sw: 2400, sh: 1260, width: 1200, height: 630 });
  assert.deepEqual(targetBox(1000, 1000, { crop: [1200, 630] }), { sx: 0, sy: 238, sw: 1000, sh: 525, width: 1200, height: 630 });
  assert.deepEqual(targetBox(3000, 1000, { crop: [1200, 630] }), { sx: 548, sy: 0, sw: 1905, sh: 1000, width: 1200, height: 630 });
});

test('uploadPathFor da la misma ruta que pondrá el servidor', async () => {
  const bytes = new TextEncoder().encode('RIFF0000WEBPdatos de prueba');
  assert.equal(await uploadPathFor(bytes, 'image/webp'), uploadPath(bytes, 'webp'));
  assert.equal(await uploadPathFor(bytes, 'image/jpeg'), uploadPath(bytes, 'jpeg'));
  assert.equal(await uploadPathFor(bytes, 'image/png'), uploadPath(bytes, 'png'));
});
