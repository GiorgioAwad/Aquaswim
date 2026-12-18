import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const headersFor = (source) => Object.fromEntries(
  config.headers.find((rule) => rule.source === source).headers.map(({ key, value }) => [key, value])
);

test('vercel.json reescribe /api/<ruta> y /api/<ruta>/<id> a la función única', () => {
  assert.deepEqual(config.rewrites, [
    { source: '/api/:route', destination: '/api?route=:route' },
    { source: '/api/:route/:id', destination: '/api?route=:route&id=:id' }
  ]);
});

test('la API no se indexa, no se guarda en caché y no se puede incrustar', () => {
  const api = headersFor('/api/:path*');
  assert.equal(api['X-Robots-Tag'], 'noindex, nofollow');
  assert.equal(api['Cache-Control'], 'no-store');
  assert.equal(api['Content-Security-Policy'], "default-src 'none'; frame-ancestors 'none'");
});

test('las imágenes subidas son inmutables: su nombre es su hash', () => {
  assert.equal(headersFor('/uploads/(.*)')['Cache-Control'], 'public, max-age=31536000, immutable');
});
