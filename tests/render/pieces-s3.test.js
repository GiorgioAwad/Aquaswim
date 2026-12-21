import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite, section } from '../helpers.js';
import { renderPage as render } from '../../src/render/index.js';
import { sectionPieces } from '../../src/content/pieces.js';
const renderPage = (content) => render(content).body;

const CUSTOM = 'extra-0123456789ab';
const withPieces = (content, type, pieces) => ({
  ...content,
  sections: content.sections.map((item) => (item.type === type ? { ...item, pieces } : item))
});
const customSection = (extra = {}) => ({
  type: CUSTOM, visible: true, title: 'Mi título', body: 'Uno\n\nDos', image: '/media/x.jpg', imageAlt: 'x', ...extra
});

test('el contenido actual conserva ids, anclas y aria de resources, location, signup y custom', () => {
  const content = loadSite();
  content.sections.push(customSection());
  const html = renderPage(content);
  for (const needle of [
    'aria-labelledby="resources-title"', 'id="resources-title"',
    'id="sede"', 'aria-labelledby="location-title"', 'id="location-title"', 'data-parallax="0.1"',
    'id="inscripciones"', 'aria-labelledby="signup-title"', 'id="signup-title"', 'id="program"',
    `id="${CUSTOM}"`, `aria-labelledby="${CUSTOM}-title"`, `id="${CUSTOM}-title"`,
    'class="location-summary"', 'class="signup-copy"', 'class="resources-heading"'
  ]) assert.ok(html.includes(needle), needle);
});

test('quitar el título quita el aria-labelledby de la sección', () => {
  const content = loadSite();
  content.sections.push(customSection({ pieces: [{ ref: 'body' }] }));
  for (const [type, needle] of [['resources', 'resources-title'], ['signup', 'signup-title'], ['location', 'location-title']]) {
    const own = section(content, type);
    const ref = type === 'location' ? 'city' : 'title';
    const html = renderPage(withPieces(content, type, sectionPieces(own).filter((piece) => piece.ref !== ref)));
    assert.ok(!html.includes(needle), type);
  }
  assert.ok(!renderPage(content).includes(`${CUSTOM}-title`));
});

test('reordenar y quitar piezas no deja envoltorios vacíos ni rompe el HTML', () => {
  const content = loadSite();
  // location: sin eyebrow/ciudad/dirección/botón no hay resumen ni pin; el mapa sigue.
  const onlyMap = renderPage(withPieces(content, 'location', [{ ref: 'map' }]));
  assert.ok(onlyMap.includes('location-map') && !onlyMap.includes('location-summary') && !onlyMap.includes('location-pin'));
  // sin foto la sección no reserva su columna
  const noPhoto = renderPage(withPieces(content, 'location', [{ ref: 'city' }, { ref: 'map' }]));
  assert.ok(noPhoto.includes('location location-no-photo') && !noPhoto.includes('location-photo'));
  // la pieza libre separa dos tramos: dos resúmenes
  const split = renderPage(withPieces(content, 'location', [{ ref: 'eyebrow' }, { text: 'Hola' }, { ref: 'city' }]));
  assert.equal(split.split('class="location-summary"').length - 1, 2);
  // resources: enlaces antes que el título
  const swapped = renderPage(withPieces(content, 'resources', [{ ref: 'links' }, { ref: 'title' }]));
  assert.ok(swapped.indexOf('resource-links') < swapped.indexOf('id="resources-title"'));
  // signup: solo el formulario → sin bloque de texto
  const formOnly = renderPage(withPieces(content, 'signup', [{ ref: 'form' }]));
  assert.ok(formOnly.includes('signup-form') && !formOnly.includes('signup-copy'));
  // custom: solo la foto
  const c = customSection({ pieces: [{ ref: 'photo' }] });
  const photoOnly = renderPage({ ...content, sections: [...content.sections, c] });
  assert.ok(photoOnly.includes('src="/media/x.jpg"') && !photoOnly.includes(`${CUSTOM}-title`));
});

test('el estilo de una pieza se aplica al texto principal de cada pieza de texto', () => {
  const content = loadSite();
  const style = { size: 30, color: '#ff0000', weight: 700 };
  const check = (html, ref) => {
    const tag = html.match(new RegExp(`<div class="piece piece-${ref} [^"]*"[^>]*style="[^"]*"`, 'g'))?.find((t) => t.includes('font-size'));
    assert.ok(tag && ['has-size', 'has-color', 'has-weight'].every((cls) => tag.includes(cls)), ref);
  };
  const s = (type, refs) => withPieces(content, type, refs.map((ref) => ({ ref, style })));
  check(renderPage(s('resources', ['eyebrow', 'title', 'links'])), 'title');
  check(renderPage(s('location', ['eyebrow', 'city', 'address'])), 'city');
  check(renderPage(s('location', ['eyebrow', 'city', 'address'])), 'address');
  check(renderPage(s('signup', ['eyebrow', 'title', 'intro', 'form'])), 'intro');
  const c = customSection({ pieces: [{ ref: 'title', style }, { ref: 'body', style }] });
  const html = renderPage({ ...content, sections: [...content.sections, c] });
  check(html, 'title');
  check(html, 'body');
});
