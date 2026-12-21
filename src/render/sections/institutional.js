import { esc, text, paragraphs } from '../escape.js';
import { arrow, heading } from '../parts.js';
import { renderPieces } from '../pieces.js';
import { sectionPieces } from '../../content/pieces.js';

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

export const renderers = {
  eyebrow: (section) => `<p class="eyebrow reveal">${text(section.eyebrow)}</p>`,
  title: (section) => `<h2 id="institutional-title" class="reveal">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>`,
  intro: (section) => `<p class="reveal">${text(section.intro)}</p>`,
  identity: (section) => `<div class="identity-grid">
${section.identity.map(identityCard).join('\n')}
          </div>`,
  values: (section) => `<section class="values-section" aria-labelledby="values-title">
            <div class="values-heading reveal">
              <h2 id="values-title">${heading(section.valuesTitle, section.valuesTitleAccent, false)}</h2>
            </div>
            <dl class="values-list">
${section.values.map(valueEntry).join('\n')}
            </dl>
          </section>`,
  objectives: (section) => `<details class="objectives reveal">
            <summary><span><small>${esc(section.objectivesLabel)}</small>${esc(section.objectivesTitle)}</span>${arrow('chevron-right')}</summary>
            <div class="objectives-content">
              <p>${text(section.objectivesIntro)}</p>
              <ul>
${section.objectives.map((item) => `                <li>${esc(item.text)}</li>`).join('\n')}
              </ul>
            </div>
          </details>`,
  recognitions: (section) => `<div class="recognition reveal" aria-label="Reconocimientos institucionales">
${section.recognitions
    .map((item) => `            <p><strong>${esc(item.title)}</strong><span>${esc(item.detail)}</span></p>`)
    .join('\n            <i></i>\n')}
          </div>`
};

export function render(section, ctx) {
  const labelled = sectionPieces(section).some((piece) => piece.ref === 'title') ? ' aria-labelledby="institutional-title"' : '';
  return `<section class="institutional section" id="institucional"${labelled}>
        <div class="container pieces">
${renderPieces(section, renderers, ctx)}
        </div>
      </section>`;
}
