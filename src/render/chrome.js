import { esc, text } from './escape.js';
import { arrow, navItems, whatsappUrl } from './parts.js';
import { brandMark, BRAND_COPY } from './icons.js';

export const SKIP_LINK = '<a class="skip-link" href="#contenido">Saltar al contenido</a>';

export function renderHeader(content) {
  const { header } = content.settings;
  const links = navItems(content, 'main')
    .map((item, index) => `          <a${index === 0 ? ' class="active"' : ''} href="#${item.id}">${esc(item.label)}</a>`)
    .join('\n');
  return `<header class="site-header">
      <div class="nav-shell">
        <a class="brand" href="#inicio" aria-label="Aquaswim, inicio">
          ${brandMark('brand-mark')}
          ${BRAND_COPY}
        </a>

        <button class="menu-toggle" type="button" aria-controls="main-nav" aria-expanded="false" aria-label="Abrir menú">
          <span></span><span></span><span></span>
        </button>

        <nav class="main-nav" id="main-nav" aria-label="Navegación principal">
${links}
        </nav>

        <a class="button button-small nav-cta" href="${esc(header.ctaHref)}">${esc(header.ctaLabel)}</a>
      </div>
    </header>`;
}

const SOCIAL = [
  ['facebook', 'Aquaswim en Facebook'],
  ['instagram', 'Aquaswim en Instagram'],
  ['youtube', 'Aquaswim en YouTube']
];

export function renderFooter(content) {
  const { footer, social, contact } = content.settings;
  const links = navItems(content, 'footer').map((item) => `<a href="#${item.id}">${esc(item.label)}</a>`).join('');
  const socialLinks = SOCIAL
    .filter(([key]) => social[key])
    .map(([key, label]) => `          <a href="${esc(social[key])}" target="_blank" rel="noreferrer" aria-label="${label}"><svg aria-hidden="true"><use href="#icon-${key}" /></svg></a>`)
    .concat(`          <a href="${esc(whatsappUrl(contact))}" target="_blank" rel="noreferrer" aria-label="Contactar a Aquaswim por WhatsApp"><svg aria-hidden="true"><use href="#icon-whatsapp" /></svg></a>`)
    .join('\n');
  return `<footer class="site-footer">
      <div class="container footer-layout">
        <div class="footer-brand">
          <a class="brand" href="#inicio" aria-label="Aquaswim, volver al inicio">${brandMark('brand-mark')}${BRAND_COPY}</a>
          <p>${text(footer.tagline)}</p>
        </div>
        <div class="footer-navigation">
          <h2 id="footer-nav-title">${esc(footer.navTitle)}</h2>
          <nav aria-labelledby="footer-nav-title">${links}</nav>
        </div>
        <div class="footer-social">
          <h2>${esc(footer.socialTitle)}</h2>
          <div class="social-links">
${socialLinks}
        </div>
        </div>
      </div>
      <div class="container legal">© <span id="year"></span> ${esc(footer.legal)}</div>
    </footer>`;
}

export function renderFloatingWhatsapp(content) {
  const { contact } = content.settings;
  return `<a class="floating-whatsapp" href="${esc(whatsappUrl(contact))}" target="_blank" rel="noreferrer" aria-label="Escribir a Aquaswim por WhatsApp"><svg aria-hidden="true"><use href="#icon-whatsapp" /></svg><span>${esc(contact.floatingLabel)}</span></a>`;
}

export function renderReelDialog(content) {
  const instagram = content.settings.social.instagram || 'https://www.instagram.com/';
  return `<dialog class="reel-dialog" id="reel-dialog" aria-label="Reproductor de video">
      <div class="reel-dialog-panel">
        <button class="reel-dialog-close" type="button" aria-label="Cerrar video"><svg aria-hidden="true"><use href="#icon-close" /></svg></button>
        <div class="reel-dialog-frame"></div>
        <a class="reel-dialog-link" href="${esc(instagram)}" target="_blank" rel="noreferrer">¿No se ve el video? Ábrelo en Instagram ${arrow('arrow-up-right')}</a>
      </div>
    </dialog>`;
}
