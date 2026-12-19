/*
  Ayudas del editor que dependen del esquema: elementos nuevos de una lista,
  problemas de validación por campo y qué parte del panel abrir para una ruta.
*/
import { pathKey } from './paths.js';

/** Elemento vacío con la forma de los campos: textos vacíos, el primer ícono, casillas sin marcar. */
export function newItem(fields) {
  const item = {};
  for (const field of fields) {
    switch (field.type) {
      case 'boolean':
        item[field.key] = false;
        break;
      case 'icon':
        item[field.key] = Object.keys(field.options)[0];
        break;
      case 'group':
        item[field.key] = newItem(field.fields);
        break;
      case 'list':
        item[field.key] = Array.from({ length: field.min }, () => newItem(field.fields));
        break;
      default:
        item[field.key] = '';
    }
  }
  return item;
}

/** Problemas agrupados por ruta: 'sections.2.title' → { errors: [...], warnings: [...] }. */
export function indexIssues({ errors, warnings }) {
  const index = new Map();
  const slot = (path) => {
    if (!index.has(path)) index.set(path, { errors: [], warnings: [] });
    return index.get(path);
  };
  for (const { path, message } of errors) slot(path).errors.push(message);
  for (const { path, message } of warnings) slot(path).warnings.push(message);
  return index;
}

/** Cantidad de errores en una ruta o dentro de ella. */
export function errorsUnder(issues, path) {
  const key = pathKey(path);
  let count = 0;
  for (const [issuePath, { errors }] of issues) {
    if (issuePath === key || issuePath.startsWith(`${key}.`)) count += errors.length;
  }
  return count;
}

/** Qué abrir en el panel para una ruta de validación. Las secciones se eligen por tipo. */
export function selectionFor(content, path) {
  const [root, key] = path.split('.');
  if (root === 'sections' && /^\d+$/.test(key ?? '')) {
    const type = content.sections[Number(key)]?.type;
    return type ? { kind: 'section', type } : null;
  }
  if (root === 'settings' && key) return { kind: 'settings', key };
  return null;
}
