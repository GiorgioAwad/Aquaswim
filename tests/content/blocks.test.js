import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKS, collectImages, normalizeContent, validateContent } from '../../src/content/schema.js';
import { defaultPieces, MAX_PIECES } from '../../src/content/pieces.js';
import { renderPage } from '../../src/render/index.js';
import { preparePreview, withImageUrls } from '../../admin/src/preview/prepare.js';
import { changeDetails } from '../../admin/src/lib/change-details.js';
import { transferContent } from '../../admin/src/lib/transfer.js';
import { loadSite, sectionIndex, section } from '../helpers.js';

test('los bloques se imprimen entre secciones, escapan texto y se ocultan con su sección', () => {
  const site = loadSite();
  const hero = section(site, 'hero');
  assert.deepEqual(normalizeContent(site), loadSite());
  const team = section(site, 'team');
  delete team.pieces; // migración de blocks antiguos
  team.blocks = [{ text: '  <Oferta>\r\nNueva  ' }, { image: '/uploads/nueva.webp', imageAlt: 'Foto "nueva"' }];
  const content = normalizeContent(site);
  assert.deepEqual(validateContent(content).errors, []);
  const { body } = renderPage(content);
  const start = body.indexOf('&lt;Oferta&gt;<br />Nueva');
  assert.ok(start > body.indexOf('id="equipo"'));
  assert.ok(body.indexOf('alt="Foto &quot;nueva&quot;"') > start);
  assert.ok(body.indexOf('id="videos"') > start);
  team.visible = false;
  assert.ok(!renderPage(site).body.includes('nueva.webp'));
  const index = sectionIndex(site, 'team');
  assert.ok(collectImages(content).some(({ path }) => path === 'sections.' + index + '.pieces.' + (defaultPieces('team').length + 1) + '.image'));
  const preview = withImageUrls(site, { '/uploads/nueva.webp': 'blob:local' });
});

test('las imágenes necesitan descripción y los bloques incompletos se pueden previsualizar', () => {
  const site = loadSite();
  const hero = section(site, 'hero');
  hero.pieces.push({ text: '' }, { image: '', imageAlt: '' });
  assert.equal(validateContent(site).errors.length, 3);
  assert.deepEqual(validateContent(preparePreview(site)).errors, []);
  for (const block of [{}, { text: 'Texto', image: '/logo.png' }, { image: 'https://example.org/x.png', imageAlt: 'Foto' },
    { image: '/logo.png' }, { text: 'x'.repeat(4001) }]) {
    hero.pieces = [...defaultPieces('hero'), block];
    assert.ok(validateContent(normalizeContent(site)).errors.length);
  }
  hero.pieces = [...defaultPieces('hero'), ...Array.from({ length: MAX_PIECES }, () => ({ text: 'Texto' }))];
  assert.ok(validateContent(site).errors.length);
});

test('mover piezas: las de plantilla pasan a libres y salen del origen; las libres se copian', () => {
  const site = normalizeContent(loadSite());
  const original = structuredClone(site);
  const team = sectionIndex(site, 'team');
  const location = sectionIndex(site, 'location');
  const hero = sectionIndex(site, 'hero');
  const piece = (content, index, ref) => content.sections[index].pieces.findIndex((item) => item.ref === ref);

  const photo = transferContent(site, { from: { section: team, piece: piece(site, team, 'photo') }, to: { section: location, position: 0 }, mode: 'move' });
  assert.equal(piece(photo, team, 'photo'), -1);
  assert.deepEqual(photo.sections[location].pieces[0], { image: section(site, 'team').image, imageAlt: section(site, 'team').imageAlt });
  assert.deepEqual(validateContent(photo).errors, []);

  const title = transferContent(site, { from: { section: hero, piece: piece(site, hero, 'title') }, to: { section: team }, mode: 'copy' });
  assert.equal(piece(title, hero, 'title'), -1, 'una pieza de plantilla siempre sale de su sección');
  assert.equal(title.sections[team].pieces.at(-1).role, 'heading');
  assert.match(title.sections[team].pieces.at(-1).text, new RegExp(section(site, 'hero').titleLine1));

  const free = title.sections[team].pieces.length - 1;
  const copied = transferContent(title, { from: { section: team, piece: free }, to: { section: location }, mode: 'copy' });
  assert.equal(copied.sections[team].pieces.length, title.sections[team].pieces.length);
  assert.deepEqual(copied.sections[location].pieces.at(-1), title.sections[team].pieces.at(-1));

  const figures = piece(site, sectionIndex(site, 'stats'), 'figures');
  assert.equal(transferContent(site, { from: { section: sectionIndex(site, 'stats'), piece: figures }, to: { section: team } }), site, 'los componentes no salen de su sección');
  assert.deepEqual(site, original);
});
