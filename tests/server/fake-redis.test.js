import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeRedis, createClock } from '../fakes/redis.js';

const setup = () => {
  const clock = createClock();
  return { clock, redis: createFakeRedis(clock) };
};

test('SET con EX vence según el reloj', async () => {
  const { clock, redis } = setup();
  assert.equal(await redis.command(['SET', 'k', 'v', 'EX', 10]), 'OK');
  assert.equal(await redis.command(['TTL', 'k']), 10);
  clock.advance(9);
  assert.equal(await redis.command(['GET', 'k']), 'v');
  clock.advance(1);
  assert.equal(await redis.command(['GET', 'k']), null);
  assert.equal(await redis.command(['TTL', 'k']), -2);
});

test('SET NX no pisa una clave existente', async () => {
  const { redis } = setup();
  assert.equal(await redis.command(['SET', 'k', 'uno', 'NX']), 'OK');
  assert.equal(await redis.command(['SET', 'k', 'dos', 'NX']), null);
  assert.equal(await redis.command(['GET', 'k']), 'uno');
});

test('INCR suma y conserva el vencimiento; EXPIRE y DEL', async () => {
  const { clock, redis } = setup();
  assert.deepEqual(await redis.pipeline([['SET', 'n', 0, 'EX', 5, 'NX'], ['INCR', 'n'], ['INCR', 'n']]), ['OK', 1, 2]);
  assert.equal(await redis.command(['TTL', 'n']), 5);
  assert.equal(await redis.command(['EXPIRE', 'n', 100]), 1);
  clock.advance(50);
  assert.equal(await redis.command(['GET', 'n']), '2');
  assert.equal(await redis.command(['DEL', 'n', 'otra']), 1);
  assert.equal(await redis.command(['EXPIRE', 'n', 10]), 0);
});

test('EXPIRE con NX solo pone vencimiento si la clave no tiene', async () => {
  const { clock, redis } = setup();
  await redis.command(['SET', 'k', 'v']);
  assert.equal(await redis.command(['EXPIRE', 'k', 10, 'NX']), 1);
  assert.equal(await redis.command(['TTL', 'k']), 10);
  clock.advance(4);
  assert.equal(await redis.command(['EXPIRE', 'k', 100, 'NX']), 0);
  assert.equal(await redis.command(['TTL', 'k']), 6);
  assert.equal(await redis.command(['EXPIRE', 'ausente', 10, 'NX']), 0);
});

test('listas: LPUSH, LTRIM y LRANGE', async () => {
  const { redis } = setup();
  await redis.command(['LPUSH', 'l', 'a']);
  await redis.command(['LPUSH', 'l', 'b']);
  assert.equal(await redis.command(['LPUSH', 'l', 'c']), 3);
  assert.deepEqual(await redis.command(['LRANGE', 'l', 0, -1]), ['c', 'b', 'a']);
  await redis.command(['LTRIM', 'l', 0, 1]);
  assert.deepEqual(await redis.command(['LRANGE', 'l', 0, 49]), ['c', 'b']);
  assert.deepEqual(await redis.command(['LRANGE', 'vacía', 0, -1]), []);
});

test('conjuntos: SADD, SMEMBERS y SREM', async () => {
  const { redis } = setup();
  assert.equal(await redis.command(['SADD', 's', 'a', 'b', 'a']), 2);
  assert.deepEqual((await redis.command(['SMEMBERS', 's'])).sort(), ['a', 'b']);
  assert.equal(await redis.command(['SREM', 's', 'a', 'x']), 1);
  assert.deepEqual(await redis.command(['SMEMBERS', 's']), ['b']);
  assert.deepEqual(await redis.command(['SMEMBERS', 'nada']), []);
});

test('keys lista solo las claves vigentes y un comando desconocido lanza', async () => {
  const { clock, redis } = setup();
  await redis.command(['SET', 'a', '1', 'EX', 1]);
  await redis.command(['SET', 'b', '2']);
  clock.advance(1);
  assert.deepEqual(redis.keys(), ['b']);
  await assert.rejects(redis.command(['FLUSHALL']), /no soportado/);
});
