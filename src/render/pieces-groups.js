/*
  Como renderPieces, pero envuelve cada tramo de piezas CONSECUTIVAS cuyo ref esté en
  `refs` con wrap(html). Sirve para conservar un contenedor del diseño original (p. ej.
  la columna de texto de «Sede») aunque el usuario quite o reordene piezas: el
  envoltorio aparece una vez por tramo y no si el tramo queda vacío.
*/
import { renderPieces } from './pieces.js';
import { sectionPieces, isFreePiece } from '../content/pieces.js';

export function renderPiecesGrouped(section, renderers, ctx, refs, wrap) {
  const inGroup = (piece) => !isFreePiece(piece) && refs.includes(piece.ref);
  const segments = [];
  for (const piece of sectionPieces(section)) {
    const grouped = inGroup(piece);
    const last = segments.at(-1);
    if (last && last.grouped === grouped) last.pieces.push(piece);
    else segments.push({ grouped, pieces: [piece] });
  }
  return segments
    .map(({ grouped, pieces }) => {
      const html = renderPieces({ ...section, pieces }, renderers, ctx);
      return html && grouped ? wrap(html) : html;
    })
    .filter(Boolean)
    .join('\n');
}
