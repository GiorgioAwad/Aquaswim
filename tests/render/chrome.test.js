import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderHeader, renderFooter, renderFloatingWhatsapp, renderReelDialog } from '../../src/render/chrome.js';
import { loadSite, section } from '../helpers.js';

test('el encabezado lista el menú principal y marca el primero como activo', () => {
  const header = renderHeader(loadSite());
  assert.ok(header.includes('<a class="active" href="#inicio">Inicio</a>'));
  assert.ok(header.includes('<a href="#programas">Servicios</a>'));
  assert.ok(header.includes('<a class="button button-small nav-cta" href="#inscripciones">Inscríbete ahora</a>'));
  assert.ok(!header.includes('#sede'));
});

test('el pie lista su navegación, las redes con contenido y el texto legal', () => {
  const content = loadSite();
  content.settings.social.youtube = '';
  const footer = renderFooter(content);
  assert.ok(footer.includes('<a href="#sede">Sede</a>'));
  assert.ok(footer.includes('aria-label="Aquaswim en Facebook"'));
  assert.ok(!footer.includes('YouTube'));
  assert.ok(footer.includes('Contactar a Aquaswim por WhatsApp'));
  assert.ok(footer.includes('© <span id="year"></span> Corporación Deportiva Aquaswim. Todos los derechos reservados.'));
});

test('ocultar una sección la quita del pie', () => {
  const content = loadSite();
  section(content, 'location').visible = false;
  assert.ok(!renderFooter(content).includes('#sede'));
});

test('el botón flotante y el diálogo usan los datos de contacto y redes', () => {
  const content = loadSite();
  assert.ok(renderFloatingWhatsapp(content).includes('<span>Escríbenos</span>'));
  assert.ok(renderFloatingWhatsapp(content).includes('phone=573022808709'));
  assert.ok(renderReelDialog(content).includes('href="https://www.instagram.com/cdaquaswim/"'));
});
