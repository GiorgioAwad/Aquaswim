import { esc, text } from '../escape.js';
import { arrow, linkAttrs } from '../parts.js';
import { renderPieces } from '../pieces.js';
import { sectionPieces } from '../../content/pieces.js';

/*
  PATRÓN DE SECCIÓN CON PIEZAS (copiar en las demás):
  - `renderers`: una función (section, ctx) → HTML por cada pieza de PIECES[tipo]
    (src/content/pieces.js), sin el div .piece: lo pone renderPieces.
  - `render`: solo el envoltorio (fondo, <section>, contenedor, ancla, efectos) con
    la clase `pieces` en el contenedor y `${renderPieces(section, renderers, ctx)}` dentro.
    Las piezas libres las dibuja renderPieces en su sitio.
  - Si el contenedor de una pieza era una cuadrícula propia, usar `defaultLayout`
    en el registro y CSS en styles.css (sección .piece-*); no cambiar ids ni aria-*
    (si se quita la pieza que da el id, quitar también el aria-labelledby).
  - Comprobar con `node scripts/visual-diff.mjs compare tests/visual/pre-piezas <nuevo>`.
*/
export const renderers = {
  eyebrow: (section) => `<p class="eyebrow">${text(section.eyebrow)}</p>`,
  title: (section) => `<h1 id="hero-title"><span class="line"><i>${esc(section.titleLine1)}</i></span><span class="line"><i class="accent">${esc(section.titleLine2)}</i></span></h1>
          <div class="wave-rule" aria-hidden="true"><i></i><i></i><i></i></div>`,
  lead: (section) => `<p class="hero-lead">${text(section.lead)}</p>`,
  buttons: (section) => `<div class="hero-actions">
            <a class="button" ${linkAttrs(section.primaryCta.href)}>${esc(section.primaryCta.label)} ${arrow('arrow-right')}</a>
            <a class="button button-outline" ${linkAttrs(section.secondaryCta.href)}>${esc(section.secondaryCta.label)} ${arrow('arrow-up-right')}</a>
          </div>`
};

export function render(section, ctx) {
  const { nextAnchor } = ctx;
  const labelled = sectionPieces(section).some((piece) => piece.ref === 'title') ? ' aria-labelledby="hero-title"' : '';
  // Depende de IMAGE_PATH, que prohíbe comillas y paréntesis en las rutas de imagen.
  const image = `--hero-image: url('${section.image}')`;
  const cue = nextAnchor
    ? `\n        <a class="scroll-cue" href="#${nextAnchor.id}" aria-label="Ver ${esc(nextAnchor.label.toLowerCase())}"><span></span></a>`
    : '';
  return `<section class="hero" id="inicio"${labelled} style="${esc(image)}">
        <div class="hero-scene" aria-hidden="true">
          <div class="hero-layer hero-depth"></div>
          <div class="hero-layer hero-media"></div>
        </div>
        <div class="hero-shade"></div>
        <div class="hero-scene" aria-hidden="true">
          <div class="water-light water-light-one"></div>
          <div class="hero-layer caustics"><i></i><i></i></div>
          <div class="hero-layer bubbles"></div>
        </div>
        <div class="container hero-content reveal pieces">
${renderPieces(section, renderers, ctx)}
        </div>${cue}
      </section>`;
}
