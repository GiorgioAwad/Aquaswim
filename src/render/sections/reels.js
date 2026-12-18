import { esc } from '../escape.js';
import { arrow } from '../parts.js';
import { sectionHeading } from './programs.js';

const card = (reel) => `            <article class="reel-card reveal">
              <button class="reel-trigger" type="button" data-reel="${esc(reel.code)}" data-reel-title="${esc(reel.title)}" aria-label="${esc(`Reproducir video: ${reel.title}`)}">
                <img src="${esc(reel.image)}" alt="${esc(reel.imageAlt)}" loading="lazy" width="450" height="800" />
                <span class="reel-overlay"></span>
                <span class="reel-play" aria-hidden="true"><svg><use href="#icon-play" /></svg></span>
                <span class="reel-copy"><small>${esc(reel.eyebrow)}</small><strong>${esc(reel.title)}</strong></span>
              </button>
            </article>`;

export function render(section, { content }) {
  const instagram = content.settings.social.instagram;
  const more = instagram
    ? `
          <div class="reel-footer reveal">
            <a class="text-link" href="${esc(instagram)}" target="_blank" rel="noreferrer">${esc(section.moreLabel)} ${arrow('arrow-up-right')}</a>
          </div>`
    : '';
  return `<section class="section reels" id="videos" aria-labelledby="reels-title">
        <div class="container">
          ${sectionHeading(section, 'reels-title')}
          <div class="reel-grid">
${section.items.map(card).join('\n')}
          </div>${more}
        </div>
      </section>`;
}
