import { esc, text } from '../escape.js';
import { arrow, heading, linkAttrs } from '../parts.js';

export function render(section) {
  const principles = section.principles
    .map((item) => `            <article class="method-principle reveal"><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></article>`)
    .join('\n');
  return `<section class="method section" id="metodologia" aria-labelledby="method-title">
        <div class="method-scene" aria-hidden="true"><img src="${esc(section.image)}" alt="" loading="lazy" /></div>
        <div class="container">
          <div class="method-intro reveal">
            <h2 id="method-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>
            <p>${text(section.intro)}</p>
            <a class="text-link" ${linkAttrs(section.link.href)}>${esc(section.link.label)} ${arrow('arrow-right')}</a>
          </div>
          <div class="method-principles">
${principles}
          </div>
        </div>
      </section>`;
}
