import { useState } from 'preact/hooks';
import { sectionLabel } from '../../../src/content/schema.js';
import { FREE_LABELS, MAX_PIECES, sectionPieces, isFreePiece, freeKind } from '../../../src/content/pieces.js';
import { freeVersion, pieceDefinition } from '../lib/transfer.js';
import { Dialog } from './Dialog.jsx';
import { Icon } from './Icon.jsx';

export const pieceName = (section, piece) => {
  if (!isFreePiece(piece)) return pieceDefinition(section, piece)?.label ?? piece.ref;
  const kind = freeKind(piece);
  const extract = (piece.text ?? piece.imageAlt ?? piece.pdfLabel)?.replace(/\*\*/g, '').trim().slice(0, 28);
  return FREE_LABELS[kind] + (extract ? ' · ' + extract : '');
};

export function TransferButton({ onTransfer, origin, name }) {
  return (
    <button type="button" class="icon-button transfer" title={'Mover a otra sección · ' + name}
      onClick={() => onTransfer(origin)}>
      <Icon name="transfer" />
      <span class="visually-hidden">Mover a otra sección · {name}</span>
    </button>
  );
}

export function TransferDialog({ content, origin, imageUrls, onClose, onApply }) {
  const source = content.sections[origin.section];
  const piece = sectionPieces(source)[origin.piece];
  const moved = freeVersion(source, piece) ?? {};
  const free = isFreePiece(piece);
  const image = freeKind(moved) === 'image';
  const [index, setIndex] = useState((origin.section + 1) % content.sections.length);
  const [placement, setPlacement] = useState('end');
  const section = content.sections[index];
  const pieces = sectionPieces(section);
  const full = pieces.length >= MAX_PIECES;
  const position = placement === 'end' ? pieces.length : Number(placement);
  const apply = (mode) => onApply({ type: 'transfer', from: origin, to: { section: index, position }, mode });
  const name = pieceName(source, piece);

  return (
    <Dialog title={'Mover a otra sección · ' + name} onClose={onClose}>
      <div class="transfer-summary">
        {image && moved.image ? <img src={imageUrls[moved.image] ?? moved.image} alt="" /> : null}
        <div>
          <strong>{sectionLabel(source)} · {name}</strong>
          <p>{image ? moved.imageAlt || 'Sin descripción' : moved.text ?? moved.pdfLabel}</p>
        </div>
      </div>
      <label class="field">
        <span class="field-label">Sección de destino</span>
        <select value={index} onChange={(event) => { setIndex(Number(event.currentTarget.value)); setPlacement('end'); }}>
          {content.sections.map((item, i) => i !== origin.section &&
            <option key={item.type} value={i}>{i + 1}. {sectionLabel(item)}{item.visible ? '' : ' (oculta)'}</option>)}
        </select>
      </label>
      <label class="field">
        <span class="field-label">Dónde colocarla</span>
        <select key={index} value={placement} onChange={(event) => setPlacement(event.currentTarget.value)}>
          <option value="end">Al final de la sección</option>
          {pieces.map((item, i) => <option key={i} value={i}>Antes de «{pieceName(section, item)}»</option>)}
        </select>
      </label>
      {full ? <p class="field-error">Esta sección alcanzó el máximo de {MAX_PIECES} piezas. Elige otro destino.</p>
        : <p>{free ? 'Copiar conserva el original. Mover lo quita de ' : 'Al moverla, sale de '}{sectionLabel(source)}{free ? '.' : ' y queda como ' + (image ? 'imagen libre' : 'texto libre') + ' en el destino.'}</p>}
      {image && !moved.imageAlt ? <p class="field-warning">Agrega una descripción de la imagen en el destino antes de publicar.</p> : null}
      {!section.visible ? <p class="field-warning">La sección de destino está oculta. Muéstrala para verla en la web.</p> : null}
      <div class="dialog-actions">
        <button class="button button-ghost" type="button" onClick={onClose}>Cancelar</button>
        {free ? <button class="button" type="button" disabled={full} onClick={() => apply('copy')}>Copiar</button> : null}
        <button class="button button-primary" type="button" disabled={full} onClick={() => apply('move')}>Mover</button>
      </div>
    </Dialog>
  );
}
