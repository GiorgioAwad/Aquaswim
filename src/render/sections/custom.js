import { esc, paragraphs } from '../escape.js';
import { renderPieces } from '../pieces.js';
import { sectionPieces } from '../../content/pieces.js';

export const renderers = {
  title: (section) => `<h2 id="${esc(section.type)}-title">${esc(section.title)}</h2>`,
  body: (section) => paragraphs(section.body),
  photo: (section) => section.image ? `<img src="${esc(section.image)}" alt="${esc(section.imageAlt)}" loading="lazy" />` : ''
};

export function render(section, ctx) {
  const id = esc(section.type);
  const labelled = sectionPieces(section).some((piece) => piece.ref === 'title') ? ` aria-labelledby="${id}-title"` : '';
  return `<section class="section custom-section" id="${id}"${labelled}>
        <div class="container reveal pieces">
${renderPieces(section, renderers, ctx)}
        </div>
      </section>`;
}
