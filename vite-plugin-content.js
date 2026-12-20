/*
  Inyecta el contenido de content/site.json en index.html.

  - transformIndexHtml con order 'post': el HTML inyectado es HTML final que
    solo referencia rutas de public/ (/media/...), así que Vite no necesita
    procesarlo. Con 'pre' Vite interpretaba sus atributos style y el build
    fallaba en Windows cuando la terminal abría la carpeta con la unidad en
    minúscula (g:\ en vez de G:\).
  - En desarrollo, editar site.json recarga la página.
  - Al terminar el build, pone la fecha del día en los <lastmod> del sitemap.
  - Si el contenido no es válido, el build falla con la lista de problemas.
*/
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderPage } from './src/render/index.js';

// En Windows la letra de unidad puede llegar en mayúscula o minúscula.
const samePath = (a, b) => resolve(a).toLowerCase() === resolve(b).toLowerCase();
import { validateContent } from './src/content/schema.js';

export const HEAD_MARK = '<!--content:head-->';
export const BODY_MARK = '<!--content:body-->';
export const SPRITE_MARK = '<!--content:sprite-->';

/** El sprite de íconos vive una sola vez, en index.html; la vista previa del panel lo copia de ahí. */
export function extractSprite(html) {
  const match = /<svg class="svg-sprite"[\s\S]*?<\/svg>/.exec(html);
  if (!match) throw new Error('index.html no tiene el sprite de íconos (<svg class="svg-sprite">).');
  return match[0];
}

export function injectSprite(html, sprite) {
  if (!html.includes(SPRITE_MARK)) throw new Error(`La vista previa no tiene el marcador ${SPRITE_MARK}.`);
  return html.replace(SPRITE_MARK, () => sprite);
}

export function loadContent(file) {
  const content = JSON.parse(readFileSync(file, 'utf8'));
  const { errors } = validateContent(content);
  if (errors.length) {
    const list = errors.map((issue) => `  - ${issue.path}: ${issue.message}`).join('\n');
    throw new Error(`El contenido de ${file} no es válido:\n${list}`);
  }
  return content;
}

export function injectContent(html, content) {
  for (const mark of [HEAD_MARK, BODY_MARK]) {
    if (!html.includes(mark)) throw new Error(`La plantilla index.html no tiene el marcador ${mark}.`);
  }
  const { head, body } = renderPage(content);
  // Funciones de reemplazo: así "$&" o "$1" dentro del contenido se insertan tal cual.
  return html.replace(HEAD_MARK, () => head).replace(BODY_MARK, () => body);
}

export const stampSitemap = (xml, date) => xml.replace(/<lastmod>[^<]*<\/lastmod>/g, `<lastmod>${date}</lastmod>`);

export default function contentPlugin({ file = 'content/site.json' } = {}) {
  let outDir;
  let contentFile;
  let command;
  let indexFile;
  return {
    name: 'aquaswim-content',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      contentFile = resolve(config.root, file);
      command = config.command;
      indexFile = resolve(config.root, 'index.html');
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (ctx.path === '/index.html') return injectContent(html, loadContent(contentFile));
        if (ctx.path === '/admin/preview.html') return injectSprite(html, extractSprite(readFileSync(indexFile, 'utf8')));
        // El panel (/admin/index.html) no lleva contenido del sitio.
        return html;
      }
    },
    configureServer(server) {
      server.watcher.add(contentFile);
      server.watcher.on('change', (changed) => {
        if (samePath(changed, contentFile)) server.ws.send({ type: 'full-reload' });
      });
    },
    closeBundle() {
      // En desarrollo Vite también puede llamar a closeBundle al cerrar: ahí no hay sitemap que fechar.
      if (command !== 'build') return;
      const sitemap = join(outDir, 'sitemap.xml');
      if (!existsSync(sitemap)) return;
      const today = new Date().toISOString().slice(0, 10);
      writeFileSync(sitemap, stampSitemap(readFileSync(sitemap, 'utf8'), today));
    }
  };
}
