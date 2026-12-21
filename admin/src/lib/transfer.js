/*
  Mover o copiar piezas entre secciones. Una pieza libre viaja tal cual. Una
  pieza de plantilla de texto pasa a texto libre (título → role heading) y una
  de imagen a imagen libre, y sale de su sección. Los componentes no se mueven.
*/
import { MAX_PIECES, piecesFor, sectionPieces, isFreePiece } from '../../../src/content/pieces.js';
import { setIn } from './paths.js';

export const pieceDefinition = (section, piece) =>
  isFreePiece(piece) ? null : piecesFor(section.type).find((def) => def.id === piece.ref) ?? null;

/** Las piezas de texto, de imagen y las libres se pueden mover; los componentes no. */
export const movable = (section, piece) => isFreePiece(piece) || pieceDefinition(section, piece)?.kind !== 'component';

/** La pieza tal como quedará en otra sección, o null si no se puede mover. */
export function freeVersion(section, piece) {
  if (isFreePiece(piece)) return structuredClone(piece);
  const def = pieceDefinition(section, piece);
  if (!def || def.kind === 'component') return null;
  const extra = {};
  if (piece.style) extra.style = structuredClone(piece.style);
  if (piece.layout) extra.layout = structuredClone(piece.layout);
  if (def.kind === 'image') return { image: section.image ?? '', imageAlt: section.imageAlt ?? '', ...extra };
  const text = def.fields.map((key) => section[key]).filter((value) => typeof value === 'string' && value.trim()).join(' ');
  return { text, role: def.heading ? 'heading' : 'paragraph', ...extra };
}

export function transferContent(content, { from, to, mode }) {
  const origin = content.sections[from.section];
  const target = content.sections[to.section];
  const list = sectionPieces(origin);
  const moved = origin && list[from.piece] && freeVersion(origin, list[from.piece]);
  if (!moved || !target || from.section === to.section) return content;
  const incoming = sectionPieces(target);
  if (incoming.length >= MAX_PIECES) return content;
  const position = Math.min(Math.max(to.position ?? incoming.length, 0), incoming.length);
  const next = [...incoming];
  next.splice(position, 0, moved);
  content = setIn(content, ['sections', to.section, 'pieces'], next);
  // Copiar solo existe para las libres; una pieza de plantilla siempre sale de su sección.
  if (mode === 'move' || !isFreePiece(list[from.piece])) {
    content = setIn(content, ['sections', from.section, 'pieces'], list.filter((_, index) => index !== from.piece));
  }
  return content;
}
