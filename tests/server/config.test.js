import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig, loadRedisConfig } from '../../server/config.js';

const FULL = {
  GITHUB_TOKEN: 'gh-token',
  GITHUB_REPO: 'GiorgioAwad/Aquaswim',
  CONTENT_BRANCH: 'panel-pruebas',
  SITE_ORIGIN: 'https://www.corporacionaquaswim.com/',
  UPSTASH_REDIS_REST_URL: 'https://r.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'redis-token'
};

test('loadConfig lee todas las variables', () => {
  assert.deepEqual(loadConfig(FULL), {
    github: { token: 'gh-token', owner: 'GiorgioAwad', repo: 'Aquaswim' },
    contentBranch: 'panel-pruebas',
    siteOrigin: 'https://www.corporacionaquaswim.com',
    redis: { url: 'https://r.upstash.io', token: 'redis-token' }
  });
});

test('acepta los nombres KV_REST_API_* que pone el Marketplace', () => {
  const env = { ...FULL, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: 'https://kv.upstash.io', KV_REST_API_TOKEN: 'kv' };
  assert.deepEqual(loadConfig(env).redis, { url: 'https://kv.upstash.io', token: 'kv' });
});

test('lista todas las variables que faltan, CONTENT_BRANCH incluida', () => {
  assert.throws(() => loadConfig({}), (error) =>
    ['GITHUB_TOKEN', 'GITHUB_REPO', 'CONTENT_BRANCH', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']
      .every((name) => error.message.includes(name)));
});

test('SITE_ORIGIN es opcional', () => {
  const { SITE_ORIGIN, ...env } = FULL;
  assert.equal(loadConfig(env).siteOrigin, null);
});

test('GITHUB_REPO debe tener la forma dueño/repositorio', () => {
  assert.throws(() => loadConfig({ ...FULL, GITHUB_REPO: 'Aquaswim' }), /dueño\/repositorio/);
});

test('loadRedisConfig solo exige las variables de Redis', () => {
  assert.deepEqual(loadRedisConfig({ KV_REST_API_URL: 'https://kv.upstash.io', KV_REST_API_TOKEN: 'kv' }), { url: 'https://kv.upstash.io', token: 'kv' });
  assert.throws(() => loadRedisConfig({}), /UPSTASH_REDIS_REST_URL/);
});
