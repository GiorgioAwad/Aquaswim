/*
  Preparación del borrador para la vista previa, sin DOM:
    - withImageUrls cambia la ruta de cada imagen pendiente por su blob: URL;
    - visibleSectionIndexes dice qué sección del borrador es cada bloque de
      <main>, para que un clic en la vista previa abra su formulario.
*/
import { collectImages } from '../../../src/content/schema.js';
import { parsePath, setIn } from '../lib/paths.js';

export function withImageUrls(content, urls) {
  let result = content;
  for (const { path, value } of collectImages(content)) {
    if (Object.hasOwn(urls, value)) result = setIn(result, parsePath(path), urls[value]);
  }
  return result;
}

export const visibleSectionIndexes = (content) =>
  content.sections.flatMap((item, index) => (item.visible ? [index] : []));
