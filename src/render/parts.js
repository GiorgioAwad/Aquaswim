import { esc, text } from './escape.js';
import { sectionDefinition } from '../content/schema.js';

export const findSection = (content, type) => content.sections.find((item) => item.type === type);

export const sectionId = (type) => sectionDefinition(type)?.id ?? null;

export const arrow = (name) => `<svg class="arrow-icon" aria-hidden="true"><use href="#icon-${name}" /></svg>`;

export const isExternal = (href) => /^https?:\/\//i.test(href);

export const linkAttrs = (href) =>
  `href="${esc(href)}"${isExternal(href) ? ' target="_blank" rel="noreferrer"' : ''}`;

/** Título con parte resaltada: "Conoce nuestros <span>programas</span>". */
export const heading = (title, accent, onNewLine = false) => {
  if (!accent) return text(title);
  return `${text(title)}${onNewLine ? '<br />' : ' '}<span>${text(accent)}</span>`;
};

export const whatsappUrl = ({ whatsappPhone, whatsappMessage }) =>
  `https://api.whatsapp.com/send/?phone=${encodeURIComponent(whatsappPhone)}&text=${encodeURIComponent(whatsappMessage)}&type=phone_number&app_absent=0`;

/** Enlaces de menú derivados de las secciones visibles; where es 'main' o 'footer'. */
export const navItems = (content, where) => content.sections
  .filter((item) => item.visible && sectionId(item.type) && item.nav?.[where])
  .map((item) => ({ id: sectionId(item.type), label: item.nav.label }));

const numberFormat = new Intl.NumberFormat('es-CO');
export const formatNumber = (value) => numberFormat.format(value);
