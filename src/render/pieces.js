/*
  Render de piezas. Cada sección es una lista ordenada de piezas (ver
  src/content/pieces.js); la sección aporta su envoltorio y un mapa
  `renderers` con una función por pieza de plantilla:

    renderPieces(section, { eyebrow: (section, ctx) => '<p>…</p>' }, ctx)

  Cada pieza va en <div class="piece piece-<ref|text|image> [w-… v-…]" style="…">
  dentro de un contenedor con la clase `pieces` (cuadrícula de 6 columnas desde
  760 px; el envoltorio de la sección lo pone). Sin estilo ni ancho, el div no
  añade nada visible.
*/
import { esc, richParagraphs, richInline } from './escape.js';
import { piecesFor, sectionPieces, isFreePiece, freeKind } from '../content/pieces.js';
import { blockInlineStyle } from '../content/block-style.js';

const WIDTH_CLASS = { '1/3': 'w-1-3', '1/2': 'w-1-2', '2/3': 'w-2-3' };
const VALIGN_CLASS = { center: 'v-center', end: 'v-end' };
// Una clase por ajuste de texto: el CSS hace que los descendientes lo hereden en lugar de usar el suyo.
const STYLE_CLASS = {
  font: 'has-font', size: 'has-size', weight: 'has-weight', color: 'has-color',
  align: 'has-align', lineHeight: 'has-lh', letterSpacing: 'has-ls', uppercase: 'has-upper'
};

function classes(name, piece, layout, kind) {
  const list = ['piece', `piece-${name}`];
  if (Object.hasOwn(WIDTH_CLASS, layout?.width)) list.push(WIDTH_CLASS[layout.width]);
  if (Object.hasOwn(VALIGN_CLASS, layout?.valign)) list.push(VALIGN_CLASS[layout.valign]);
  if (kind === 'text' && piece.style) {
    for (const [key, cls] of Object.entries(STYLE_CLASS)) if (piece.style[key] !== undefined) list.push(cls);
  }
  return list.join(' ');
}

function wrap(name, piece, layout, kind, inner) {
  const css = blockInlineStyle(piece, kind);
  return `<div class="${classes(name, piece, layout, kind)}"${css ? ` style="${esc(css)}"` : ''}>${inner}</div>`;
}

/** Contenido de una pieza libre: texto (párrafo, título o subtítulo) o imagen. */
export function renderFreePiece(piece) {
  const kind = freeKind(piece);
  if (kind === 'image') {
    return wrap('image', piece, piece.layout, 'image', `<img src="${esc(piece.image)}" alt="${esc(piece.imageAlt)}" loading="lazy" />`);
  }
  if (kind === 'pdf') {
    const label = esc(piece.pdfLabel);
    const download = '<svg class="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
    const link = `<a class="button button-outline pdf-link" href="${esc(piece.pdf)}" download="${label}.pdf">${download}<span>${label}</span><span class="pdf-format">PDF</span></a>`;
    return wrap('pdf', piece, piece.layout, 'text', link);
  }
  const tag = { heading: 'h2', subheading: 'h3' }[piece.role];
  const inner = tag ? `<${tag}>${richInline(piece.text)}</${tag}>` : richParagraphs(piece.text);
  return wrap('text', piece, piece.layout, 'text', inner);
}

export function renderPieces(section, renderers, ctx) {
  const defs = new Map(piecesFor(section.type).map((def) => [def.id, def]));
  return sectionPieces(section).map((piece) => {
    if (isFreePiece(piece)) return renderFreePiece(piece);
    const render = Object.hasOwn(renderers, piece.ref) ? renderers[piece.ref] : null;
    const def = defs.get(piece.ref);
    if (!render || !def) return '';
    const inner = render(section, ctx);
    if (!inner) return '';
    return wrap(piece.ref, piece, piece.layout ?? def.defaultLayout, def.kind === 'image' ? 'image' : 'text', inner);
  }).filter(Boolean).join('\n');
}

