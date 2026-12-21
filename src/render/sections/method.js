import { esc, text } from '../escape.js';
import { arrow, heading, linkAttrs } from '../parts.js';
import { renderPieces } from '../pieces.js';
import { sectionPieces } from '../../content/pieces.js';

export const renderers = {
  title: (section) => `<h2 class="reveal" id="method-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>`,
  intro: (section) => `<p class="method-lead reveal">${text(section.intro)}</p>`,
  link: (section) => `<a class="text-link reveal" ${linkAttrs(section.link.href)}>${esc(section.link.label)} ${arrow('arrow-right')}</a>`,
  principles: (section) => `<div class="method-principles">
${section.principles
    .map((item) => `            <article class="method-principle reveal"><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></article>`)
    .join('\n')}
          </div>`
};

export function render(section, ctx) {
  const labelled = sectionPieces(section).some((piece) => piece.ref === 'title') ? ' aria-labelledby="method-title"' : '';
  return `<section class="method section" id="metodologia"${labelled}>
        <div class="method-scene" aria-hidden="true"><img src="${esc(section.image)}" alt="" loading="lazy" /></div>
        <div class="container pieces">
${renderPieces(section, renderers, ctx)}
        </div>
      </section>`;
}
