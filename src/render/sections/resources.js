import { esc, text } from '../escape.js';
import { arrow, heading, linkAttrs } from '../parts.js';
import { renderPiecesGrouped } from '../pieces-groups.js';
import { sectionPieces } from '../../content/pieces.js';

export const renderers = {
  eyebrow: (section) => `<p class="eyebrow">${text(section.eyebrow)}</p>`,
  title: (section) => `<h2 id="resources-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>`,
  links: (section) => {
    const links = section.items
      .map((item) => `<a ${linkAttrs(item.href)}><span><small>${esc(item.eyebrow)}</small>${esc(item.label)}</span>${arrow('arrow-up-right')}</a>`)
      .join('\n            ');
    return `<div class="resource-links">
            ${links}
          </div>`;
  }
};

export function render(section, ctx) {
  const labelled = sectionPieces(section).some((piece) => piece.ref === 'title') ? ' aria-labelledby="resources-title"' : '';
  const body = renderPiecesGrouped(section, renderers, ctx, ['eyebrow', 'title'],
    (html) => `<div class="resources-heading">${html}</div>`);
  return `<section class="official-resources"${labelled}>
        <div class="container resources-grid reveal pieces">
${body}
        </div>
      </section>`;
}
