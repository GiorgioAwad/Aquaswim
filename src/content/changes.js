/*
  Qué cambió entre dos versiones del contenido. Lo usan el servidor (mensaje
  del commit e historial de publicaciones) y el panel (el contador "N cambios
  sin publicar"). No depende del DOM ni de Node.
*/
import { normalizeContent, sectionLabel } from './schema.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Nombres de lo que cambió: ajustes generales, cada sección cambiada y el orden. */
export function changeSummary(before, after) {
  const labels = [];
  if (!same(before?.settings, after.settings)) labels.push('Ajustes generales');
  const previous = new Map((before?.sections ?? []).map((item) => [item?.type, item]));
  for (const item of after.sections) {
    if (!same(previous.get(item.type), item)) labels.push(sectionLabel(item));
  }
  const current = new Set(after.sections.map((item) => item.type));
  for (const [type, item] of previous) {
    if (!current.has(type) && item) labels.push('Eliminada · ' + sectionLabel(item));
  }
  const oldOrder = [...previous.keys()].filter((type) => current.has(type));
  const newOrder = [...current].filter((type) => previous.has(type));
  if (!before || !same(oldOrder, newOrder)) labels.push('Orden de las secciones');
  return labels;
}

/** Cantidad de cambios del borrador frente a lo publicado; ignora espacios sobrantes. */
export const countChanges = (published, draft) =>
  changeSummary(normalizeContent(published), normalizeContent(draft)).length;
