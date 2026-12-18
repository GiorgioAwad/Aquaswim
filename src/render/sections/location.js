import { esc, text } from '../escape.js';
import { arrow } from '../parts.js';

export function render(section) {
  const map = `https://www.google.com/maps?q=${encodeURIComponent(section.mapQuery)}&z=16&output=embed`;
  return `<section class="location" id="sede" aria-labelledby="location-title">
        <div class="location-photo" data-parallax="0.1"><img src="${esc(section.image)}" alt="${esc(section.imageAlt)}" loading="lazy" /></div>
        <div class="location-info reveal">
          <div class="location-summary">
            <div class="location-pin" aria-hidden="true"><span></span></div>
            <div><p class="eyebrow">${esc(section.eyebrow)}</p><h2 id="location-title">${esc(section.city)}</h2><p>${text(section.address)}</p><a class="button button-outline" href="${esc(section.directionsUrl)}" target="_blank" rel="noreferrer">${esc(section.directionsLabel)} ${arrow('arrow-up-right')}</a></div>
          </div>
          <div class="location-map">
            <iframe src="${esc(map)}" title="${esc(`Mapa: ${section.mapQuery}`)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
          </div>
        </div>
      </section>`;
}
