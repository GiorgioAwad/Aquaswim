import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderHead, structuredData } from '../../src/render/head.js';
import { loadSite, section } from '../helpers.js';

test('renderHead escribe título, descripción y etiquetas sociales', () => {
  const head = renderHead(loadSite());
  assert.ok(head.includes('<title>Clases de natación en Medellín para niños y adultos | Aquaswim</title>'));
  assert.ok(head.includes('<meta name="description" content="Clases de natación para niños desde los 4 años'));
  assert.ok(head.includes('<meta property="og:image" content="https://www.corporacionaquaswim.com/og-image.jpg" />'));
  assert.ok(head.includes('<meta name="twitter:title" content="Aquaswim | Clases de natación en Medellín" />'));
});

test('renderHead escapa el contenido', () => {
  const content = loadSite();
  content.settings.seo.title = 'A "B" <C>';
  assert.ok(renderHead(content).includes('<title>A &quot;B&quot; &lt;C&gt;</title>'));
});

test('el JSON-LD no puede cerrar la etiqueta script', () => {
  const content = loadSite();
  content.settings.organization.description = '</script><script>alert(1)</script>';
  const head = renderHead(content);
  assert.equal(head.match(/<\/script>/g).length, 1);
  assert.ok(head.includes('\\u003c/script>'));
});

test('structuredData deriva programas, teléfono y redes', () => {
  const data = structuredData(loadSite());
  assert.equal(data['@type'], 'SportsClub');
  assert.equal(data.telephone, '+57 302 280 8709');
  assert.deepEqual(data.sameAs, [
    'https://www.facebook.com/Corpdepaquaswim',
    'https://www.instagram.com/cdaquaswim/',
    'https://www.youtube.com/@Corporaci%C3%B3nAquaSwim'
  ]);
  assert.equal(data.hasOfferCatalog.itemListElement.length, 5);
  assert.equal(data.hasOfferCatalog.itemListElement[0].itemOffered.name, 'Natación niños');
});

test('structuredData omite programas ocultos y redes vacías', () => {
  const content = loadSite();
  section(content, 'programs').visible = false;
  content.settings.social.youtube = '';
  const data = structuredData(content);
  assert.equal(data.hasOfferCatalog, undefined);
  assert.equal(data.sameAs.length, 2);
});
