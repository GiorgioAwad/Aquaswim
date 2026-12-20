import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import contentPlugin, {
  loadContent, injectContent, stampSitemap, extractSprite, injectSprite, HEAD_MARK, BODY_MARK, SPRITE_MARK
} from '../vite-plugin-content.js';
import { loadSite } from './helpers.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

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

const pluginFor = (command, outDir = 'dist') => {
  const plugin = contentPlugin();
  plugin.configResolved({ root: ROOT, build: { outDir }, command });
  return plugin;
};

test('el plugin solo inyecta el contenido en la página pública', () => {
  const plugin = pluginFor('build');
  const html = '<html><body><div id="app"></div></body></html>';
  assert.equal(plugin.transformIndexHtml.handler(html, { path: '/admin/index.html' }), html);
  const page = plugin.transformIndexHtml.handler(`<head>${HEAD_MARK}</head><body>${BODY_MARK}</body>`, { path: '/index.html' });
  assert.ok(page.includes('<main id="contenido">'));
});

test('closeBundle fecha el sitemap solo al compilar', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'aquaswim-'));
  const sitemap = join(outDir, 'sitemap.xml');
  writeFileSync(sitemap, '<lastmod>2000-01-01</lastmod>');
  pluginFor('serve', outDir).closeBundle();
  assert.equal(readFileSync(sitemap, 'utf8'), '<lastmod>2000-01-01</lastmod>');
  pluginFor('build', outDir).closeBundle();
  assert.equal(readFileSync(sitemap, 'utf8'), `<lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>`);
});

const readRoot = (file) => readFileSync(join(ROOT, file), 'utf8');

test('extractSprite toma el sprite de íconos de index.html', () => {
  const sprite = extractSprite(readRoot('index.html'));
  assert.ok(sprite.startsWith('<svg class="svg-sprite"'));
  assert.ok(sprite.endsWith('</svg>'));
  assert.ok(sprite.includes('id="icon-whatsapp"'));
  assert.throws(() => extractSprite('<html></html>'), /sprite/);
  assert.throws(() => injectSprite('<html></html>', sprite), /marcador/);
});

test('la vista previa del panel recibe el sprite del sitio', () => {
  const plugin = pluginFor('build');
  const html = plugin.transformIndexHtml.handler(`<body>${SPRITE_MARK}<div id="preview-root"></div></body>`, { path: '/admin/preview.html' });
  assert.ok(html.includes('<svg class="svg-sprite"'));
  assert.ok(!html.includes(SPRITE_MARK));
});

test('la vista previa carga las mismas fuentes que la página pública', () => {
  const fonts = (file) => readRoot(file).match(/https:\/\/fonts\.googleapis\.com\/css2\?[^"]+/)[0];
  assert.equal(fonts('admin/preview.html'), fonts('index.html'));
});
