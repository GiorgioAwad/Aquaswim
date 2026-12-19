/*
  Rutas dentro del contenido: arreglos de claves e índices, como
  ['sections', 2, 'items', 0, 'name']. pathKey las escribe con puntos, igual
  que las rutas de validateContent ("sections.2.items.0.name").
  Ninguna función modifica el original: devuelven copias.
*/

export const pathKey = (path) => path.join('.');

export const parsePath = (key) =>
  (key ? key.split('.').map((part) => (/^\d+$/.test(part) ? Number(part) : part)) : []);

export const getIn = (value, path) =>
  path.reduce((current, key) => (current === null || current === undefined ? undefined : current[key]), value);

export function setIn(value, path, next) {
  if (path.length === 0) return next;
  const [key, ...rest] = path;
  const child = setIn(value?.[key], rest, next);
  if (Array.isArray(value)) {
    const copy = [...value];
    copy[key] = child;
    return copy;
  }
  return { ...value, [key]: child };
}

export const updateIn = (value, path, update) => setIn(value, path, update(getIn(value, path)));

export function moveItem(list, from, to) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export const removeAt = (list, index) => list.filter((_, position) => position !== index);
