/*
  Render del sitio a partir de content/site.json.

  Funciones puras: corren en el build (plugin de Vite) y en el navegador
  (vista previa del panel). No tocan el DOM ni el sistema de archivos.
  Asumen contenido ya validado con validateContent().
*/
import { renderHead } from './head.js';
import { SKIP_LINK, renderHeader, renderFooter, renderFloatingWhatsapp, renderReelDialog } from './chrome.js';
import { sectionId } from './parts.js';
import { render as hero } from './sections/hero.js';
import { render as stats } from './sections/stats.js';
import { render as programs } from './sections/programs.js';
import { render as institutional } from './sections/institutional.js';
import { render as method } from './sections/method.js';
import { render as team } from './sections/team.js';
import { render as reels } from './sections/reels.js';
import { render as resources } from './sections/resources.js';
import { render as location } from './sections/location.js';
import { render as signup } from './sections/signup.js';

export const RENDERERS = { hero, stats, programs, institutional, method, team, reels, resources, location, signup };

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
      if (typeof item.type !== 'string' || !Object.hasOwn(RENDERERS, item.type)) {
        throw new Error(`Tipo de sección desconocido: ${item.type}`);
      }
      return `      ${RENDERERS[item.type](item, ctx)}`;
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
