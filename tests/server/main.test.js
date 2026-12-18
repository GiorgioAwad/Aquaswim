import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAppFromEnv } from '../../server/main.js';
import api from '../../api/index.js';

const FULL = {
  GITHUB_TOKEN: 'gh-token',
  GITHUB_REPO: 'GiorgioAwad/Aquaswim',
  CONTENT_BRANCH: 'panel-pruebas',
  UPSTASH_REDIS_REST_URL: 'https://r.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'redis-token'
};

test('sin configuración responde 500 notConfigured', async (t) => {
  t.mock.method(console, 'error', () => {});
  const handle = createAppFromEnv({});
  const response = await handle(new Request('https://www.corporacionaquaswim.com/api/session'));
  assert.equal(response.status, 500);
  assert.equal((await response.json()).code, 'notConfigured');
});

test('con la configuración completa arma la app sin llamar a la red', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('sin red'); });
  const handle = createAppFromEnv(FULL);
  const response = await handle(new Request('https://www.corporacionaquaswim.com/api/nada'));
  assert.equal(response.status, 404);
  assert.equal(fetch.mock.callCount(), 0);
});

test('api/index.js exporta un manejador fetch', () => {
  assert.equal(typeof api.fetch, 'function');
});
