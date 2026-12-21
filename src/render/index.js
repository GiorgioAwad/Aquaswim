/*
  Render del sitio a partir de content/site.json.

  Funciones puras: corren en el build (plugin de Vite) y en el navegador
  (vista previa del panel). No tocan el DOM ni el sistema de archivos.
  Asumen contenido ya validado con validateContent().
*/
import { renderHead } from './head.js';
import { SKIP_LINK, renderHeader, renderFooter, renderFloatingWhatsapp, renderReelDialog } from './chrome.js';
import { sectionId } from './parts.js';
import { isCustom } from '../content/schema.js';
import * as customModule from './sections/custom.js';
import * as heroModule from './sections/hero.js';
import * as statsModule from './sections/stats.js';
import * as programsModule from './sections/programs.js';
import * as institutionalModule from './sections/institutional.js';
import * as methodModule from './sections/method.js';
import * as teamModule from './sections/team.js';
import * as reelsModule from './sections/reels.js';
import * as resourcesModule from './sections/resources.js';
import * as locationModule from './sections/location.js';
import * as signupModule from './sections/signup.js';

const MODULES = {
  hero: heroModule, stats: statsModule, programs: programsModule, institutional: institutionalModule, method: methodModule,
  team: teamModule, reels: reelsModule, resources: resourcesModule, location: locationModule, signup: signupModule
};
export const RENDERERS = Object.fromEntries(Object.entries(MODULES).map(([type, module]) => [type, module.render]));

/** Primera sección visible después de la portada que tiene ancla y etiqueta de menú. */
const nextAnchor = (content) => {
  const visible = content.sections.filter((item) => item.visible);
  const next = visible.slice(1).find((item) => sectionId(item.type) && item.nav?.label);
  return next ? { id: sectionId(next.type), label: next.nav.label } : null;
};

export function renderPage(content) {
  const ctx = { content, nextAnchor: nextAnchor(content) };
  const main = content.sections
    .filter((item) => item.visible)
    .map((item) => {
      const module = isCustom(item.type) ? customModule : Object.hasOwn(MODULES, item.type) && MODULES[item.type];
      if (typeof item.type !== 'string' || !module) {
        throw new Error(`Tipo de sección desconocido: ${item.type}`);
      }
      // Cada sección dibuja sus piezas, libres incluidas, en el orden de `pieces`.
      return `      ${module.render(item, ctx)}`;
    })
    .join('\n\n');
  const body = [
    SKIP_LINK,
    renderHeader(content),
    `<main id="contenido">\n${main}\n    </main>`,
    renderFooter(content),
    renderFloatingWhatsapp(content),
    renderReelDialog(content)
  ].join('\n\n    ');
  return { head: renderHead(content), body };
}
