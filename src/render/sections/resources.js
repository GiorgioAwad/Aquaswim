import { esc, text } from '../escape.js';
import { arrow, heading, linkAttrs } from '../parts.js';

export function render(section) {
  const links = section.items
    .map((item) => `<a ${linkAttrs(item.href)}><span><small>${esc(item.eyebrow)}</small>${esc(item.label)}</span>${arrow('arrow-up-right')}</a>`)
    .join('\n            ');
  return `<section class="official-resources" aria-labelledby="resources-title">
        <div class="container resources-grid">
          <div class="resources-heading reveal"><p class="eyebrow">${text(section.eyebrow)}</p><h2 id="resources-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2></div>
          <div class="resource-links reveal">
            ${links}
          </div>
        </div>
      </section>`;
}
