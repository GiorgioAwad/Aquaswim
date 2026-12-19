import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRedis, RedisError } from '../../server/redis.js';

function fakeFetch(responses) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: JSON.parse(init.body) });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return new Response(JSON.stringify(next.body), { status: next.status ?? 200 });
  };
  return { fetch, calls };
}

test('command envía el comando como JSON con el token', async () => {
  const { fetch, calls } = fakeFetch([{ body: { result: 'OK' } }]);
  const redis = createRedis({ url: 'https://r.upstash.io/', token: 'tok', fetch });
  assert.equal(await redis.command(['SET', 'k', 'v', 'EX', 60]), 'OK');
  assert.equal(calls[0].url, 'https://r.upstash.io');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers.authorization, 'Bearer tok');
  assert.deepEqual(calls[0].body, ['SET', 'k', 'v', 'EX', '60']);
});

test('pipeline usa /pipeline y devuelve los resultados en orden', async () => {
  const { fetch, calls } = fakeFetch([{ body: [{ result: 1 }, { result: null }] }]);
  const redis = createRedis({ url: 'https://r.upstash.io', token: 'tok', fetch });
  assert.deepEqual(await redis.pipeline([['INCR', 'a'], ['GET', 'b']]), [1, null]);
  assert.equal(calls[0].url, 'https://r.upstash.io/pipeline');
  assert.deepEqual(calls[0].body, [['INCR', 'a'], ['GET', 'b']]);
});

test('un pipeline vacío no llama a Redis', async () => {
  const { fetch, calls } = fakeFetch([]);
  const redis = createRedis({ url: 'https://r.upstash.io', token: 'tok', fetch });
  assert.deepEqual(await redis.pipeline([]), []);
  assert.equal(calls.length, 0);
});

test('un error de Redis lanza RedisError con su mensaje', async () => {
  const { fetch } = fakeFetch([
    { status: 400, body: { error: 'ERR wrong number of arguments' } },
    { body: [{ result: 'OK' }, { error: 'ERR value is not an integer' }] }
  ]);
  const redis = createRedis({ url: 'https://r.upstash.io', token: 'tok', fetch });
  await assert.rejects(redis.command(['SET']), (error) => error instanceof RedisError && /wrong number/.test(error.message));
  await assert.rejects(redis.pipeline([['SET', 'a', 'b'], ['INCR', 'a']]), RedisError);
});

test('si Redis no responde lanza RedisError', async () => {
  const { fetch } = fakeFetch([new TypeError('fetch failed')]);
  const redis = createRedis({ url: 'https://r.upstash.io', token: 'tok', fetch });
  await assert.rejects(redis.command(['GET', 'a']), (error) => error instanceof RedisError && /no responde/.test(error.message));
});

// AbortSignal.timeout no mantiene vivo el proceso: este temporizador sí, hasta que vence.
const hangs = (init) => new Promise((_, reject) => {
  const keepAlive = setTimeout(() => {}, 5000);
  init.signal.addEventListener('abort', () => {
    clearTimeout(keepAlive);
    reject(init.signal.reason);
  });
});

test('pasa una señal de timeout a fetch', async () => {
  let signal;
  const fetch = async (url, init) => {
    signal = init.signal;
    return new Response(JSON.stringify({ result: 'OK' }));
  };
  await createRedis({ url: 'https://r.upstash.io', token: 'tok', fetch }).command(['PING']);
  assert.ok(signal instanceof AbortSignal);
});

test('si Redis nunca responde, vence el tiempo y lanza RedisError', async () => {
  const redis = createRedis({ url: 'https://r.upstash.io', token: 'tok', timeoutMs: 20, fetch: async (url, init) => hangs(init) });
  await assert.rejects(redis.command(['GET', 'k']), (error) => error instanceof RedisError);
  await assert.rejects(redis.pipeline([['GET', 'k']]), (error) => error instanceof RedisError);
});

test('un AbortError o TimeoutError de fetch se convierte en RedisError', async () => {
  for (const name of ['AbortError', 'TimeoutError']) {
    const fetch = async () => { throw new DOMException('tiempo agotado', name); };
    const redis = createRedis({ url: 'https://r.upstash.io', token: 'tok', fetch });
    await assert.rejects(redis.command(['GET', 'k']), (error) => error instanceof RedisError);
  }
});
