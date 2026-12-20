import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const headersFor = (source) => Object.fromEntries(
  config.headers.find((rule) => rule.source === source).headers.map(({ key, value }) => [key, value])
);

test('vercel.json sirve el panel en /admin y reescribe la API a la función única', () => {
  assert.deepEqual(config.rewrites, [
    { source: '/admin', destination: '/admin/index.html' },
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

test('el panel no se indexa y tiene una CSP estricta que permite su vista previa', () => {
  const admin = headersFor('/admin/:path*');
  assert.equal(admin['X-Robots-Tag'], 'noindex, nofollow');
  assert.equal(admin['Referrer-Policy'], 'same-origin');
  assert.equal(
    admin['Content-Security-Policy'],
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' blob: data:; frame-src 'self' https://www.google.com; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"
  );
});
