import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReel } from '../../src/content/reel.js';
import { fetchReelCover } from '../../server/reel-cover.js';
import { MAX_IMAGE_BYTES } from '../../server/images.js';

const code = 'DbUTPzYRWLS';
const image = () => new Response(Uint8Array.of(255, 216, 255, 1), { headers: { 'content-type': 'image/jpeg' } });
const cdn = 'https://scontent.cdninstagram.com/v/cover.jpg';

test('acepta enlaces de Instagram con parámetros, perfil y código antiguo', () => {
  for (const link of [code, 'https://instagram.com/reel/' + code + '/?igsh=x', 'www.instagram.com/cdaquaswim/reels/' + code, 'https://m.instagram.com/p/' + code + '/']) {
    assert.equal(parseReel(link), code);
  }
  for (const link of ['https://instagram.com.example.org/reel/' + code, 'https://instagram.com/cuenta/', 'https://instagram.com/reel/abc/', 'javascript:alert(1)']) {
    assert.equal(parseReel(link), null);
  }
});

test('obtiene bytes de la CDN sin pasar la URL temporal al navegador', async () => {
  const calls = [];
  const result = await fetchReelCover(code, async (url, options) => {
    calls.push(url);
    assert.equal(options.redirect, 'manual');
    return url === cdn ? image() : Response.redirect(cdn);
  });
  assert.equal(calls.length, 2);
  assert.equal(result.headers.get('content-type'), 'image/jpeg');
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.equal((await result.arrayBuffer()).byteLength, 4);
});

test('recurre a la imagen pública del reel si no hay miniatura directa', async () => {
  const result = await fetchReelCover(code, async (url) => {
    if (url.includes('/media/')) return new Response('', { status: 404 });
    if (url.includes('/reel/')) return new Response('<meta property="og:image" content="' + cdn + '?a=1&amp;b=2">');
    assert.equal(url, cdn + '?a=1&b=2');
    return image();
  });
  assert.equal(result.status, 200);
});

test('rechaza enlaces externos, respuestas grandes y datos que no son imágenes', async () => {
  let requests = 0;
  const forbidden = async (url) => {
    requests++;
    assert.equal(new URL(url).hostname, 'www.instagram.com');
    return Response.redirect('https://cdninstagram.com.ejemplo.com/image.png');
  };
  await assert.rejects(fetchReelCover('../test', forbidden), { status: 422 });
  assert.equal(requests, 0);
  await assert.rejects(fetchReelCover(code, forbidden), { status: 422 });
  assert.equal(requests, 2);
  for (const body of ['error', new Uint8Array(MAX_IMAGE_BYTES + 1)]) {
    await assert.rejects(fetchReelCover(code, async () =>
      new Response(body, { headers: { 'content-type': 'image/jpeg' } })), { status: 422 });
  }
});
