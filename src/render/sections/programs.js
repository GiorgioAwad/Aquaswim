import { esc, text } from '../escape.js';
import { arrow, heading } from '../parts.js';

/** Encabezado compartido por programas y reels: antetítulo, título y entrada. */
export const sectionHeading = (section, headingId) => `<div class="section-heading reveal">
            <p class="eyebrow">${text(section.eyebrow)}</p>
            <h2 id="${headingId}">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>
            <p>${text(section.intro)}</p>
          </div>`;

const card = (program) => `            <article class="program-card reveal">
              <img src="${esc(program.image)}" alt="${esc(program.imageAlt)}" loading="lazy" />
              <div class="program-overlay"></div>
              <div class="program-icon" aria-hidden="true"><svg><use href="#icon-program-${program.icon}" /></svg></div>
              <div class="program-copy"><p>${esc(program.tagline)}</p><h3>${esc(program.name)}</h3><span>${esc(program.description)}</span><a class="program-action" href="${esc(program.formUrl)}" target="_blank" rel="noreferrer" aria-label="${esc(`Abrir formulario oficial de ${program.name}`)}"><span>${esc(program.actionLabel)}</span>${arrow('arrow-up-right')}</a></div>
            </article>`;

// data-cards y no data-count: script.js anima todo elemento con [data-count].
export function render(section) {
  const count = section.items.length;
  return `<section class="section programs" id="programas" aria-labelledby="programs-title">
        <div class="container">
          ${sectionHeading(section, 'programs-title')}
          <div class="program-grid" data-cards="${count}" style="--count: ${count}">
${section.items.map(card).join('\n')}
          </div>
        </div>
      </section>`;
}
