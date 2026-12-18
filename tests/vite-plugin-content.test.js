import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadContent, injectContent, stampSitemap, HEAD_MARK, BODY_MARK } from '../vite-plugin-content.js';
import { loadSite } from './helpers.js';

const TEMPLATE = `<html><head>${HEAD_MARK}</head><body>${BODY_MARK}<script src="/script.js"></script></body></html>`;

test('injectContent reemplaza ambos marcadores', () => {
  const html = injectContent(TEMPLATE, loadSite());
  assert.ok(!html.includes(HEAD_MARK) && !html.includes(BODY_MARK));
  assert.ok(html.includes('<head><title>'));
  assert.ok(html.includes('<main id="contenido">'));
  assert.ok(html.endsWith('<script src="/script.js"></script></body></html>'));
});

test('injectContent no interpreta patrones de reemplazo como $& en el contenido', () => {
  const content = loadSite();
  content.settings.seo.title = 'Precio $& y $1';
  assert.ok(injectContent(TEMPLATE, content).includes('<title>Precio $&amp; y $1</title>'));
});

test('injectContent falla si la plantilla no tiene los marcadores', () => {
  assert.throws(() => injectContent('<html></html>', loadSite()), /marcador/);
});

test('loadContent lanza un error con las rutas de los problemas', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aquaswim-'));
  const file = join(dir, 'site.json');
  const content = loadSite();
  content.sections[0].titleLine1 = '';
  writeFileSync(file, JSON.stringify(content));
  assert.throws(() => loadContent(file), /sections\.0\.titleLine1/);
});

test('loadContent devuelve el contenido válido', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aquaswim-'));
  const file = join(dir, 'site.json');
  writeFileSync(file, JSON.stringify(loadSite()));
  assert.equal(loadContent(file).sections[0].type, 'hero');
});

test('stampSitemap actualiza todas las fechas lastmod', () => {
  const xml = '<url><lastmod>2026-01-01</lastmod></url><url><lastmod>2025-05-05</lastmod></url>';
  assert.equal(stampSitemap(xml, '2026-12-18'), '<url><lastmod>2026-12-18</lastmod></url><url><lastmod>2026-12-18</lastmod></url>');
});
