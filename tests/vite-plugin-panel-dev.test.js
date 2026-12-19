import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { toWebRequest, sendWebResponse } from '../vite-plugin-panel-dev.js';
import { createDevBackend, DEV_USERS } from './fakes/backend.js';

const nodeRequest = (method, url, headers, body) =>
  Object.assign(Readable.from(body ? [Buffer.from(body)] : []), { method, url, headers });

test('toWebRequest copia método, URL, cabeceras y cuerpo', async () => {
  const request = await toWebRequest(nodeRequest('POST', '/api/session?x=1', {
    host: 'localhost:5173',
    origin: 'http://localhost:5173',
    'content-type': 'application/json',
    connection: 'keep-alive'
  }, '{"a":1}'));
  assert.equal(request.url, 'http://localhost:5173/api/session?x=1');
  assert.equal(request.method, 'POST');
  assert.equal(request.headers.get('origin'), 'http://localhost:5173');
  assert.equal(request.headers.get('connection'), null);
  assert.deepEqual(await request.json(), { a: 1 });
});

test('toWebRequest no lee cuerpo en GET', async () => {
  const request = await toWebRequest(nodeRequest('GET', '/api/content', { host: 'localhost:5173', cookie: 'aq_session=x' }));
  assert.equal(request.method, 'GET');
  assert.equal(request.body, null);
  assert.equal(request.headers.get('cookie'), 'aq_session=x');
});

test('sendWebResponse copia estado, cabeceras, varias cookies y cuerpo', async () => {
  const headers = new Headers({ 'content-type': 'application/json' });
  headers.append('set-cookie', 'a=1');
  headers.append('set-cookie', 'b=2');
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = body; }
  };
  await sendWebResponse(res, new Response('{"ok":true}', { status: 201, headers }));
  assert.equal(res.statusCode, 201);
  assert.equal(res.headers['content-type'], 'application/json');
  assert.deepEqual(res.headers['set-cookie'], ['a=1', 'b=2']);
  assert.equal(res.body.toString(), '{"ok":true}');
});

test('el backend de desarrollo permite entrar, publicar y simula el despliegue', async () => {
  const { handle, github } = await createDevBackend({ deployDelayMs: 0 });
  const origin = 'http://localhost:5173';
  const login = await handle(new Request(`${origin}/api/session`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ username: DEV_USERS.admin.username, password: DEV_USERS.admin.password })
  }));
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const get = (path) => handle(new Request(`${origin}${path}`, { headers: { cookie } }));

  const { content, commit } = await (await get('/api/content')).json();
  content.sections[0].eyebrow = 'Otro antetítulo';
  const published = await (await handle(new Request(`${origin}/api/publish`, {
    method: 'POST',
    headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ content, baseCommit: commit, images: [] })
  }))).json();
  assert.equal(published.status, 'published');

  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal((await (await get(`/api/publish/${published.commit}`)).json()).state, 'ready');
  assert.match(github.fileBytes('content/site.json').toString('utf8'), /Otro antetítulo/);
  assert.equal(github.fileBytes('public/uploads/no-existe.webp'), null);
});

test('el editor de desarrollo también puede entrar', async () => {
  const { handle } = await createDevBackend({ deployDelayMs: 0 });
  const origin = 'http://localhost:5173';
  const response = await handle(new Request(`${origin}/api/session`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ username: DEV_USERS.editor.username, password: DEV_USERS.editor.password })
  }));
  assert.equal((await response.json()).user.role, 'editor');
});
