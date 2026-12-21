import { esc, text } from '../escape.js';
import { heading } from '../parts.js';
import { renderPieces } from '../pieces.js';
import { sectionPieces } from '../../content/pieces.js';

export const renderers = {
  photo: (section) => `<figure class="coach-portrait reveal"><img src="${esc(section.image)}" alt="${esc(section.imageAlt)}" loading="lazy" /></figure>`,
  title: (section) => `<h2 class="reveal" id="coach-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>`,
  subtitle: (section) => `<p class="coach-subtitle reveal">${esc(section.subtitle)}</p>`,
  quote: (section) => `<blockquote class="coach-statement reveal"><p>${text(section.quote)}</p></blockquote>`,
  commitments: (section) => `<ul class="coach-commitments reveal">
${section.commitments.map((item) => `              <li>${esc(item.text)}</li>`).join('\n')}
            </ul>`
};

export function render(section, ctx) {
  const labelled = sectionPieces(section).some((piece) => piece.ref === 'title') ? ' aria-labelledby="coach-title"' : '';
  return `<section class="coach-section" id="equipo"${labelled}>
        <div class="container coach-feature pieces">
${renderPieces(section, renderers, ctx)}
        </div>
      </section>`;
}
