import { MAX_PIECES, sectionPieces } from '../../../src/content/pieces.js';
import { movable } from '../lib/transfer.js';

export function moveFromPreview(content, { from, over, after }) {
  const sections = content.sections;
  const source = sections.findIndex(({ type }) => type === from.type);
  const target = sections.findIndex(({ type }) => type === over.type);
  if (!sections[source]?.visible || !sections[target]?.visible) return;

  const offset = after ? 1 : 0;
  const sameSection = source === target;
  const position = (start, end) => end + offset - Number(start < end);
  if (Number.isInteger(from.item)) {
    const list = sections[source][from.list];
    if (!sameSection || from.list !== over.list || !Array.isArray(list) ||
        !list[from.item] || !list[over.item] || from.item === over.item) return;
    const to = position(from.item, over.item);
    if (to === from.item) return;
    return { action: { type: 'listMove', path: ['sections', source, from.list], from: from.item, to },
      selection: { ...from, item: to } };
  }

  if (from.piece == null) {
    const to = position(source, target);
    if (!source || !to || sameSection || source === to) return;
    return { action: { type: 'sectionMove', from: source, to }, selection: { type: from.type } };
  }

  const pieces = sectionPieces(sections[source]);
  const piece = pieces[from.piece];
  if (!piece) return;
  const incoming = sameSection ? pieces : sectionPieces(sections[target]);
  if (over.piece != null && !incoming[over.piece]) return;
  const at = over.piece ?? (incoming.length - (sameSection ? 1 : 0));
  if (sameSection) {
    const to = over.piece == null ? at : position(from.piece, at);
    if (from.piece === to || from.piece === over.piece) return;
    return { action: { type: 'listMove', path: ['sections', source, 'pieces'], from: from.piece, to },
      selection: { type: from.type, piece: to } };
  }

  if (incoming.length >= MAX_PIECES || !movable(sections[source], piece)) return;
  const to = over.piece == null ? at : at + offset;
  return { action: { type: 'transfer', mode: 'move', from: { section: source, piece: from.piece }, to: { section: target, position: to } },
    selection: { type: over.type, piece: to } };
}
