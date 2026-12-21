const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Texto guardado (con **negrita**) → HTML seguro para el editor.
export const toHtml = (text) => escapeHtml(text).replace(/\*\*(.+?)\*\*/gs, '<strong>$1</strong>');

// DOM del editor → texto guardado. Solo <strong>/<b> y saltos de línea.
export function toMarkdown(node) {
  let out = '';
  for (const child of node.childNodes) {
    if (child.nodeType === 3) out += child.nodeValue;
    else if (child.nodeName === 'BR') out += '\n';
    else if (child.nodeName === 'STRONG' || child.nodeName === 'B') {
      const inner = toMarkdown(child);
      if (inner) out += '**' + inner + '**';
    } else if (child.nodeType === 1) {
      const inner = toMarkdown(child);
      out += (out && !out.endsWith('\n') ? '\n' : '') + inner;
    }
  }
  return out.replace(/\*\*\*\*/g, '');
}
