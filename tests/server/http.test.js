import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HttpError, json, readJson, readBytes, readCookie, sessionCookie, clearedSessionCookie,
  checkOrigin, clientIp, COOKIE_MAX_AGE_SECONDS
} from '../../server/http.js';

const SITE = 'https://www.corporacionaquaswim.com';
const request = (method, { headers = {}, body, url = `${SITE}/api/session` } = {}) =>
  new Request(url, { method, headers, body });

test('json responde con no-store, noindex y las cabeceras extra', async () => {
  const response = json(201, { ok: true }, { 'set-cookie': 'a=b' });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('set-cookie'), 'a=b');
  assert.deepEqual(await response.json(), { ok: true });
});

test('HttpError guarda el estado y los detalles', () => {
  const error = new HttpError(409, 'Conflicto.', { code: 'conflict' });
  assert.ok(error instanceof Error);
  assert.equal(error.status, 409);
  assert.equal(error.message, 'Conflicto.');
  assert.deepEqual(error.details, { code: 'conflict' });
  assert.deepEqual(new HttpError(400, 'x').details, {});
});

test('readJson exige JSON válido dentro del límite', async () => {
  const jsonHeaders = { 'content-type': 'application/json' };
  assert.deepEqual(await readJson(request('POST', { headers: jsonHeaders, body: '{"a":1}' }), 100), { a: 1 });
  await assert.rejects(readJson(request('POST', { headers: { 'content-type': 'text/plain' }, body: '{}' }), 100), { status: 415 });
  await assert.rejects(readJson(request('POST', { headers: jsonHeaders, body: '{malo' }), 100), { status: 400 });
  await assert.rejects(
    readJson(request('POST', { headers: jsonHeaders, body: JSON.stringify({ a: 'x'.repeat(200) }) }), 100),
    { status: 413 }
  );
});

test('readBytes devuelve los bytes y rechaza lo que pasa del límite', async () => {
  const bytes = await readBytes(request('POST', { body: 'abc' }), 10);
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes.length, 3);
  await assert.rejects(readBytes(request('POST', { body: 'x'.repeat(20) }), 10, 'Muy grande.'), { status: 413, message: 'Muy grande.' });
  await assert.rejects(
    readBytes(request('POST', { headers: { 'content-length': '20' }, body: 'x'.repeat(20) }), 10),
    { status: 413, message: 'La petición es demasiado grande.' }
  );
});

test('readCookie encuentra la cookie por nombre', () => {
  const withCookies = request('GET', { headers: { cookie: 'otra=1; aq_session=tok-en_1; x=2' } });
  assert.equal(readCookie(withCookies, 'aq_session'), 'tok-en_1');
  assert.equal(readCookie(request('GET'), 'aq_session'), null);
});

test('la cookie de sesión es HttpOnly, Secure, SameSite=Strict y Path=/', () => {
  const cookie = sessionCookie('abc');
  for (const part of ['aq_session=abc', 'Path=/', 'HttpOnly', 'Secure', 'SameSite=Strict', `Max-Age=${COOKIE_MAX_AGE_SECONDS}`]) {
    assert.ok(cookie.includes(part), part);
  }
  assert.equal(COOKIE_MAX_AGE_SECONDS, 604800);
  assert.ok(clearedSessionCookie().startsWith('aq_session=;'));
  assert.ok(clearedSessionCookie().includes('Max-Age=0'));
});

test('checkOrigin exige el origen del sitio en las peticiones que modifican', () => {
  assert.doesNotThrow(() => checkOrigin(request('GET'), SITE));
  assert.doesNotThrow(() => checkOrigin(request('POST', { headers: { origin: SITE } }), SITE));
  const preview = 'https://aquaswim-git-panel.vercel.app';
  assert.doesNotThrow(() => checkOrigin(request('POST', { url: `${preview}/api/session`, headers: { origin: preview } }), SITE));
  assert.throws(() => checkOrigin(request('POST'), SITE), { status: 403 });
  assert.throws(() => checkOrigin(request('DELETE', { headers: { origin: 'https://evil.com' } }), SITE), { status: 403 });
  assert.throws(() => checkOrigin(request('POST', { headers: { origin: 'null' } }), null), { status: 403 });
});

test('clientIp toma la primera IP de x-forwarded-for', () => {
  assert.equal(clientIp(request('GET', { headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' } })), '1.2.3.4');
  assert.equal(clientIp(request('GET', { headers: { 'x-real-ip': '5.6.7.8' } })), '5.6.7.8');
  assert.equal(clientIp(request('GET')), 'desconocida');
});
