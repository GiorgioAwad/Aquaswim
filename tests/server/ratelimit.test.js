import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLoginLimiter, LOGIN_MAX_FAILURES, LOGIN_WINDOW_SECONDS } from '../../server/ratelimit.js';
import { createFakeRedis, createClock } from '../fakes/redis.js';

const setup = () => {
  const clock = createClock();
  return { clock, limiter: createLoginLimiter(createFakeRedis(clock)) };
};

test('bloquea al quinto fallo del mismo usuario', async () => {
  const { limiter } = setup();
  assert.equal(LOGIN_MAX_FAILURES, 5);
  for (let index = 0; index < 4; index += 1) await limiter.recordFailure('ana', `10.0.0.${index}`);
  assert.equal(await limiter.isBlocked('ana', '10.0.0.9'), false);
  await limiter.recordFailure('ana', '10.0.0.4');
  assert.equal(await limiter.isBlocked('ana', '10.0.0.9'), true);
  assert.equal(await limiter.isBlocked('luis', '10.0.0.9'), false);
});

test('bloquea por IP aunque cambie el usuario', async () => {
  const { limiter } = setup();
  for (const user of ['a1', 'a2', 'a3', 'a4', 'a5']) await limiter.recordFailure(user, '1.2.3.4');
  assert.equal(await limiter.isBlocked('otro', '1.2.3.4'), true);
  assert.equal(await limiter.isBlocked('otro', '5.6.7.8'), false);
});

test('el bloqueo dura 15 minutos desde el primer fallo', async () => {
  const { clock, limiter } = setup();
  assert.equal(LOGIN_WINDOW_SECONDS, 900);
  for (let index = 0; index < 5; index += 1) await limiter.recordFailure('ana', '1.2.3.4');
  clock.advance(899);
  assert.equal(await limiter.isBlocked('ana', '1.2.3.4'), true);
  clock.advance(1);
  assert.equal(await limiter.isBlocked('ana', '1.2.3.4'), false);
});

test('reset limpia el contador del usuario pero no el de la IP', async () => {
  const { limiter } = setup();
  for (let index = 0; index < 5; index += 1) await limiter.recordFailure('ana', '1.2.3.4');
  await limiter.reset('ana');
  assert.equal(await limiter.isBlocked('ana', '5.6.7.8'), false);
  assert.equal(await limiter.isBlocked('ana', '1.2.3.4'), true);
});

test('una clave existente sin vencimiento recibe uno tras un fallo', async () => {
  const clock = createClock();
  const redis = createFakeRedis(clock);
  const limiter = createLoginLimiter(redis);
  await redis.command(['SET', 'ratelimit:user:ana', 3]);
  assert.equal(await redis.command(['TTL', 'ratelimit:user:ana']), -1);
  await limiter.recordFailure('ana', '1.2.3.4');
  assert.equal(await redis.command(['TTL', 'ratelimit:user:ana']), 900);
  assert.equal(await redis.command(['GET', 'ratelimit:user:ana']), '4');
});

test('los fallos sucesivos no reinician el vencimiento', async () => {
  const clock = createClock();
  const redis = createFakeRedis(clock);
  const limiter = createLoginLimiter(redis);
  await limiter.recordFailure('ana', '1.2.3.4');
  clock.advance(300);
  await limiter.recordFailure('ana', '1.2.3.4');
  assert.equal(await redis.command(['TTL', 'ratelimit:user:ana']), 600);
});
