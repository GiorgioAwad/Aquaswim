/*
  Lista de piezas de una sección: cada pieza es una tarjeta que se arrastra,
  se sube o baja, se mueve a otra sección, se elimina y se estila. Las piezas
  de plantilla ({ ref }) despliegan los campos que dibujan; las libres, su
  texto o su imagen. Quitar una pieza de plantilla conserva sus campos.
*/
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { blockFields, sectionFields, isCustom } from '../../../src/content/schema.js';
import { FREE_LABELS, MAX_PIECES, piecesFor, sectionPieces, pieceFields, isFreePiece, freeKind } from '../../../src/content/pieces.js';
import { moveItem, removeAt, pathKey } from '../lib/paths.js';
import { movable } from '../lib/transfer.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { Fields } from './fields.jsx';
import { Icon } from './Icon.jsx';
import { TransferButton, pieceName } from './TransferDialog.jsx';
import { BlockStyle } from './BlockStyle.jsx';
import { RichText } from './RichText.jsx';
import { PdfPicker } from './PdfPicker.jsx';
import { Issues, ErrorBadge } from './Issues.jsx';
import { errorsUnder } from '../lib/content-tools.js';

const ROLES = [['paragraph', 'Párrafo'], ['heading', 'Título'], ['subheading', 'Subtítulo']];

export function PieceList({ index, section, selection, ctx }) {
  const pieces = sectionPieces(section);
  const path = ['sections', index, 'pieces'];
  const defs = piecesFor(section.type);
  const [deleting, setDeleting] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [menu, setMenu] = useState(false);
  const keys = useRef([]);
  const nextKey = useRef(0);
  while (keys.current.length < pieces.length) keys.current.push(nextKey.current++);
  keys.current.length = pieces.length;
  // Las tarjetas empiezan desplegadas: se pliegan con su título.
  const [open, setOpen] = useState(() => new Set(keys.current));
  const refs = new Set(pieces.filter((piece) => !isFreePiece(piece)).map((piece) => piece.ref));
  const removed = defs.filter((def) => !refs.has(def.id));
  const full = pieces.length >= MAX_PIECES;
  const card = useRef(null);

  const update = (value) => ctx.dispatch({ type: 'edit', path, value });
  // Un clic en la vista previa (o «Ir al primero») abre la tarjeta de esa pieza.
  const requested = selection?.piece;
  useLayoutEffect(() => {
    if (requested == null || keys.current[requested] === undefined) return;
    setOpen((current) => new Set(current).add(keys.current[requested]));
    setTimeout(() => card.current?.scrollIntoView({ block: 'nearest' }), 0);
  }, [selection]);
  // «Ir al primero» y los clics en la vista previa llevan a un campo: se abre la tarjeta que lo contiene.
  const focusKey = ctx.focusPath?.startsWith('sections.' + index + '.') ? ctx.focusPath.split('.')[2] : null;
  useLayoutEffect(() => {
    if (focusKey === null) return;
    const at = focusKey === 'pieces' ? Number(ctx.focusPath.split('.')[3])
      : pieces.findIndex((piece) => !isFreePiece(piece) && pieceFields(section.type, piece.ref).includes(focusKey));
    if (at >= 0 && keys.current[at] !== undefined) setOpen((current) => new Set(current).add(keys.current[at]));
  }, [ctx.focusPath]);
  const toggle = (key) => setOpen((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  const move = (from, to) => {
    if (to < 0 || to >= pieces.length || from === to) return;
    keys.current = moveItem(keys.current, from, to);
    update(moveItem(pieces, from, to));
    ctx.setFeedback?.('Pieza movida a la posición ' + (to + 1) + '.');
  };
  const add = (piece, at = pieces.length) => {
    const next = [...pieces];
    next.splice(at, 0, piece);
    keys.current.splice(at, 0, nextKey.current++);
    update(next);
    setOpen((current) => new Set(current).add(keys.current[at]));
    setMenu(false);
  };
  const addRemoved = (def) => {
    const order = defs.map((item) => item.id);
    let at = 0;
    pieces.forEach((piece, k) => { if (!isFreePiece(piece) && order.indexOf(piece.ref) < order.indexOf(def.id)) at = k + 1; });
    add({ ref: def.id }, at);
  };
  const remove = (position) => {
    keys.current.splice(position, 1);
    update(removeAt(pieces, position));
    setDeleting(null);
  };

  return (
    <div class="piece-list-editor">
      <div class="add-piece">
        <div class="add-piece-actions">
          <button type="button" class="button" aria-expanded={String(menu)} disabled={full && !removed.length} onClick={() => setMenu(!menu)}>
            <Icon name="plus" />Agregar pieza
          </button>
          <PdfPicker label="Agregar PDF" disabled={full} onFileAdded={ctx.onImageAdded} onPick={(pdf, pdfLabel) => {
            if (full) return;
            add({ pdf, pdfLabel });
            ctx.onPieceAdded(index, pieces.length);
          }} />
        </div>
        {menu ? (
          <div class="block-actions" role="group" aria-label="Tipos de pieza">
            <button type="button" class="button" disabled={full} onClick={() => add({ text: '' })}><Icon name="text" />Agregar texto</button>
            <button type="button" class="button" disabled={full} onClick={() => add({ image: '', imageAlt: '' })}><Icon name="photo" />Agregar imagen</button>
            {removed.map((def) => (
              <button type="button" class="button" key={def.id} disabled={full} onClick={() => addRemoved(def)}>
                <Icon name="plus" />Agregar «{def.label}»
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <p class="field-hint">Arrastra una pieza para reordenarla o usa las flechas. Usa <Icon name="transfer" /> para llevarla a otra sección.</p>
      {full ? <p class="field-warning">Llegaste al máximo de {MAX_PIECES} piezas en esta sección.</p> : null}
      {pieces.map((piece, position) => {
        const key = keys.current[position];
        const free = isFreePiece(piece);
        const def = free ? null : defs.find((item) => item.id === piece.ref);
        const kind = free ? freeKind(piece) : def?.kind === 'image' ? 'image' : 'text';
        const name = pieceName(section, piece);
        const label = free ? FREE_LABELS[kind] + ' ' + pieces.slice(0, position + 1).filter((item) => isFreePiece(item) && freeKind(item) === kind).length : name;
        const location = [...path, position];
        const expanded = open.has(key);
        const errors = errorsUnder(ctx.issues, location) + (free ? 0 : fieldErrors(ctx, index, section, piece.ref));
        return (
          <div key={key} ref={requested === position ? card : undefined}
            class={'content-editor block-card piece-card' + (dragging === position ? ' is-dragging' : '') + (requested === position ? ' piece-selected' : '')}
            data-piece={free ? 'libre' : piece.ref}
            onDragOver={(event) => { if (dragging !== null) event.preventDefault(); }}
            onDrop={(event) => {
              event.preventDefault();
              if (dragging !== null && dragging !== position) move(dragging, position);
              setDragging(null);
            }}
            onDragEnd={() => setDragging(null)}>
            <div class="block-toolbar">
              <span class="drag-handle" role="img" aria-label={'Arrastrar ' + label} title="Arrastrar para reordenar"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', String(position));
                  setDragging(position);
                }}>⠿</span>
              <button class="piece-title" type="button" aria-expanded={String(expanded)} onClick={() => toggle(key)}>
                <Icon name={expanded ? 'up' : 'down'} /><strong>{name}</strong><ErrorBadge count={errors} />
              </button>
              {movable(section, piece) ? <TransferButton onTransfer={ctx.onTransfer} origin={{ section: index, piece: position }} name={label} /> : null}
              <button class="icon-button" type="button" aria-label={'Subir ' + label} disabled={!position} onClick={() => move(position, position - 1)}>
                <Icon name="up" />
              </button>
              <button class="icon-button" type="button" aria-label={'Bajar ' + label} disabled={position === pieces.length - 1} onClick={() => move(position, position + 1)}>
                <Icon name="down" />
              </button>
              <button class="icon-button remove" type="button" aria-label={'Eliminar ' + label} onClick={() => setDeleting({ position, label, free })}>
                <Icon name="trash" />
              </button>
            </div>
            {expanded ? (
              <div class="piece-body">
                {free ? <FreeBody piece={piece} kind={kind} path={location} id={'pieza-' + index + '-' + position} ctx={ctx} />
                  : <TemplateBody section={section} index={index} piece={piece} ctx={ctx} />}
                <BlockStyle block={piece} kind={kind === 'image' ? 'image' : 'text'} path={location} ctx={ctx} n={position + 1} name={name} />
              </div>
            ) : null}
          </div>
        );
      })}
      {deleting ? <ConfirmDialog title="Eliminar pieza"
        message={deleting.free
          ? `Se quitará «${deleting.label}» de esta sección.`
          : `Se quitará «${deleting.label}» de esta sección. Sus textos se conservan: puedes volver a ponerla con «Agregar pieza».`}
        danger confirmLabel="Eliminar" onCancel={() => setDeleting(null)}
        onConfirm={() => remove(deleting.position)} /> : null}
    </div>
  );
}

const fieldErrors = (ctx, index, section, ref) =>
  pieceFields(section.type, ref).reduce((total, key) => total + errorsUnder(ctx.issues, ['sections', index, key]), 0);

function TemplateBody({ section, index, piece, ctx }) {
  const wanted = pieceFields(section.type, piece.ref);
  const fields = sectionFields(section)
    .filter((field) => wanted.includes(field.key) && (field.key !== 'imageAlt' || section.image || !isCustom(section.type)));
  return <Fields fields={fields} path={['sections', index]} value={section} ctx={ctx} />;
}

function FreeBody({ piece, kind, path, id, ctx }) {
  if (kind !== 'text') return <Fields fields={blockFields(piece)} path={path} value={piece} ctx={ctx} />;
  const field = blockFields(piece)[0];
  const textPath = [...path, 'text'];
  const fieldId = 'campo-' + pathKey(textPath);
  const issue = ctx.issues.get(pathKey(textPath));
  const value = piece.text ?? '';
  const setRole = (role) => {
    const next = { ...piece };
    if (role === 'paragraph') delete next.role; else next.role = role;
    ctx.dispatch({ type: 'edit', path, value: next });
  };
  return (
    <>
      <div class="field">
        <label class="field-label" for={id + '-tipo'}>Tipo de texto</label>
        <select id={id + '-tipo'} value={piece.role ?? 'paragraph'} onChange={(event) => setRole(event.currentTarget.value)}>
          {ROLES.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      </div>
      <div class="field text-field">
        <label class="field-label" for={fieldId}>{field.label}</label>
        <RichText id={fieldId} label={field.label} value={value} invalid={Boolean(issue?.errors.length)}
          describedBy={issue ? fieldId + '-problemas' : undefined}
          onChange={(next, undoGroup) => ctx.dispatch({ type: 'edit', path: textPath, value: next, undoGroup })} />
        <span class="field-count">{value.length}/{field.max}</span>
        <Issues issue={issue} id={fieldId + '-problemas'} />
      </div>
    </>
  );
}
