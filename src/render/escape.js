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
