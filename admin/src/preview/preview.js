/*
  Vista previa del panel. Recibe el borrador por postMessage (solo del panel,
  del mismo origen), lo valida y lo dibuja con el mismo render del sitio. Si
  el borrador tiene errores, conserva el último dibujo bueno. No carga
  script.js, motion.js ni los videos de Instagram: todo se muestra ya visible.
  Un clic en una sección le pide al panel que abra su formulario.
*/
import { renderPage } from '../../../src/render/index.js';
import { validateContent } from '../../../src/content/schema.js';
import { MESSAGE, fromSameOrigin } from './protocol.js';
import { withImageUrls, visibleSectionIndexes } from './prepare.js';

const root = document.getElementById('preview-root');
const panel = window.parent;
const post = (message) => panel.postMessage(message, location.origin);
let focused = null;

function highlight(index) {
  root.querySelectorAll('.preview-selected').forEach((element) => element.classList.remove('preview-selected'));
  const block = index === null ? null : root.querySelector(`[data-section-index="${index}"]`);
  block?.classList.add('preview-selected');
  return block;
}

function draw(content, images) {
  let body;
  try {
    if (validateContent(content).errors.length) return post({ type: MESSAGE.invalid });
    ({ body } = renderPage(withImageUrls(content, images)));
  } catch {
    return post({ type: MESSAGE.invalid });
  }
  const scroll = window.scrollY;
  root.innerHTML = body;
  const blocks = root.querySelector('main')?.children ?? [];
  visibleSectionIndexes(content).forEach((index, position) => {
    if (blocks[position]) blocks[position].dataset.sectionIndex = String(index);
  });
  root.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
  const year = root.querySelector('#year');
  if (year) year.textContent = String(new Date().getFullYear());
  highlight(focused);
  window.scrollTo(0, scroll);
  return post({ type: MESSAGE.rendered });
}

window.addEventListener('message', (event) => {
  if (event.source !== panel || !fromSameOrigin(event)) return;
  const { type } = event.data;
  if (type === MESSAGE.render) draw(event.data.content, event.data.images ?? {});
  if (type === MESSAGE.focus) {
    focused = event.data.index;
    highlight(focused)?.scrollIntoView({ block: 'start' });
  }
});

// Ningún enlace ni botón navega: un clic elige qué editar.
root.addEventListener('click', (event) => {
  event.preventDefault();
  const block = event.target.closest('[data-section-index]');
  if (block) return post({ type: MESSAGE.pick, target: { kind: 'section', index: Number(block.dataset.sectionIndex) } });
  if (event.target.closest('.site-header')) return post({ type: MESSAGE.pick, target: { kind: 'settings', key: 'header' } });
  if (event.target.closest('.site-footer')) return post({ type: MESSAGE.pick, target: { kind: 'settings', key: 'footer' } });
  return undefined;
});
root.addEventListener('submit', (event) => event.preventDefault());

post({ type: MESSAGE.ready });
