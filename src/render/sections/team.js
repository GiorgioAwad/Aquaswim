import { esc, text } from '../escape.js';
import { heading } from '../parts.js';

export function render(section) {
  const commitments = section.commitments.map((item) => `              <li>${esc(item.text)}</li>`).join('\n');
  return `<section class="coach-section" id="equipo" aria-labelledby="coach-title">
        <div class="container coach-feature">
          <figure class="coach-portrait reveal"><img src="${esc(section.image)}" alt="${esc(section.imageAlt)}" loading="lazy" /></figure>
          <div class="coach-story reveal">
            <h2 id="coach-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>
            <p class="coach-subtitle">${esc(section.subtitle)}</p>
            <blockquote class="coach-statement"><p>${text(section.quote)}</p></blockquote>
            <ul class="coach-commitments">
${commitments}
            </ul>
          </div>
        </div>
      </section>`;
}
