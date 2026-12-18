import { esc, text, paragraphs } from '../escape.js';
import { arrow, heading } from '../parts.js';

const identityCard = (card, index) => `            <article class="identity-card reveal">
              <span class="identity-index">${String(index + 1).padStart(2, '0')}</span>
              <p class="eyebrow">${esc(card.eyebrow)}</p>
              <h3>${esc(card.title)}</h3>
              ${paragraphs(card.body)}
            </article>`;

const valueEntry = (value) => {
  const accent = value.nameAccent ? ` <span>${esc(value.nameAccent)}</span>` : '';
  return `              <div class="value-entry reveal"><dt>${esc(value.name)}${accent}</dt><dd>${esc(value.description)}</dd></div>`;
};

export function render(section) {
  const recognitions = section.recognitions
    .map((item) => `            <p><strong>${esc(item.title)}</strong><span>${esc(item.detail)}</span></p>`)
    .join('\n            <i></i>\n');
  return `<section class="institutional section" id="institucional" aria-labelledby="institutional-title">
        <div class="container">
          <div class="institutional-intro reveal">
            <div>
              <p class="eyebrow">${text(section.eyebrow)}</p>
              <h2 id="institutional-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>
            </div>
            <p>${text(section.intro)}</p>
          </div>

          <div class="identity-grid">
${section.identity.map(identityCard).join('\n')}
          </div>

          <section class="values-section" aria-labelledby="values-title">
            <div class="values-heading reveal">
              <h2 id="values-title">${heading(section.valuesTitle, section.valuesTitleAccent, false)}</h2>
            </div>
            <dl class="values-list">
${section.values.map(valueEntry).join('\n')}
            </dl>
          </section>

          <details class="objectives reveal">
            <summary><span><small>${esc(section.objectivesLabel)}</small>${esc(section.objectivesTitle)}</span>${arrow('chevron-right')}</summary>
            <div class="objectives-content">
              <p>${text(section.objectivesIntro)}</p>
              <ul>
${section.objectives.map((item) => `                <li>${esc(item.text)}</li>`).join('\n')}
              </ul>
            </div>
          </details>

          <div class="recognition reveal" aria-label="Reconocimientos institucionales">
${recognitions}
          </div>
        </div>
      </section>`;
}
