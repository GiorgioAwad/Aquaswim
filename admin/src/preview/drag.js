import { moveFromPreview } from './move.js';

const PIECE = '[data-piece-index]';
const ITEM = '[data-preview-item]';
const SECTION = 'main > section[data-section]';

export function visualBox(node) {
  if (node.matches('.location > .piece-photo, .stats-wrap .piece-figures')) return node.firstElementChild;
  if (node.matches('.stats-wrap') && !node.offsetHeight) return node.querySelector('.stats-card') ?? node;
  return node;
}

export function moveTarget(node) {
  if (!node?.matches(`${ITEM}, ${PIECE}, ${SECTION}`)) return;
  const piece = node.closest(PIECE);
  return {
    type: (piece ?? node).dataset.section,
    piece: piece ? Number(piece.dataset.pieceIndex) : undefined,
    list: node.dataset.previewList,
    item: node.matches(ITEM) ? Number(node.dataset.previewItem) : undefined
  };
}

export function previewDrag({ root, handle, line, selected, getContent, onMove }) {
  let drag;
  let frame;
  let suppressClick = false;

  function stop() {
    cancelAnimationFrame(frame);
    if (!drag) return;
    visualBox(drag.node).classList.remove('preview-moving');
    root.classList.remove('preview-dragging');
    line.hidden = true;
    if (drag.active) suppressClick = true;
    drag = null;
  }

  function placement(showLine = false) {
    const { x, y } = drag;
    if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight) return;
    const hit = document.elementFromPoint(x, y);
    const { item, piece, list } = drag.from;
    const section = hit?.closest(SECTION);
    if (!section) return;
    let node = hit.closest(item != null ? ITEM : piece != null ? PIECE : SECTION);
    if (item != null && node?.dataset.previewList !== list) return;
    if (!node && piece != null) {
      // El espacio entre cajas también acepta el arrastre.
      let closest = Infinity;
      for (const candidate of section.querySelectorAll(PIECE)) {
        const rect = visualBox(candidate).getBoundingClientRect();
        const distance = Math.hypot(Math.max(rect.left - x, x - rect.right, 0), Math.max(rect.top - y, y - rect.bottom, 0));
        if (distance >= closest) continue;
        closest = distance;
        node = candidate;
      }
      node ??= section;
    }
    if (!node || node === drag.node) return;

    const rect = visualBox(node).getBoundingClientRect();
    const origin = visualBox(drag.node).getBoundingClientRect();
    const horizontal = node !== section && (rect.left >= origin.right - 2 || rect.right <= origin.left + 2) &&
      Math.min(rect.bottom, origin.bottom) - Math.max(rect.top, origin.top) > 8;
    const after = horizontal ? x > rect.left + rect.width / 2 : y > rect.top + rect.height / 2;
    const move = { from: drag.from, over: moveTarget(node), after };
    if (!moveFromPreview(getContent(), move)) return;
    if (showLine) {
      line.classList.toggle('preview-drop-vertical', horizontal);
      line.style.left = `${horizontal && after ? rect.right : rect.left}px`;
      line.style.top = `${!horizontal && after ? rect.bottom : rect.top}px`;
      line.style.setProperty('--drop-length', `${horizontal ? rect.height : rect.width}px`);
    }
    return move;
  }

  function paint() {
    if (!drag?.active) return;
    const { x, y } = drag;
    const edge = Math.min(90, innerHeight / 5);
    if (x >= 0 && x < innerWidth && y >= 0 && y < innerHeight) {
      const speed = Math.min(0, y - edge) + Math.max(0, y - innerHeight + edge);
      if (speed) window.scrollBy(0, Math.sign(speed) * Math.ceil(Math.abs(speed) / 4));
    }
    const row = drag.from.item != null && drag.node.parentElement;
    if (row && row.scrollWidth > row.clientWidth) {
      const rect = row.getBoundingClientRect();
      const left = Math.max(0, rect.left);
      const right = Math.min(innerWidth, rect.right);
      if (x >= left && x <= right && y >= rect.top && y <= rect.bottom) {
        const speed = Math.min(0, x - left - 32) + Math.max(0, x - right + 32);
        if (speed) row.scrollBy(Math.sign(speed) * Math.ceil(Math.abs(speed) / 4), 0);
      }
    }
    line.hidden = !placement(true);
    frame = requestAnimationFrame(paint);
  }

  window.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary || !getContent()) return;
    suppressClick = false;
    const onHandle = handle.contains(event.target);
    if (!onHandle && (event.pointerType !== 'mouse' || !root.contains(event.target))) return;
    const node = onHandle ? selected() : event.target.closest(`${ITEM}, ${PIECE}`);
    const from = moveTarget(node);
    if (!from || (from.type === 'hero' && from.piece == null)) return;
    const { clientX: x, clientY: y, pointerId: id, screenX, screenY } = event;
    drag = { node, from, id, x, y, screenX, screenY, active: false };
    // La captura se guarda en un elemento estable, fuera del contenido que se vuelve a dibujar.
    if (onHandle) handle.setPointerCapture(id);
  });
  window.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.active || Math.hypot(event.screenX - drag.screenX, event.screenY - drag.screenY) < 6) return;
    drag.active = true;
    handle.setPointerCapture(drag.id);
    visualBox(drag.node).classList.add('preview-moving');
    root.classList.add('preview-dragging');
    window.getSelection()?.removeAllRanges();
    paint();
  });
  window.addEventListener('pointerup', (event) => {
    if (drag?.id !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const move = drag.active && placement();
    stop();
    if (move) onMove(move);
  });
  window.addEventListener('pointercancel', stop);
  window.addEventListener('blur', stop);
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape') stop(); });
  root.addEventListener('dragstart', (event) => event.preventDefault());
  window.addEventListener('click', (event) => {
    if (!suppressClick) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  handle.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key) || !getContent()) return;
    event.preventDefault();
    const node = selected();
    const from = moveTarget(node);
    if (!from) return;
    const candidates = from.item != null ? [...node.closest(PIECE).querySelectorAll(ITEM)].filter((item) => item.dataset.previewList === from.list)
      : from.piece != null ? [...node.closest(SECTION).querySelectorAll(PIECE)].sort((a, b) => a.dataset.pieceIndex - b.dataset.pieceIndex)
        : [...root.querySelectorAll(SECTION)];
    const after = event.key === 'ArrowDown';
    const neighbor = candidates[candidates.indexOf(node) + (after ? 1 : -1)];
    if (!neighbor) return;
    const move = { from, over: moveTarget(neighbor), after };
    if (moveFromPreview(getContent(), move)) onMove(move);
  });

  return { stop, active: () => Boolean(drag?.active) };
}
