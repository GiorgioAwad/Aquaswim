/* Vista previa interactiva. Las rutas de edición solo se añaden al DOM
   del panel. El sitio público conserva sus enlaces y controles originales. */
import { renderPage } from '../../../src/render/index.js';
import { MESSAGE, fromSameOrigin } from './protocol.js';
import { googleFontsHref } from '../../../src/content/block-style.js';
import { sectionLabel } from '../../../src/content/schema.js';
import { FREE_LABELS, freeKind, isFreePiece, pieceFields, piecesFor, sectionPieces } from '../../../src/content/pieces.js';
import { preparePreview, withImageUrls, visibleSectionIndexes } from './prepare.js';
import { moveTarget, previewDrag, visualBox } from './drag.js';

const root = document.getElementById('preview-root');
const panel = window.parent;
const post = (message) => panel.postMessage(message, location.origin);
let focused = null;
let blocks = new Map();
let content;
let version;
let hovered;
const tools = document.querySelector('.preview-tools');
const handle = tools.querySelector('[data-preview-handle]');
const parentButton = tools.querySelector('[data-preview-parent]');
const drag = previewDrag({ root, handle, selected: selectedBlock, getContent: () => content,
  line: document.querySelector('.preview-drop-line'), onMove: (move) => post({ type: MESSAGE.move, version, move }) });

function toggleMenu(open) {
  const button = root.querySelector('.menu-toggle');
  if (!button) return;
  button.setAttribute('aria-expanded', String(open));
  button.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  root.querySelector('.main-nav').classList.toggle('open', open);
  document.body.classList.toggle('menu-open', open);
}

function selectedBlock() {
  if (!focused) return null;
  if (focused.kind === 'section') {
    const section = blocks.get(focused.type);
    if (focused.piece != null) {
      const piece = section?.querySelector(`[data-piece-index="${focused.piece}"]`);
      if (piece && focused.item != null) {
        const item = [...piece.querySelectorAll('[data-preview-item]')].find((node) =>
          node.dataset.previewList === focused.list && Number(node.dataset.previewItem) === focused.item);
        if (item) return item;
      }
      if (piece) return piece;
    }
    return section;
  }
  const selector = { header: '.nav-shell', footer: '.site-footer', social: '.footer-social', contact: '.floating-whatsapp' }[focused.key];
  return selector ? root.querySelector(selector) : null;
}

function placeTools() {
  const block = selectedBlock();
  const rect = block && visualBox(block).getBoundingClientRect();
  const header = root.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
  const inHeader = block?.matches('.nav-shell');
  tools.hidden = !rect || (!inHeader && rect.bottom < header) || rect.top >= innerHeight || (rect.width === 0 && rect.height === 0);
  if (tools.hidden) return;
  const { width, height } = tools.getBoundingClientRect();
  const above = rect.top - height - 5;
  const top = above > header ? above : Math.max(rect.top, header) + 5;
  tools.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, rect.right - width - 4))}px`;
  tools.style.top = `${Math.min(innerHeight - height - 8, top)}px`;
}

function highlight(scroll) {
  root.querySelector('.preview-selected')?.classList.remove('preview-selected');
  const block = selectedBlock();
  if (block) {
    const target = visualBox(block);
    target.classList.add('preview-selected');
    if (scroll && !target.matches('.floating-whatsapp,.nav-shell')) {
      // Desplazar solo el documento del iframe, sin mover el editor ni el marco escalado.
      const header = root.querySelector('.site-header').getBoundingClientRect().bottom;
      const rect = target.getBoundingClientRect();
      if (rect.top < header || rect.bottom > innerHeight) window.scrollTo(0, window.scrollY + rect.top - header - 12);
    }
  }
  const target = moveTarget(block);
  handle.hidden = !content || !target || (target.type === 'hero' && target.piece == null);
  parentButton.hidden = target?.piece == null;
  parentButton.textContent = target?.item == null ? 'Sección' : 'Grupo';
  placeTools();
}

// Cada tarjeta abre la entrada correspondiente y enfoca su campo principal.
const lists = [
  ['.stat', 'items', 'value'],
  ['.program-card', 'items', 'name'],
  ['.identity-card', 'identity', 'title'],
  ['.value-entry', 'values', 'name'],
  ['.objectives li', 'objectives', 'text'],
  ['.recognition p', 'recognitions', 'title'],
  ['.method-principle', 'principles', 'title'],
  ['.coach-commitments li', 'commitments', 'text'],
  ['.reel-card', 'items', 'code'],
  ['.resource-links a', 'items', 'label']
];

const fields = {
  '#hero-title .line:first-child': 'titleLine1', '#hero-title .line:last-child': 'titleLine2',
  '.hero-lead': 'lead', '.hero-actions a:first-child': 'primaryCta.label', '.hero-actions a:last-child': 'secondaryCta.label',
  '.section-heading h2, .method-intro h2, .coach-story h2, .signup-copy h2, .institutional-intro h2, .resources-heading h2, .custom-section h2': 'title',
  '.section-heading > p:last-child, .signup-copy p:last-child, .method-intro p, .institutional-intro > p': 'intro',
  '.custom-section p': 'body', '.custom-section img, .location-photo, .coach-portrait': 'image',
  '.values-heading': 'valuesTitle', '.objectives summary': 'objectivesTitle', '.objectives-content > p': 'objectivesIntro',
  '.method-intro a': 'link.label', '.coach-subtitle': 'subtitle', '.coach-statement': 'quote',
  '.reel-footer': 'moreLabel', '.location-map': 'mapQuery', '#location-title': 'city',
  '.location-summary .button': 'directionsLabel', '.location-summary p:not(.eyebrow)': 'address',
  '.signup-form .form-heading': 'formTitle', '.signup-form .field': 'selectLabel',
  '.signup-form button': 'submitLabel', '.signup-form .whatsapp-inline': 'whatsappLabel',
  '.hero-scene, .hero-shade, .method-scene': 'image', '.piece-address p': 'address',
  '.piece-directions .button': 'directionsLabel', '.signup-form .form-heading p': 'formIntro',
  '.signup-form .form-status': 'statusText', '.objectives summary small': 'objectivesLabel',
  '.nav-cta': 'ctaLabel', '.footer-brand p': 'tagline', '#footer-nav-title': 'navTitle',
  '.footer-social h2': 'socialTitle', '.site-footer .legal': 'legal', '.floating-whatsapp span': 'floatingLabel'
};

const itemFields = {
  '.stat p > span': 'label', '.program-card img': 'image', '.program-copy p': 'tagline',
  '.program-copy > span': 'description', '.program-action': 'actionLabel',
  '.identity-card .eyebrow': 'eyebrow', '.identity-card p:not(.eyebrow)': 'body',
  '.value-entry dd': 'description', '.recognition p span': 'detail',
  '.method-principle p': 'text', '.reel-card img': 'image',
  '.reel-copy small': 'eyebrow', '.reel-copy strong': 'title'
};

function markFields() {
  for (const [selector, field] of Object.entries(fields)) {
    root.querySelectorAll(selector).forEach((node) => {
      const piece = node.closest('[data-piece-index]');
      if (!piece || (piece.dataset.previewRef && pieceFields(piece.dataset.section, piece.dataset.previewRef).includes(field.split('.')[0]))) {
        node.dataset.edit = field;
      }
    });
  }
  for (const [selector, list, key] of lists) {
    root.querySelectorAll(selector).forEach((node, index) => {
      node.dataset.edit = [list, index, key].join('.');
      node.dataset.previewList = list;
      node.dataset.previewItem = String(index);
      if (!node.matches('a,button')) node.tabIndex = 0;
    });
  }
  for (const [selector, field] of Object.entries(itemFields)) {
    root.querySelectorAll(selector).forEach((node) => {
      const item = node.closest('[data-preview-item]');
      node.dataset.edit = `${item.dataset.previewList}.${item.dataset.previewItem}.${field}`;
    });
  }
  root.querySelectorAll('.location-map iframe, .signup-form select').forEach((control) => { control.tabIndex = -1; });
}

// Mantiene en el iframe el <link> de las fuentes extra del borrador.
function syncFonts(href) {
  let link = document.getElementById('preview-fonts');
  if (!href) return link?.remove();
  if (!link) {
    link = document.createElement('link');
    link.id = 'preview-fonts';
    link.rel = 'stylesheet';
    document.head.append(link);
  }
  if (link.getAttribute('href') !== href) link.setAttribute('href', href);
}

function markPieces(section, block, type, index) {
  const found = [...block.querySelectorAll('.piece')];
  sectionPieces(section).forEach((piece, position) => {
    const free = isFreePiece(piece);
    const name = free ? freeKind(piece) : piece.ref;
    const at = found.findIndex((node) => node.classList.contains('piece-' + name));
    if (at === -1) return; // Algunas piezas opcionales se omiten cuando están vacías.
    const node = found[at];
    found.splice(at, 1);
    node.dataset.section = type;
    node.dataset.sectionIndex = index + '.' + position;
    node.dataset.pieceIndex = String(position);
    node.tabIndex = 0;
    if (free) node.dataset.edit = `pieces.${position}.${name === 'pdf' ? 'pdfLabel' : name}`;
    else node.dataset.previewRef = piece.ref;
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', free ? FREE_LABELS[name] : piecesFor(type).find(({ id }) => id === name).label);
  });
}

function draw(draft, images, published, renderedVersion) {
  const preview = preparePreview(draft);
  const source = preview ?? published;
  drag.stop();
  content = preview ? draft : null;
  version = renderedVersion;
  const previous = selectedBlock();
  const oldIndex = previous?.dataset.sectionIndex;
  const scroll = window.scrollY;
  const open = root.querySelector('.objectives')?.open;
  const menuOpen = document.body.classList.contains('menu-open');
  const positions = [...root.querySelectorAll('.reel-grid,.program-grid')].map((row) => [row.className, row.scrollLeft]);
  syncFonts(googleFontsHref(source));
  root.innerHTML = renderPage(withImageUrls(source, images)).body;
  if (menuOpen) toggleMenu(true);
  blocks = new Map();
  const sections = root.querySelectorAll('main > section');
  visibleSectionIndexes(source).forEach((index, position) => {
    const block = sections[position];
    const type = source.sections[index].type;
    block.dataset.sectionIndex = String(index);
    block.dataset.section = type;
    block.tabIndex = 0;
    block.setAttribute('aria-label', sectionLabel(source.sections[index]));
    blocks.set(type, block);
    markPieces(source.sections[index], block, type, index);
  });
  root.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
  const objectives = root.querySelector('.objectives');
  if (objectives && open) objectives.open = true;
  for (const [name, offset] of positions) {
    const row = root.getElementsByClassName(name)[0];
    if (row) row.scrollLeft = offset;
  }
  root.querySelector('#year').textContent = String(new Date().getFullYear());
  markFields();
  window.scrollTo(0, scroll);
  highlight(!previous || oldIndex !== selectedBlock()?.dataset.sectionIndex);
  post({ type: preview ? MESSAGE.rendered : MESSAGE.invalid, incomplete: preview !== draft });
}

window.addEventListener('message', (event) => {
  if (event.source !== panel || !fromSameOrigin(event)) return;
  const { type } = event.data;
  if (type === MESSAGE.render) {
    try {
      draw(event.data.content, event.data.images ?? {}, event.data.published, event.data.version);
    } catch {
      content = null;
      highlight(false);
      post({ type: MESSAGE.invalid });
    }
  }
  if (type === MESSAGE.focus) {
    const block = selectedBlock();
    focused = event.data.selection;
    tools.style.setProperty('--preview-ui-scale', 1 / event.data.scale);
    if (selectedBlock() !== block) toggleMenu(false);
    highlight(selectedBlock() !== block);
  }
});

function pick(node) {
  const link = node.closest('.main-nav a, .footer-navigation a, .scroll-cue, .brand');
  if (link) {
    const section = document.getElementById(link.hash.slice(1));
    if (section?.dataset.section) return { kind: 'section', type: section.dataset.section };
  }
  const block = node.closest('[data-section]');
  if (block) {
    const piece = node.closest('[data-piece-index]');
    const item = node.closest('[data-preview-item]');
    const edit = node.closest('[data-edit]')?.dataset.edit;
    return {
      kind: 'section', type: block.dataset.section, field: edit,
      piece: piece ? Number(piece.dataset.pieceIndex) : undefined,
      list: item?.dataset.previewList, item: item ? Number(item.dataset.previewItem) : undefined
    };
  }
  const field = node.closest('[data-edit]')?.dataset.edit;
  if (node.closest('.floating-whatsapp, .social-links a[href*="whatsapp"]')) return { kind: 'settings', key: 'contact', field };
  if (node.closest('.social-links a')) return { kind: 'settings', key: 'social' };
  if (node.closest('.site-header')) return { kind: 'settings', key: 'header', field };
  if (node.closest('.site-footer')) return { kind: 'settings', key: 'footer', field };
}

function select(target, { edit = false, selectOnly = false, scroll = false } = {}) {
  if (!target) return;
  focused = target;
  highlight(scroll);
  post({ type: MESSAGE.pick, target, edit, selectOnly });
}

tools.querySelector('[data-preview-edit]').addEventListener('click', () => {
  const block = selectedBlock();
  select({ ...focused, field: focused.field ?? block?.dataset.edit }, { edit: true });
});
parentButton.addEventListener('click', () => {
  const target = { kind: 'section', type: focused.type };
  if (focused.item != null) target.piece = focused.piece;
  select(target, { selectOnly: true });
});
window.addEventListener('scroll', placeTools, { passive: true });
window.addEventListener('resize', placeTools);
root.addEventListener('scroll', placeTools, { capture: true, passive: true });
new ResizeObserver(placeTools).observe(root);

root.addEventListener('pointerover', (event) => {
  if (event.pointerType !== 'mouse' || drag.active()) return;
  const editable = event.target.closest('[data-preview-item], [data-section], .site-footer, .nav-shell, .floating-whatsapp');
  hovered?.classList.remove('preview-hover');
  hovered = editable && visualBox(editable);
  hovered?.classList.add('preview-hover');
});
root.addEventListener('pointerleave', () => hovered?.classList.remove('preview-hover'));

root.addEventListener('click', (event) => {
  if (!event.target.closest('.objectives summary')) event.preventDefault();
  const menuOpen = document.body.classList.contains('menu-open');
  if (event.target.closest('.menu-toggle')) return toggleMenu(!menuOpen);
  if (menuOpen) toggleMenu(false);
  const target = pick(event.target);
  const navigation = target?.kind === 'section' && !event.target.closest('[data-section]');
  select(target, { selectOnly: event.pointerType === 'touch', scroll: navigation });
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') toggleMenu(false);
  if (!['Enter', ' '].includes(event.key) || !moveTarget(event.target) || event.target.matches('a, button')) return;
  event.preventDefault();
  select(pick(event.target), { selectOnly: true });
  tools.querySelector('[data-preview-edit]').focus({ preventScroll: true });
});
root.addEventListener('submit', (event) => event.preventDefault());
post({ type: MESSAGE.ready });
