import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite, section } from '../helpers.js';
import { render as method, renderers as methodR } from '../../src/render/sections/method.js';
import { render as team, renderers as teamR } from '../../src/render/sections/team.js';
import { render as reels, renderers as reelsR } from '../../src/render/sections/reels.js';
import { defaultPieces } from '../../src/content/pieces.js';

const run = (fn, type, mutate = () => {}) => {
  const content = loadSite();
  const sec = section(content, type);
  mutate(sec, content);
  return fn(sec, { content, nextAnchor: null });
};

test('method, team y reels exportan un renderer por cada pieza de plantilla', () => {
  for (const [type, r] of [['method', methodR], ['team', teamR], ['reels', reelsR]]) {
    assert.deepEqual(Object.keys(r).sort(), defaultPieces(type).map((p) => p.ref).sort());
  }
});

test('conservan ids, anclas y aria con el contenido actual', () => {
  const m = run(method, 'method');
  assert.match(m, /id="metodologia" aria-labelledby="method-title"/);
  assert.ok(m.includes('id="method-title"') && m.includes('class="container pieces"'));
  const t = run(team, 'team');
  assert.match(t, /id="equipo" aria-labelledby="coach-title"/);
  assert.ok(t.includes('class="coach-portrait reveal"') && t.includes('id="coach-title"'));
  const r = run(reels, 'reels');
  assert.match(r, /id="videos" aria-labelledby="reels-title"/);
  assert.ok(r.includes('data-reel="') && r.includes('class="reel-footer reveal"'));
});

test('quitar la pieza del título quita aria-labelledby; el orden manda', () => {
  for (const [fn, type] of [[method, 'method'], [team, 'team'], [reels, 'reels']]) {
    const html = run(fn, type, (sec) => { sec.pieces = defaultPieces(type).filter((p) => p.ref !== 'title').reverse(); });
    assert.ok(!html.includes('aria-labelledby'));
  }
  const html = run(reels, 'reels', (sec) => { sec.pieces = [{ ref: 'more' }, { ref: 'reels' }]; });
  assert.ok(html.indexOf('reel-footer') < html.indexOf('reel-grid'));
});

test('el estilo se aplica al texto principal y las piezas libres se dibujan en su sitio', () => {
  const html = run(method, 'method', (sec) => {
    sec.pieces = [{ ref: 'intro', style: { color: '#112233', size: 22 } }, { text: 'Libre' }, { ref: 'principles' }];
  });
  assert.match(html, /class="piece piece-intro has-size has-color" style="[^"]*color:#112233/);
  assert.ok(html.indexOf('Libre') < html.indexOf('method-principles'));
  assert.ok(!html.includes('method-title'));
});

test('reels sin Instagram omite la pieza «more»', () => {
  const html = run(reels, 'reels', (sec, content) => { content.settings.social.instagram = ''; });
  assert.ok(!html.includes('piece-more'));
});
