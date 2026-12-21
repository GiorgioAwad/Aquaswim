import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite, section } from '../helpers.js';
import { renderPage } from '../../src/render/index.js';
import { normalizeContent } from '../../src/content/schema.js';

const page = (site) => renderPage(normalizeContent(site)).body;
const originals = new WeakMap();
const pick = (site, type, ...refs) => {
  const target = section(site, type);
  if (!originals.has(target)) originals.set(target, target.pieces);
  const all = originals.get(target);
  target.pieces = refs.map((ref) => (typeof ref === 'string' ? all.find((piece) => piece.ref === ref) : ref));
  return target;
};

test('stats: la cifra se dibuja en su pieza, se puede quitar y llevar texto libre', () => {
  const site = loadSite();
  assert.match(page(site), /class="piece piece-figures"><div class="stats-card reveal">/);
  pick(site, 'stats', { text: 'Antes' }, 'figures');
  const body = page(site);
  assert.ok(body.indexOf('Antes') < body.indexOf('stats-card'));
  pick(site, 'stats', { text: 'Solo' });
  const solo = page(site);
  assert.ok(!solo.includes('class="stats-card') && solo.includes('Solo'));
});

test('stats: el estilo de la pieza se aplica en su contenedor', () => {
  const site = loadSite();
  const target = section(site, 'stats');
  target.pieces = [{ ref: 'figures', style: { color: '#112233' } }];
  assert.match(page(site), /class="piece piece-figures has-color" style="color:#112233"/);
});

test('programs: reordena, quita piezas y conserva el id solo con el título', () => {
  const site = loadSite();
  pick(site, 'programs', 'cards', 'title');
  let body = page(site);
  assert.ok(body.indexOf('program-grid') < body.indexOf('id="programs-title"'));
  assert.ok(body.includes('id="programas" aria-labelledby="programs-title"'));
  pick(site, 'programs', 'eyebrow', 'cards');
  body = page(site);
  assert.ok(!body.includes('programs-title') && body.includes('program-grid'));
  pick(site, 'programs', 'intro');
  body = page(site);
  assert.ok(!body.includes('program-grid') && body.includes('piece-intro'));
});

test('programs: el estilo llega a cada pieza de texto', () => {
  const site = loadSite();
  section(site, 'programs').pieces.find((piece) => piece.ref === 'title').style = { size: 30, align: 'left' };
  assert.match(page(site), /class="piece piece-title has-size has-align" style="font-size:30px;text-align:left"><h2 id="programs-title"/);
});

test('institutional: reordenar o quitar piezas no rompe ni duplica ids ni anclas', () => {
  const site = loadSite();
  pick(site, 'institutional', 'recognitions', 'objectives', 'title', { text: 'Libre' }, 'identity');
  let body = page(site);
  assert.ok(body.indexOf('class="recognition') < body.indexOf('class="objectives') && body.indexOf('class="objectives') < body.indexOf('id="institutional-title"'));
  assert.ok(body.includes('id="institucional" aria-labelledby="institutional-title"'));
  assert.ok(!body.includes('values-title') && body.includes('Libre'));
  pick(site, 'institutional', 'values', 'intro');
  body = page(site);
  assert.equal(body.match(/id="values-title"/g).length, 1);
  assert.ok(!body.includes('institutional-title') && !body.includes('id="institucional" aria-labelledby'));
  assert.ok(!body.includes('identity-grid') && !body.includes('class="recognition'));
});

test('institutional: títulos, introducción y estilo con su layout por defecto', () => {
  const site = loadSite();
  section(site, 'institutional').pieces.find((piece) => piece.ref === 'intro').style = { color: '#abcdef' };
  const body = page(site);
  assert.match(body, /class="piece piece-eyebrow w-1-2"/);
  assert.match(body, /class="piece piece-title w-1-2"/);
  assert.match(body, /class="piece piece-intro w-1-2 v-end has-color" style="color:#abcdef"/);
});
