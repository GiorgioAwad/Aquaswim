import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage, RENDERERS } from '../../src/render/index.js';
import { SECTION_TYPES } from '../../src/content/schema.js';
import { loadSite, section } from '../helpers.js';

test('hay un render para cada tipo de sección del esquema', () => {
  assert.deepEqual(Object.keys(RENDERERS).sort(), Object.keys(SECTION_TYPES).sort());
});

test('la página respeta el orden de las secciones y omite las ocultas', () => {
  const content = loadSite();
  section(content, 'method').visible = false;
  const reels = content.sections.findIndex((item) => item.type === 'reels');
  const [moved] = content.sections.splice(reels, 1);
  content.sections.splice(2, 0, moved);
  const { body } = renderPage(content);
  assert.ok(!body.includes('id="metodologia"'));
  assert.ok(body.indexOf('id="videos"') < body.indexOf('id="programas"'));
  assert.ok(body.includes('<a class="scroll-cue" href="#videos" aria-label="Ver videos">'));
});

test('el cuerpo incluye la estructura común una sola vez', () => {
  const { body, head } = renderPage(loadSite());
  for (const marker of ['class="skip-link"', '<header class="site-header">', '<main id="contenido">', '<footer class="site-footer">', 'class="floating-whatsapp"', 'id="reel-dialog"']) {
    assert.equal(body.split(marker).length - 1, 1, marker);
  }
  assert.ok(head.startsWith('<title>'));
});
