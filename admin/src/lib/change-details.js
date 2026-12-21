import { FREE_LABELS, freeKind, piecesFor, sectionPieces, isFreePiece } from '../../../src/content/pieces.js';
import { normalizeContent, sectionDefinition, sectionLabel, SETTINGS_FIELDS } from '../../../src/content/schema.js';

const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const refLabel = (type, ref) => piecesFor(type).find((def) => def.id === ref)?.label ?? ref;
const styled = (piece) => JSON.stringify([piece?.style, piece?.layout]);
const freeContent = (piece) => JSON.stringify([piece.text, piece.image, piece.imageAlt, piece.role, piece.pdf, piece.pdfLabel]);

// Quitar, agregar, reordenar y estilar piezas.
function pieceNames(type, before, after) {
  const names = [];
  const old = sectionPieces(before);
  const now = sectionPieces(after);
  const oldRefs = old.filter((piece) => !isFreePiece(piece)).map((piece) => piece.ref);
  const newRefs = now.filter((piece) => !isFreePiece(piece)).map((piece) => piece.ref);
  for (const ref of oldRefs) if (!newRefs.includes(ref)) names.push('Se quitó: ' + refLabel(type, ref));
  for (const ref of newRefs) if (!oldRefs.includes(ref)) names.push('Se agregó: ' + refLabel(type, ref));
  const slot = (piece, refs) => (isFreePiece(piece) ? '*' : refs.includes(piece.ref) ? piece.ref : null);
  const shared = (list, other) => list.map((piece) => slot(piece, other)).filter(Boolean);
  if (!equal(shared(old, newRefs), shared(now, oldRefs))) names.push('Orden de las piezas');
  const oldFree = old.filter(isFreePiece);
  const newFree = now.filter(isFreePiece);
  const difference = newFree.length - oldFree.length;
  if (difference) names.push('Piezas libres (' + (difference > 0 ? '+' : '') + difference + ')');
  for (const ref of oldRefs) {
    const next = now.find((piece) => piece.ref === ref);
    if (next && styled(next) !== styled(old.find((piece) => piece.ref === ref))) names.push('Estilo de: ' + refLabel(type, ref));
  }
  newFree.forEach((piece, i) => {
    if (!oldFree[i]) return;
    const name = `${FREE_LABELS[freeKind(piece)]} ${i + 1}`;
    if (freeContent(piece) !== freeContent(oldFree[i])) names.push(name);
    if (styled(piece) !== styled(oldFree[i])) names.push('Estilo de: ' + name);
  });
  return names;
}

function fieldNames(fields, before, after) {
  return fieldNamesOnly(fields, before, after);
}

function fieldNamesOnly(fields, before, after) {
  return fields.filter(({ key }) => !equal(before[key], after[key])).map(({ key, label, type }) => {
    if (type !== 'list') return label;
    const difference = (after[key]?.length ?? 0) - (before[key]?.length ?? 0);
    if (!difference) return label;
    return label + ' (' + (difference > 0 ? '+' : '') + difference + ')';
  });
}

export function changeDetails(published, draft) {
  const before = normalizeContent(published);
  const after = normalizeContent(draft);
  const rows = [];
  for (const { key, label, fields } of SETTINGS_FIELDS) {
    const names = fieldNames(fields, before.settings[key], after.settings[key]);
    if (names.length) rows.push({ id: key, label, detail: names.join(' · '), selection: { kind: 'settings', key } });
  }
  const previous = new Map(before.sections.map((item) => [item.type, item]));
  const current = new Set(after.sections.map((item) => item.type));
  for (const item of after.sections) {
    const { type } = item;
    const old = previous.get(type);
    if (equal(old, item)) continue;
    const names = old ? [...fieldNames(sectionDefinition(type)?.fields ?? [], old, item), ...pieceNames(type, old, item)] : ['Nueva sección'];
    if (old?.visible !== item.visible) names.unshift(item.visible ? 'Se mostrará' : 'Se ocultará');
    rows.push({ id: type, label: sectionLabel(item), detail: names.join(' · '), selection: { kind: 'section', type } });
  }
  for (const [type, item] of previous) {
    if (!current.has(type)) rows.push({ id: type, label: sectionLabel(item), detail: 'Se eliminará' });
  }
  const oldOrder = [...previous.keys()].filter((type) => current.has(type));
  const newOrder = [...current].filter((type) => previous.has(type));
  if (!equal(oldOrder, newOrder)) {
    rows.push({ id: 'order', label: 'Orden de las secciones', detail: after.sections.map(sectionLabel).join(' → ') });
  }
  return rows;
}
