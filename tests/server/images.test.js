import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectImageType, uploadPath, uploadKey, storeImage, storePdf, MAX_IMAGE_BYTES, UPLOAD_TTL_SECONDS } from '../../server/images.js';
import { IMAGE_PATH } from '../../src/content/schema.js';
import { MAX_PDF_BYTES } from '../../src/content/pdf.js';
import { createFakeRedis, createClock } from '../fakes/redis.js';

const bytes = (...parts) => new Uint8Array(parts.flatMap((part) => (typeof part === 'string' ? [...Buffer.from(part)] : [...part])));
const WEBP = bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 ', new Array(16).fill(0));
const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0], new Array(16).fill(0));
const PNG = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], new Array(16).fill(0));
const SHA = 'f'.repeat(40);

test('detectImageType reconoce WebP, JPEG y PNG por los bytes', () => {
  assert.equal(detectImageType(WEBP), 'webp');
  assert.equal(detectImageType(JPEG), 'jpeg');
  assert.equal(detectImageType(PNG), 'png');
});

test('detectImageType rechaza otros formatos', () => {
  for (const other of [bytes('GIF89a', new Array(10).fill(0)), bytes('<svg xmlns="x"></svg>'), new Uint8Array(), bytes('RIFF', [0, 0, 0, 0], 'AVI LIST')]) {
    assert.equal(detectImageType(other), null);
  }
});

test('uploadPath nombra por hash con la extensión del tipo', () => {
  const path = uploadPath(WEBP, 'webp');
  assert.match(path, /^\/uploads\/[0-9a-f]{32}\.webp$/);
  assert.equal(uploadPath(WEBP, 'webp'), path);
  assert.notEqual(uploadPath(bytes(WEBP, [1]), 'webp'), path);
  assert.ok(IMAGE_PATH.test(path));
  assert.ok(uploadPath(JPEG, 'jpeg').endsWith('.jpg'));
  assert.ok(uploadPath(PNG, 'png').endsWith('.png'));
  assert.equal(uploadKey(SHA), `upload:${SHA}`);
});

test('storeImage crea el blob y lo anota en Redis por 24 horas', async () => {
  const redis = createFakeRedis(createClock());
  const blobs = [];
  const github = { createBlob: async (data) => { blobs.push(data); return SHA; } };
  const result = await storeImage(WEBP, { github, redis });
  assert.deepEqual(result, { path: uploadPath(WEBP, 'webp'), sha: SHA });
  assert.deepEqual(blobs, [WEBP]);
  assert.equal(UPLOAD_TTL_SECONDS, 86400);
  assert.equal(await redis.command(['GET', uploadKey(SHA)]), result.path);
  assert.equal(await redis.command(['TTL', uploadKey(SHA)]), 86400);
});

test('storeImage rechaza vacías, pesadas y de otro tipo sin llamar a GitHub', async () => {
  const redis = createFakeRedis();
  const github = { createBlob: async () => assert.fail('no debe subir') };
  assert.equal(MAX_IMAGE_BYTES, 2 * 1024 * 1024);
  await assert.rejects(storeImage(new Uint8Array(), { github, redis }), { status: 400 });
  await assert.rejects(storeImage(new Uint8Array(MAX_IMAGE_BYTES + 1), { github, redis }), { status: 413 });
  await assert.rejects(storeImage(bytes('GIF89a', new Array(10).fill(0)), { github, redis }), { status: 415 });
});

test('storePdf rechaza otros formatos, documentos truncados y archivos que exceden el límite', async () => {
  const redis = createFakeRedis();
  const github = { createBlob: async () => assert.fail('no debe subir') };
  await assert.rejects(storePdf(PNG, { github, redis }), { status: 415 });
  await assert.rejects(storePdf(bytes('%PDF-1.4\n'), { github, redis }), { status: 415 });
  await assert.rejects(storePdf(new Uint8Array(MAX_PDF_BYTES + 1), { github, redis }), { status: 413 });
});
