/*
  Preparación del borrador para la vista previa, sin DOM:
    - withImageUrls cambia la ruta de cada archivo pendiente por su blob: URL;
    - visibleSectionIndexes dice qué sección del borrador es cada bloque de
      <main>, para que un clic en la vista previa abra su formulario.
*/
import { blockFields, collectFiles, sectionDefinition, SETTINGS_FIELDS, validateContent } from '../../../src/content/schema.js';
import { parsePath, setIn } from '../lib/paths.js';

export function withImageUrls(content, urls) {
  let result = content;
  for (const { path, value } of collectFiles(content)) {
    if (Object.hasOwn(urls, value)) result = setIn(result, parsePath(path), urls[value]);
  }
  return result;
}

export const visibleSectionIndexes = (content) =>
  content.sections.flatMap((item, index) => (item.visible ? [index] : []));

// Sustituye solo los campos incompletos en una copia. El borrador y su
// validación para publicar siguen intactos, incluso al crear varias secciones.
export function preparePreview(content) {
  const { errors } = validateContent(content);
  let preview = content;
  for (const { path } of errors) {
    const parts = parsePath(path);
    const settings = parts[0] === 'settings';
    let fields = settings ? SETTINGS_FIELDS : sectionDefinition(content.sections[parts[1]]?.type)?.fields;
    let field;
    for (const key of parts.slice(settings ? 1 : 2)) {
      if (typeof key === 'number') continue;
      if (key === 'pieces') { fields = blockFields(content.sections[parts[1]]?.pieces?.[parts[3]] ?? {}); continue; }
      field = fields?.find((candidate) => candidate.key === key);
      fields = field?.fields;
    }
    if (!field) continue;
    const placeholders = {
      text: 'Por completar', textarea: 'Texto pendiente', image: '/logo.png',
      url: '#inicio', icon: Object.keys(field.options ?? {})[0],
      boolean: false
    };
    const value = field.key === 'whatsappPhone' ? '00000000'
      : field.key === 'code' ? 'pendiente' : placeholders[field.type];
    if (value !== undefined) preview = setIn(preview, parts, value);
  }
  if (errors.length && validateContent(preview).errors.length) return null;
  return preview;
}
