import { esc, text } from '../escape.js';
import { arrow, linkAttrs } from '../parts.js';

export function render(section, { nextAnchor }) {
  // Depende de IMAGE_PATH, que prohíbe comillas y paréntesis en las rutas de imagen.
  const image = `--hero-image: url('${section.image}')`;
  const cue = nextAnchor
    ? `\n        <a class="scroll-cue" href="#${nextAnchor.id}" aria-label="Ver ${esc(nextAnchor.label.toLowerCase())}"><span></span></a>`
    : '';
  return `<section class="hero" id="inicio" aria-labelledby="hero-title" style="${esc(image)}">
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
        <div class="container hero-content reveal">
          <p class="eyebrow">${text(section.eyebrow)}</p>
          <h1 id="hero-title"><span class="line"><i>${esc(section.titleLine1)}</i></span><span class="line"><i class="accent">${esc(section.titleLine2)}</i></span></h1>
          <div class="wave-rule" aria-hidden="true"><i></i><i></i><i></i></div>
          <p class="hero-lead">${text(section.lead)}</p>
          <div class="hero-actions">
            <a class="button" ${linkAttrs(section.primaryCta.href)}>${esc(section.primaryCta.label)} ${arrow('arrow-right')}</a>
            <a class="button button-outline" ${linkAttrs(section.secondaryCta.href)}>${esc(section.secondaryCta.label)} ${arrow('arrow-up-right')}</a>
          </div>
        </div>${cue}
      </section>`;
}
