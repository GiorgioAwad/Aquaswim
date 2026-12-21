import { esc } from './escape.js';
import { googleFontsHref } from '../content/block-style.js';
import { findSection, isExternal } from './parts.js';

export const SITE_URL = 'https://www.corporacionaquaswim.com';

export const absoluteUrl = (path) => (isExternal(path) ? path : `${SITE_URL}${path}`);

// "<" escapado como \u003c: el JSON sigue siendo válido y no puede cerrar el <script>.
const jsonForScript = (data) => JSON.stringify(data, null, 2).replace(/</g, '\\u003c');

export function structuredData(content) {
  const { seo, organization, contact, social } = content.settings;
  const programs = findSection(content, 'programs');
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsClub',
    '@id': `${SITE_URL}/#club`,
    name: organization.name,
    alternateName: organization.alternateName,
    description: organization.description,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/logo.png`,
    image: absoluteUrl(seo.ogImage),
    telephone: contact.phoneDisplay,
    address: {
      '@type': 'PostalAddress',
      streetAddress: organization.streetAddress,
      addressLocality: organization.locality,
      addressRegion: organization.region,
      addressCountry: 'CO'
    },
    areaServed: { '@type': 'City', name: organization.locality },
    sport: 'Natación',
    sameAs: [social.facebook, social.instagram, social.youtube].filter(Boolean),
    hasOfferCatalog: programs?.visible
      ? {
        '@type': 'OfferCatalog',
        name: 'Programas',
        itemListElement: programs.items.map((program) => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', name: program.name, description: program.description }
        }))
      }
      : undefined
  };
}

export function renderHead(content) {
  const { seo } = content.settings;
  const image = absoluteUrl(seo.ogImage);
  const fonts = googleFontsHref(content);
  return [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${esc(seo.description)}" />`,
    `<meta property="og:title" content="${esc(seo.ogTitle)}" />`,
    `<meta property="og:description" content="${esc(seo.ogDescription)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:alt" content="${esc(seo.ogImageAlt)}" />`,
    `<meta name="twitter:title" content="${esc(seo.ogTitle)}" />`,
    `<meta name="twitter:description" content="${esc(seo.ogDescription)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
    ...(fonts ? [`<link rel="stylesheet" href="${esc(fonts)}" />`] : []),
    `<script type="application/ld+json">\n${jsonForScript(structuredData(content))}\n</script>`
  ].join('\n    ');
}
