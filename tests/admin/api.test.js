import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi, ApiError, GENERIC_ERROR, OFFLINE_ERROR } from '../../admin/src/lib/api.js';

const jsonResponse = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

function fakeFetch(respond) {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, ...options });
    return respond(url, options);
  };
  return { fetch, calls };
}

test('una petición JSON lleva método, ruta, cuerpo y la cookie del mismo origen', async () => {
  const { fetch, calls } = fakeFetch(() => jsonResponse(200, { user: { username: 'ana' } }));
  const api = createApi({ fetch });
  assert.deepEqual(await api.login('ana', 'secreta-123'), { user: { username: 'ana' } });
  assert.equal(calls[0].url, '/api/session');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].credentials, 'same-origin');
  assert.equal(calls[0].headers['content-type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].body), { username: 'ana', password: 'secreta-123' });
});

test('un GET no lleva cuerpo ni tipo de contenido', async () => {
  const { fetch, calls } = fakeFetch(() => jsonResponse(200, { content: {}, commit: 'x' }));
  await createApi({ fetch }).content();
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].url, '/api/content');
  assert.equal(calls[0].body, undefined);
  assert.deepEqual(calls[0].headers, {});
});

test('un error de la API trae su estado, su mensaje y la lista de errores', async () => {
  const { fetch } = fakeFetch(() => jsonResponse(422, { error: 'El contenido tiene errores.', errors: [{ path: 'a', message: 'b' }] }));
  const error = await createApi({ fetch }).publish({ content: {}, baseCommit: 'x', images: [] }).catch((failure) => failure);
  assert.ok(error instanceof ApiError);
  assert.equal(error.status, 422);
  assert.equal(error.message, 'El contenido tiene errores.');
  assert.equal(error.code, null);
  assert.deepEqual(error.errors, [{ path: 'a', message: 'b' }]);
});

test('el código del error se conserva', async () => {
  const { fetch } = fakeFetch(() => jsonResponse(409, { error: 'Alguien publicó cambios mientras editabas.', code: 'conflict' }));
  const error = await createApi({ fetch }).publish({ content: {}, baseCommit: 'x', images: [] }).catch((failure) => failure);
  assert.equal(error.code, 'conflict');
  assert.deepEqual(error.errors, []);
});

test('una respuesta que no es JSON da el mensaje genérico', async () => {
  const { fetch } = fakeFetch(() => new Response('<html>504</html>', { status: 504, headers: { 'content-type': 'text/html' } }));
  const error = await createApi({ fetch }).content().catch((failure) => failure);
  assert.equal(error.status, 504);
  assert.equal(error.message, GENERIC_ERROR);
  assert.equal(error.code, 'notJson');
});

test('sin conexión da un mensaje claro con estado 0', async () => {
  const fetch = async () => { throw new TypeError('Failed to fetch'); };
  const error = await createApi({ fetch }).session().catch((failure) => failure);
  assert.equal(error.status, 0);
  assert.equal(error.message, OFFLINE_ERROR);
  assert.equal(error.code, 'offline');
});

test('subir una imagen manda los bytes con su tipo', async () => {
  const { fetch, calls } = fakeFetch(() => jsonResponse(201, { path: '/uploads/x.webp', sha: 'y' }));
  const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' });
  assert.deepEqual(await createApi({ fetch }).uploadImage(blob), { path: '/uploads/x.webp', sha: 'y' });
  assert.equal(calls[0].url, '/api/images');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers['content-type'], 'image/webp');
  assert.equal(calls[0].body, blob);
});

test('los usuarios y las versiones van en la ruta', async () => {
  const { fetch, calls } = fakeFetch(() => jsonResponse(200, {}));
  const api = createApi({ fetch });
  await api.deleteUser('ana.maria');
  await api.resetPassword('ana.maria');
  await api.deployStatus('a'.repeat(40));
  await api.historyContent('b'.repeat(40));
  await api.createUser({ username: 'luis', name: 'Luis', role: 'editor' });
  assert.deepEqual(calls.map((call) => `${call.method} ${call.url}`), [
    'DELETE /api/users/ana.maria',
    'POST /api/users/ana.maria',
    `GET /api/publish/${'a'.repeat(40)}`,
    `GET /api/history/${'b'.repeat(40)}`,
    'POST /api/users'
  ]);
  assert.deepEqual(JSON.parse(calls[1].body), { action: 'resetPassword' });
  assert.deepEqual(JSON.parse(calls[4].body), { username: 'luis', name: 'Luis', role: 'editor' });
});
