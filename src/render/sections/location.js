import { esc, text } from '../escape.js';
import { arrow } from '../parts.js';
import { renderPieces } from '../pieces.js';
import { renderPiecesGrouped } from '../pieces-groups.js';
import { sectionPieces } from '../../content/pieces.js';

export const renderers = {
  // El contenedor .location-photo (parallax) va dentro de la pieza; el CSS la deja en display: contents.
  photo: (section) => section.image
    ? `<div class="location-photo" data-parallax="0.1"><img src="${esc(section.image)}" alt="${esc(section.imageAlt)}" loading="lazy" /></div>`
    : '',
  eyebrow: (section) => `<p class="eyebrow">${esc(section.eyebrow)}</p>`,
  city: (section) => `<h2 id="location-title">${esc(section.city)}</h2>`,
  address: (section) => `<p>${text(section.address)}</p>`,
  directions: (section) => `<a class="button button-outline" href="${esc(section.directionsUrl)}" target="_blank" rel="noreferrer">${esc(section.directionsLabel)} ${arrow('arrow-up-right')}</a>`,
  map: (section) => {
    const map = `https://www.google.com/maps?q=${encodeURIComponent(section.mapQuery)}&z=16&output=embed`;
    return `<div class="location-map">
            <iframe src="${esc(map)}" title="${esc(`Mapa: ${section.mapQuery}`)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
          </div>`;
  }
};

const SUMMARY = ['eyebrow', 'city', 'address', 'directions'];

export function render(section, ctx) {
  const pieces = sectionPieces(section);
  const labelled = pieces.some((piece) => piece.ref === 'city') ? ' aria-labelledby="location-title"' : '';
  // Cuando va primero, conserva la columna de foto del diseño original.
  const leadingPhoto = pieces[0]?.ref === 'photo' && section.image;
  const photo = leadingPhoto ? renderPieces({ ...section, pieces: pieces.slice(0, 1) }, renderers, ctx) : '';
  const rest = leadingPhoto ? { ...section, pieces: pieces.slice(1) } : section;
  const info = renderPiecesGrouped(rest, renderers, ctx, SUMMARY,
    (html) => `<div class="location-summary">
            <div class="location-pin" aria-hidden="true"><span></span></div>
            <div class="location-copy">${html}</div>
          </div>`);
  return `<section class="location${photo ? '' : ' location-no-photo'}" id="sede"${labelled}>
        ${photo}
        <div class="location-info reveal pieces">
${info}
        </div>
      </section>`;
}
