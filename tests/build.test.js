/*
  Compila el sitio y el panel en una carpeta temporal. El panel debe quedar
  separado: la página pública no carga ningún script del panel.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const scriptsOf = (html) => new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map((match) => match[1]));

test('el build genera el panel sin mezclar sus scripts con la página pública', async () => {
  const outDir = mkdtempSync(join(tmpdir(), 'aquaswim-build-'));
  await build({ root: ROOT, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  const site = readFileSync(join(outDir, 'index.html'), 'utf8');
  const admin = readFileSync(join(outDir, 'admin/index.html'), 'utf8');
  assert.ok(site.includes('<main id="contenido">'));
  assert.ok(admin.includes('<div id="app"></div>'));
  assert.ok(admin.includes('noindex, nofollow'));
  const siteScripts = scriptsOf(site);
  assert.ok(siteScripts.size > 0);
  const preview = readFileSync(join(outDir, 'admin/preview.html'), 'utf8');
  assert.ok(preview.includes('<svg class="svg-sprite"'));
  assert.ok(!preview.includes('<!--content:sprite-->'));
  for (const file of scriptsOf(preview)) assert.ok(!siteScripts.has(file), `${file} se carga también en la página pública`);
  for (const file of scriptsOf(admin)) assert.ok(!siteScripts.has(file), `${file} se carga también en la página pública`);
  // El backend de prueba y sus contraseñas solo existen en `npm run dev`.
  for (const file of readdirSync(outDir, { recursive: true })) {
    const path = join(outDir, file);
    if (statSync(path).isFile() && /\.(js|html)$/.test(file)) {
      const text = readFileSync(path, 'utf8');
      for (const secret of ['panel-de-prueba', 'editor-de-prueba']) assert.ok(!text.includes(secret), `${file} contiene datos de prueba`);
    }
  }
});
