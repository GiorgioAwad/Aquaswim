import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../../scripts/create-admin.mjs', import.meta.url));
const NO_REDIS = { UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' };
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, ...NO_REDIS } });

test('sin argumentos muestra cómo se usa', () => {
  const result = run([]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Uso: npm run admin:create -- <usuario> "<Nombre completo>"/);
});

test('sin las variables de Redis explica cuáles faltan', () => {
  const result = run(['giorgio', 'Giorgio', 'Awad']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /UPSTASH_REDIS_REST_URL/);
});
