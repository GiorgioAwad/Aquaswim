import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  imagePaths, uploadPendingImages, publishDraft, waitForDeploy, describePublishError,
  PUBLISH_FAILED, POLL_INTERVAL_MS, POLL_TIMEOUT_MS
} from '../../admin/src/lib/publisher.js';
import { ApiError, GENERIC_ERROR, OFFLINE_ERROR } from '../../admin/src/lib/api.js';
import { createMemoryImageStore } from '../fakes/image-store.js';
import { loadSite, section } from '../helpers.js';

const upload = (digit) => `/uploads/${digit.repeat(32)}.webp`;
const SHA = 'a'.repeat(40);

test('los tiempos de espera son los de la especificación', () => {
  assert.equal(POLL_INTERVAL_MS, 5000);
  assert.equal(POLL_TIMEOUT_MS, 300000);
});

test('imagePaths lista cada imagen del contenido una vez', () => {
  const content = loadSite();
  const programs = section(content, 'programs');
  programs.items[0].image = upload('1');
  programs.items[1].image = upload('1');
  const paths = imagePaths(content);
  assert.ok(paths.has(upload('1')));
  assert.ok(paths.has(section(content, 'hero').image));
});

test('sube solo las imágenes pendientes que el borrador usa, una vez cada una', async () => {
  const content = loadSite();
  const programs = section(content, 'programs');
  programs.items[0].image = upload('1');
  programs.items[1].image = upload('1');
  const used = new Blob(['a'], { type: 'image/webp' });
  const unused = new Blob(['b'], { type: 'image/webp' });
  const imageStore = createMemoryImageStore({ [upload('1')]: used, [upload('2')]: unused });
  const sent = [];
  const api = { uploadImage: async (blob) => { sent.push(blob); return { path: upload('1'), sha: SHA }; } };
  assert.deepEqual(await uploadPendingImages({ api, imageStore, content }), [{ path: upload('1'), sha: SHA }]);
  assert.deepEqual(sent, [used]);
});

test('si el servidor nombra distinto una imagen, la publicación se detiene', async () => {
  const content = loadSite();
  section(content, 'hero').image = upload('1');
  const imageStore = createMemoryImageStore({ [upload('1')]: new Blob(['a'], { type: 'image/webp' }) });
  const api = { uploadImage: async () => ({ path: upload('9'), sha: SHA }) };
  await assert.rejects(uploadPendingImages({ api, imageStore, content }), /llegó al servidor como/);
});

test('publishDraft avisa cada paso y manda el contenido, la versión de partida y las imágenes', async () => {
  const content = loadSite();
  const steps = [];
  let body;
  const api = {
    uploadImage: async () => assert.fail('no hay imágenes pendientes'),
    publish: async (request) => { body = request; return { status: 'published', commit: SHA, summary: ['Portada'] }; }
  };
  const result = await publishDraft({ api, imageStore: createMemoryImageStore(), content, baseCommit: 'b'.repeat(40), onStep: (step) => steps.push(step) });
  assert.deepEqual(steps, ['uploading', 'publishing']);
  assert.deepEqual(body, { content, baseCommit: 'b'.repeat(40), images: [] });
  assert.deepEqual(result, { status: 'published', commit: SHA, summary: ['Portada'] });
});

test('waitForDeploy consulta cada 5 s hasta que queda publicado e informa cada estado', async () => {
  const states = ['waiting', 'building', 'ready'];
  const seen = [];
  const sleeps = [];
  const api = { deployStatus: async (commit) => { assert.equal(commit, SHA); return { state: states.shift() }; } };
  const result = await waitForDeploy({ api, commit: SHA, onState: (state) => seen.push(state), sleep: async (ms) => { sleeps.push(ms); } });
  assert.equal(result, 'ready');
  assert.deepEqual(seen, ['waiting', 'building', 'ready']);
  assert.deepEqual(sleeps, [5000, 5000, 5000]);
});

test('waitForDeploy termina cuando el despliegue falla', async () => {
  const api = { deployStatus: async () => ({ state: 'failed' }) };
  assert.equal(await waitForDeploy({ api, commit: SHA, sleep: async () => {} }), 'failed');
});

test('waitForDeploy se rinde a los 5 minutos', async () => {
  let time = 0;
  const api = { deployStatus: async () => ({ state: 'building' }) };
  const result = await waitForDeploy({ api, commit: SHA, sleep: async (ms) => { time += ms; }, now: () => time });
  assert.equal(result, 'timeout');
  assert.equal(time, 300000);
});

test('waitForDeploy sigue esperando si una consulta falla, salvo que la sesión haya vencido', async () => {
  const answers = [new ApiError(503, 'x', { code: 'unavailable' }), { state: 'ready' }];
  const api = { deployStatus: async () => { const answer = answers.shift(); if (answer instanceof Error) throw answer; return answer; } };
  assert.equal(await waitForDeploy({ api, commit: SHA, sleep: async () => {} }), 'ready');
  const expired = new ApiError(401, 'x', { code: 'unauthenticated' });
  await assert.rejects(waitForDeploy({ api: { deployStatus: async () => { throw expired; } }, commit: SHA, sleep: async () => {} }), expired);
});

test('describePublishError dice qué mostrar ante cada error', () => {
  assert.deepEqual(describePublishError(new ApiError(409, 'x', { code: 'conflict' })), { kind: 'conflict' });
  const errors = [{ path: 'sections.0.eyebrow', message: 'Este campo es obligatorio.' }];
  assert.deepEqual(describePublishError(new ApiError(422, 'El contenido tiene errores.', { errors })), { kind: 'invalid', errors, message: 'El contenido tiene errores.' });
  assert.deepEqual(describePublishError(new ApiError(413, 'La imagen pesa más de 2 MB.')), { kind: 'message', message: 'La imagen pesa más de 2 MB.' });
  assert.deepEqual(describePublishError(new ApiError(0, OFFLINE_ERROR, { code: 'offline' })), { kind: 'message', message: OFFLINE_ERROR });
  assert.deepEqual(describePublishError(new ApiError(503, 'No se pudo completar.', { code: 'unavailable' })), { kind: 'message', message: PUBLISH_FAILED });
  assert.deepEqual(describePublishError(new ApiError(504, GENERIC_ERROR, { code: 'notJson' })), { kind: 'message', message: PUBLISH_FAILED });
  assert.deepEqual(describePublishError(new Error('raro')), { kind: 'message', message: PUBLISH_FAILED });
  assert.equal(PUBLISH_FAILED, 'No se pudo publicar, inténtalo en unos minutos.');
});
