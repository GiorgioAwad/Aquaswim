import { esc, text } from '../escape.js';
import { arrow, heading } from '../parts.js';
import { renderPieces } from '../pieces.js';
import { sectionPieces } from '../../content/pieces.js';

const card = (reel) => `            <article class="reel-card reveal">
              <button class="reel-trigger" type="button" data-reel="${esc(reel.code)}" data-reel-title="${esc(reel.title)}" aria-label="${esc(`Reproducir video: ${reel.title}`)}">
                <img src="${esc(reel.image)}" alt="${esc(reel.imageAlt)}" loading="lazy" width="450" height="800" />
                <span class="reel-overlay"></span>
                <span class="reel-play" aria-hidden="true"><svg><use href="#icon-play" /></svg></span>
                <span class="reel-copy"><small>${esc(reel.eyebrow)}</small><strong>${esc(reel.title)}</strong></span>
              </button>
            </article>`;

export const renderers = {
  eyebrow: (section) => `<p class="eyebrow reveal">${text(section.eyebrow)}</p>`,
  title: (section) => `<h2 class="reveal" id="reels-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>`,
  intro: (section) => `<p class="reels-lead reveal">${text(section.intro)}</p>`,
  reels: (section) => `<div class="reel-grid">
${section.items.map(card).join('\n')}
          </div>`,
  more: (section, { content }) => {
    const instagram = content.settings.social.instagram;
    return instagram
      ? `<div class="reel-footer reveal">
            <a class="text-link" href="${esc(instagram)}" target="_blank" rel="noreferrer">${esc(section.moreLabel)} ${arrow('arrow-up-right')}</a>
          </div>`
      : '';
  }
};

export function render(section, ctx) {
  const labelled = sectionPieces(section).some((piece) => piece.ref === 'title') ? ' aria-labelledby="reels-title"' : '';
  return `<section class="section reels" id="videos"${labelled}>
        <div class="container pieces">
${renderPieces(section, renderers, ctx)}
        </div>
      </section>`;
}
