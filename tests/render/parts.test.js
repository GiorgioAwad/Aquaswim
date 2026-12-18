import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc, text, paragraphs } from '../../src/render/escape.js';
import { heading, linkAttrs, navItems, whatsappUrl, formatNumber, sectionId } from '../../src/render/parts.js';
import { STAT_SVGS } from '../../src/render/icons.js';
import { STAT_ICONS } from '../../src/content/schema.js';
import { loadSite, section } from '../helpers.js';

test('esc escapa los caracteres de HTML y tolera vacíos', () => {
  assert.equal(esc('<a href="x">\'&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  assert.equal(esc(undefined), '');
  assert.equal(esc(null), '');
});

test('text convierte saltos de línea en <br /> después de escapar', () => {
  assert.equal(text('Uno <b>\ndos'), 'Uno &lt;b&gt;<br />dos');
});

test('paragraphs separa por líneas en blanco', () => {
  assert.equal(paragraphs('Uno\n\nDos\ntres\n \n'), '<p>Uno</p>\n<p>Dos<br />tres</p>');
});

test('heading une título y acento con espacio o salto de línea', () => {
  assert.equal(heading('Conoce nuestros', 'programas', false), 'Conoce nuestros <span>programas</span>');
  assert.equal(heading('Formamos deportistas', 'con calidad humana', true), 'Formamos deportistas<br /><span>con calidad humana</span>');
  assert.equal(heading('Da el primer paso\nhacia', 'tu mejor versión', false), 'Da el primer paso<br />hacia <span>tu mejor versión</span>');
  assert.equal(heading('Solo título', '', false), 'Solo título');
});

test('linkAttrs reconoce http(s) sin importar mayúsculas', () => {
  assert.ok(linkAttrs('HTTPS://a.com').includes('target="_blank"'));
});

test('sectionId devuelve null para tipos desconocidos o del prototipo', () => {
  assert.equal(sectionId('constructor'), null);
  assert.equal(sectionId('hero'), 'inicio');
});

test('linkAttrs abre en otra pestaña solo los enlaces externos', () => {
  assert.equal(linkAttrs('#programas'), 'href="#programas"');
  assert.equal(linkAttrs('https://a.com/?x=1&y=2'), 'href="https://a.com/?x=1&amp;y=2" target="_blank" rel="noreferrer"');
});

test('whatsappUrl codifica el mensaje igual que el sitio actual', () => {
  assert.equal(
    whatsappUrl(loadSite().settings.contact),
    'https://api.whatsapp.com/send/?phone=573022808709&text=Hola%20Aquaswim%2C%20quiero%20informaci%C3%B3n%20sobre%20sus%20programas.&type=phone_number&app_absent=0'
  );
});

test('navItems lista las secciones visibles marcadas, en orden', () => {
  const content = loadSite();
  assert.deepEqual(navItems(content, 'main').map((item) => item.id), ['inicio', 'programas', 'institucional', 'inscripciones']);
  assert.deepEqual(navItems(content, 'footer').map((item) => item.label), ['Servicios', 'Quiénes somos', 'Videos', 'Sede', 'Inscripciones']);
  section(content, 'programs').visible = false;
  assert.ok(!navItems(content, 'main').some((item) => item.id === 'programas'));
});

test('formatNumber usa separador de miles colombiano', () => {
  assert.equal(formatNumber(2500), '2.500');
});

test('sectionId devuelve null para secciones sin ancla', () => {
  assert.equal(sectionId('stats'), null);
  assert.equal(sectionId('location'), 'sede');
});

test('hay un SVG para cada ícono de cifra del esquema', () => {
  assert.deepEqual(Object.keys(STAT_SVGS).sort(), Object.keys(STAT_ICONS).sort());
});
