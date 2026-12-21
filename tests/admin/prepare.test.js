import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preparePreview, withImageUrls, visibleSectionIndexes } from '../../admin/src/preview/prepare.js';
import { validateContent } from '../../src/content/schema.js';
import { MESSAGE, fromSameOrigin } from '../../admin/src/preview/protocol.js';
import { loadSite, section, sectionIndex } from '../helpers.js';

const pending = `/uploads/${'a'.repeat(32)}.webp`;

test('la vista previa completa solo la copia y permite seguir editando mientras faltan datos', () => {
  const content = loadSite();
  assert.equal(preparePreview(content), content);
  section(content, 'hero').titleLine1 = '';
  section(content, 'programs').items[1].formUrl = 'enlace incompleto';
  section(content, 'reels').items[0].image = '';
  content.sections.push({
    type: 'extra-abcdef123456', title: 'Agenda', body: '', visible: true,
    nav: { label: 'Agenda', main: true, footer: false }
  });
  const before = structuredClone(content);
  const preview = preparePreview(content);
  assert.deepEqual(validateContent(preview).errors, []);
  assert.equal(preview.sections.at(-1).title, 'Agenda');
  assert.equal(section(preview, 'programs').items[1].formUrl, '#inicio');
  assert.deepEqual(content, before);
  assert.equal(validateContent(content).errors.length, 4);
});

test('una estructura sin portada no se pasa al render', () => {
  const content = loadSite();
  content.sections.shift();
  assert.equal(preparePreview(content), null);
});

test('withImageUrls cambia solo las imágenes pendientes y no toca el original', () => {
  const content = loadSite();
  section(content, 'hero').image = pending;
  section(content, 'programs').items[1].image = pending;
  const result = withImageUrls(content, { [pending]: 'blob:http://localhost/123' });
  assert.equal(section(result, 'hero').image, 'blob:http://localhost/123');
  assert.equal(section(result, 'programs').items[1].image, 'blob:http://localhost/123');
  assert.equal(section(result, 'programs').items[0].image, section(content, 'programs').items[0].image);
  assert.equal(section(content, 'hero').image, pending);
  assert.equal(result.sections[sectionIndex(content, 'team')], content.sections[sectionIndex(content, 'team')]);
});

test('withImageUrls sin imágenes pendientes devuelve el mismo contenido', () => {
  const content = loadSite();
  assert.equal(withImageUrls(content, {}), content);
});

test('visibleSectionIndexes da el índice de cada sección visible, en orden', () => {
  const content = loadSite();
  section(content, 'programs').visible = false;
  const indexes = visibleSectionIndexes(content);
  assert.equal(indexes.length, content.sections.length - 1);
  assert.ok(!indexes.includes(sectionIndex(content, 'programs')));
  assert.deepEqual(indexes, [...indexes].sort((a, b) => a - b));
});

test('los mensajes solo se aceptan del mismo origen y con el prefijo aq:', () => {
  const origin = 'http://localhost:5173';
  assert.equal(MESSAGE.render, 'aq:render');
  assert.equal(fromSameOrigin({ origin, data: { type: MESSAGE.pick } }, origin), true);
  assert.equal(fromSameOrigin({ origin: 'https://otro.sitio', data: { type: MESSAGE.pick } }, origin), false);
  assert.equal(fromSameOrigin({ origin, data: { type: 'otro' } }, origin), false);
  assert.equal(fromSameOrigin({ origin, data: null }, origin), false);
});
