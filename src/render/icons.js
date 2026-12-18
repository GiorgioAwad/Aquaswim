const BRAND_PATHS = [
  '<path d="M36 35c-10-6-12-14-8-22 3-7 12-9 18-4 6 4 6 13 1 18-3 3-8 3-11 0-3-3-3-7 0-10 2-2 5-2 7 0"/>',
  '<path d="M34 38c-1 12-8 18-17 17-8 0-13-8-10-15 2-7 10-10 16-6 4 2 5 7 3 11-2 3-6 4-9 2-3-2-4-5-2-8"/>',
  '<path d="M39 39c11-5 19-2 23 6 4 7 0 15-7 17-7 2-14-3-14-10 0-4 4-7 8-7 4 0 7 3 7 6 0 3-3 6-6 5"/>'
].join('');

/** Isotipo de Aquaswim. className: brand-mark (encabezado y pie) o signup-mark. */
export const brandMark = (className) =>
  `<svg class="${className}" viewBox="0 0 72 72" aria-hidden="true">${BRAND_PATHS}</svg>`;

export const BRAND_COPY = '<span class="brand-copy"><small>Corporación Deportiva</small><strong>aqua<span>swim</span></strong></span>';

/** Íconos de las cifras; las claves coinciden con STAT_ICONS del esquema. */
export const STAT_SVGS = {
  people: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="16" cy="15" r="6"/><circle cx="33" cy="17" r="5"/><path d="M5 38v-5c0-7 5-11 11-11s12 4 12 11v5M28 27c7-3 14 1 14 8v3"/></svg>',
  waves: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M3 26c5 0 5 4 10 4s5-4 10-4 5 4 10 4 5-4 10-4M3 36c5 0 5 4 10 4s5-4 10-4 5 4 10 4 5-4 10-4M11 22l9-12 8 9 8-6 7 8"/></svg>',
  medal: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 5h20l-5 12H19L14 5Z"/><circle cx="24" cy="30" r="10"/><path d="m20 31 3 3 6-7"/></svg>',
  pin: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 44S9 31 9 18a15 15 0 0 1 30 0c0 13-15 26-15 26Z"/><circle cx="24" cy="18" r="5"/></svg>'
};
