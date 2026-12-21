import { esc } from '../escape.js';
import { formatNumber } from '../parts.js';
import { STAT_SVGS } from '../icons.js';
import { renderPieces } from '../pieces.js';

const statValue = ({ prefix, value }) => (/^\d+$/.test(value)
  ? `<strong data-count="${value}" data-prefix="${esc(prefix)}">${esc(prefix)}${formatNumber(Number(value))}</strong>`
  : `<strong>${esc(prefix)}${esc(value)}</strong>`);

export const renderers = {
  figures: (section) => `<div class="stats-card reveal">
${section.items.map((item) => `          <article class="stat">
            ${STAT_SVGS[item.icon]}
            <p>${statValue(item)}<span>${esc(item.label)}</span></p>
          </article>`).join('\n')}
        </div>`
};

export function render(section, ctx) {
  return `<section class="stats-wrap" aria-label="Nuestra experiencia">
        <div class="container pieces">
${renderPieces(section, renderers, ctx)}
        </div>
      </section>`;
}
