import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionStore, SESSION_TTL_SECONDS } from '../../server/sessions.js';
import { createFakeRedis, createClock } from '../fakes/redis.js';

const HOUR = 60 * 60;
const setup = () => {
  const clock = createClock();
  const redis = createFakeRedis(clock);
  return { clock, redis, sessions: createSessionStore(redis) };
};

test('create entrega un token de 32 bytes y Redis guarda solo su hash', async () => {
  const { redis, sessions } = setup();
  const token = await sessions.create('ana');
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await sessions.get(token), 'ana');
  assert.ok(redis.keys().every((key) => !key.includes(token)));
  assert.ok(redis.keys().some((key) => /^session:[0-9a-f]{64}$/.test(key)));
});

test('la sesión vence tras 12 horas sin uso', async () => {
  const { clock, sessions } = setup();
  assert.equal(SESSION_TTL_SECONDS, 12 * HOUR);
  const token = await sessions.create('ana');
  clock.advance(12 * HOUR + 1);
  assert.equal(await sessions.get(token), null);
});

test('cada uso extiende la sesión otras 12 horas', async () => {
  const { clock, sessions } = setup();
  const token = await sessions.create('ana');
  clock.advance(11 * HOUR);
  assert.equal(await sessions.get(token), 'ana');
  clock.advance(11 * HOUR);
  assert.equal(await sessions.get(token), 'ana');
  clock.advance(12 * HOUR + 1);
  assert.equal(await sessions.get(token), null);
});

test('destroy cierra solo esa sesión', async () => {
  const { sessions } = setup();
  const first = await sessions.create('ana');
  const second = await sessions.create('ana');
  await sessions.destroy(first);
  assert.equal(await sessions.get(first), null);
  assert.equal(await sessions.get(second), 'ana');
});

test('destroyAll cierra todas las sesiones del usuario y no las de otros', async () => {
  const { sessions } = setup();
  const first = await sessions.create('ana');
  const second = await sessions.create('ana');
  const other = await sessions.create('luis');
  await sessions.destroyAll('ana');
  assert.equal(await sessions.get(first), null);
  assert.equal(await sessions.get(second), null);
  assert.equal(await sessions.get(other), 'luis');
});

test('un token mal formado devuelve null y no lanza', async () => {
  const { sessions } = setup();
  for (const bad of [undefined, '', 'corto', `${'a'.repeat(42)}!`]) {
    assert.equal(await sessions.get(bad), null, String(bad));
    await sessions.destroy(bad);
  }
});
