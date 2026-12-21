const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapa texto para contenido y atributos HTML. null y undefined se vuelven ''. */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ENTITIES[char]);

/** Escapa y convierte cada salto de línea en <br />. */
export const text = (value) => esc(value).replace(/\r?\n/g, '<br />');

/** Un <p> por bloque separado con una línea en blanco; dentro del bloque, \n es <br />. */
export const paragraphs = (value) => String(value ?? '')
  .split(/\r?\n[ \t]*\r?\n/)
  .map((block) => block.trim())
  .filter(Boolean)
  .map((block) => `<p>${text(block)}</p>`)
  .join('\n');

/** Una sola línea de texto con **x** en negrita (sin <p>); \n es <br />. */
export const richInline = (value) => text(String(value ?? '').trim()).replace(/\*\*([^*\r\n]+?)\*\*/g, '<strong>$1</strong>');

/** Como paragraphs, y además **x** se vuelve <strong>x</strong>. Se escapa primero; un ** sin cierre queda literal. */
export const richParagraphs = (value) => String(value ?? '')
  .split(/\r?\n[ \t]*\r?\n/)
  .map((block) => block.trim())
  .filter(Boolean)
  .map((block) => `<p>${text(block).replace(/\*\*([^*\r\n]+?)\*\*/g, '<strong>$1</strong>')}</p>`)
  .join('\n');
