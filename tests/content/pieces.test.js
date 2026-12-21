import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite, section } from '../helpers.js';
import { SECTION_TYPES, sectionDefinition, normalizeContent, validateContent, sectionFields, collectImages } from '../../src/content/schema.js';
import { PIECES, piecesFor, defaultPieces, sectionPieces, pieceFields, sectionOnlyFields } from '../../src/content/pieces.js';

const CUSTOM = 'extra-0123456789ab';
const errorsOf = (site) => validateContent(normalizeContent(site)).errors;

test('cada tipo de sección tiene piezas y cada campo pertenece a una sola pieza o a los ajustes de la sección', () => {
  for (const type of [...Object.keys(SECTION_TYPES), CUSTOM]) {
    assert.ok(piecesFor(type).length, type);
    const keys = sectionDefinition(type).fields.map((field) => field.key);
    const owned = [...piecesFor(type).flatMap((piece) => piece.fields), ...sectionOnlyFields(type)];
    assert.deepEqual([...owned].sort(), [...keys].sort(), type);
    assert.equal(new Set(owned).size, owned.length, `${type}: campo repetido`);
    assert.deepEqual(defaultPieces(type).map((piece) => piece.ref), piecesFor(type).map((piece) => piece.id));
  }
  assert.deepEqual(Object.keys(PIECES).sort(), [...Object.keys(SECTION_TYPES), 'custom'].sort());
  assert.deepEqual(pieceFields('hero', 'buttons'), ['primaryCta', 'secondaryCta']);
  assert.deepEqual(pieceFields('hero', 'nada'), []);
});

test('migración: sin pieces se crean las de por defecto y blocks pasa a piezas libres', () => {
  const site = loadSite();
  for (const item of site.sections) assert.deepEqual(item.pieces, defaultPieces(item.type));
  const team = section(site, 'team');
  delete team.pieces;
  team.blocks = [{ text: 'a' }];
  const end = section(normalizeContent(site), 'team');
  assert.deepEqual(end.pieces.at(-1), { text: 'a' });
  assert.ok(!('blocks' in end) && !('blocksAt' in end));
  team.blocksAt = 'start';
  const start = section(normalizeContent(site), 'team');
  assert.deepEqual(start.pieces[0], { text: 'a' });
  assert.equal(start.pieces.length, defaultPieces('team').length + 1);
  const again = normalizeContent(normalizeContent(site));
  assert.deepEqual(again, normalizeContent(site));
  assert.deepEqual(sectionPieces({ type: 'team', blocks: [{ text: 'z' }] }).at(-1), { text: 'z' });
});

test('validación de pieces: refs, estilo, rol y límites', () => {
  const site = loadSite();
  const hero = section(site, 'hero');
  const at = `sections.${site.sections.indexOf(hero)}.pieces`;
  const check = (pieces) => { hero.pieces = pieces; return errorsOf(site).map((error) => error.path); };
  assert.deepEqual(check([{ ref: 'title' }, { ref: 'title' }]), [`${at}.1.ref`]);
  assert.deepEqual(check([{ ref: 'inventada' }]), [`${at}.0.ref`]);
  assert.deepEqual(check([{ ref: 'title', style: { size: 5 } }]), [`${at}.0.style.size`]);
  assert.deepEqual(check([{ ref: 'title', layout: { width: '3/4' } }]), [`${at}.0.layout.width`]);
  assert.deepEqual(check([{ ref: 'title', style: { color: '#123456' } }, { text: 'x', role: 'heading' }]), []);
  assert.deepEqual(check([{ text: 'x', role: 'enorme' }]), [`${at}.0.role`]);
  assert.deepEqual(check([{ image: '/logo.png', imageAlt: 'a', role: 'heading' }]), [`${at}.0.role`]);
  assert.deepEqual(check('no'), [at]);
  assert.ok(check(Array.from({ length: 41 }, () => ({ text: 'x' }))).includes(at));
});

test('una pieza quitada deja de exigir sus campos, que se conservan', () => {
  const site = loadSite();
  const hero = section(site, 'hero');
  hero.pieces = defaultPieces('hero').filter((piece) => piece.ref !== 'eyebrow' && piece.ref !== 'buttons');
  hero.eyebrow = '';
  const cta = hero.primaryCta;
  delete hero.primaryCta;
  assert.deepEqual(errorsOf(site), []);
  assert.ok(sectionFields(hero).find((field) => field.key === 'eyebrow').removed);
  hero.pieces.push({ ref: 'eyebrow' });
  assert.deepEqual(errorsOf(site).map((error) => error.path.split('.').pop()), ['eyebrow']);
  hero.pieces = defaultPieces('hero');
  assert.ok(errorsOf(site).some((error) => error.path.endsWith('.eyebrow')));
  hero.eyebrow = 'Ok';
  hero.primaryCta = cta;
  const stats = section(site, 'stats');
  stats.pieces = [];
  stats.items = [];
  assert.deepEqual(errorsOf(site), []);
  // el contenido conservado sigue validándose
  hero.pieces = defaultPieces('hero').filter((piece) => piece.ref !== 'eyebrow');
  hero.eyebrow = 'x'.repeat(200);
  assert.ok(errorsOf(site).some((error) => error.path.endsWith('.eyebrow')));
});

test('la sección personalizada con piezas libres no exige texto y collectImages ve las imágenes libres', () => {
  const site = loadSite();
  site.sections.push({ type: CUSTOM, visible: true, title: 'Hola', body: 'Texto', nav: { label: 'Hola', main: false, footer: false }, pieces: [{ ref: 'title' }, { image: '/uploads/a.webp', imageAlt: 'A' }] });
  const content = normalizeContent(site);
  assert.deepEqual(validateContent(content).errors, []);
  const index = content.sections.length - 1;
  assert.ok(collectImages(content).some(({ path }) => path === `sections.${index}.pieces.1.image`));
  content.sections[index].pieces = [{ ref: 'title' }, { ref: 'body' }];
  content.sections[index].body = '';
  assert.deepEqual(validateContent(content).errors.map((error) => error.path), [`sections.${index}.body`]);
});
