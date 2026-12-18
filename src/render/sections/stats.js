import { esc } from '../escape.js';
import { formatNumber } from '../parts.js';
import { STAT_SVGS } from '../icons.js';

const statValue = ({ prefix, value }) => (/^\d+$/.test(value)
  ? `<strong data-count="${value}" data-prefix="${esc(prefix)}">${esc(prefix)}${formatNumber(Number(value))}</strong>`
  : `<strong>${esc(prefix)}${esc(value)}</strong>`);

export function render(section) {
  const items = section.items.map((item) => `          <article class="stat">
            ${STAT_SVGS[item.icon]}
            <p>${statValue(item)}<span>${esc(item.label)}</span></p>
          </article>`).join('\n');
  return `<section class="stats-wrap" aria-label="Nuestra experiencia">
        <div class="container stats-card reveal">
${items}
        </div>
      </section>`;
}
