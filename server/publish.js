/*
  Publicación desde el panel:
    1. normaliza, valida y renderiza en seco el contenido (422 si falla);
    2. compara la cabeza de la rama con la versión de partida: si la rama
       avanzó, responde 409 solo si site.json cambió desde esa versión, salvo
       que la cabeza ya tenga este mismo contenido (se perdió la respuesta de
       un intento anterior);
    3. arma un árbol con site.json y las imágenes nuevas que el contenido usa,
       crea el commit y mueve la rama sin forzar (409 si avanzó);
    4. registra autor, fecha, commit y resumen en Redis, en la lista de su rama.
  El nombre de quien publica queda solo en Redis, no en el repositorio público.
*/
import {
  normalizeContent, validateContent, collectImages, serializeContent, sectionDefinition
} from '../src/content/schema.js';
import { renderPage } from '../src/render/index.js';
import { HttpError } from './http.js';
import { uploadKey } from './images.js';

export const CONTENT_PATH = 'content/site.json';
/** Historial por rama: Producción y Preview comparten la misma base Redis. */
export const publishLog = (branch) => `publishes:${branch}`;
export const PUBLISH_LOG_SIZE = 50;
export const COMMIT_AUTHOR = { name: 'Panel Aquaswim', email: 'panel@corporacionaquaswim.com' };

const SHA = /^[0-9a-f]{40}$/;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const invalid = (errors) => new HttpError(422, 'El contenido tiene errores.', { errors });
const conflict = () => new HttpError(409, 'Alguien publicó cambios mientras editabas.', { code: 'conflict' });

/** Nombres de lo que cambió entre dos versiones del contenido, para el commit y el historial. */
export function changeSummary(before, after) {
  const labels = [];
  if (!same(before?.settings, after.settings)) labels.push('Ajustes generales');
  const previous = new Map((before?.sections ?? []).map((item) => [item?.type, item]));
  for (const item of after.sections) {
    if (!same(previous.get(item.type), item)) labels.push(sectionDefinition(item.type).label);
  }
  const order = (content) => (content?.sections ?? []).map((item) => item?.type).join();
  if (order(before) !== order(after)) labels.push('Orden de las secciones');
  return labels;
}

/** Entradas del árbol para las imágenes nuevas; error si una imagen no existe ni se subió. */
async function imageEntries(content, images, { github, redis, treeSha }) {
  const existing = await github.getTreePaths(treeSha);
  const offered = new Map();
  for (const image of Array.isArray(images) ? images : []) {
    if (typeof image?.path === 'string' && typeof image?.sha === 'string' && SHA.test(image.sha)) {
      offered.set(image.path, image.sha);
    }
  }
  const entries = new Map();
  const errors = [];
  for (const { path, value } of collectImages(content)) {
    const repoPath = `public${value}`;
    if (existing.has(repoPath) || entries.has(repoPath)) continue;
    const sha = offered.get(value);
    if (sha && (await redis.command(['GET', uploadKey(sha)])) === value) {
      entries.set(repoPath, { path: repoPath, sha });
    } else {
      errors.push({ path, message: 'No se encontró esta imagen. Vuelve a subirla.' });
    }
  }
  if (errors.length) throw invalid(errors);
  return [...entries.values()];
}

export async function publish(body, { github, redis, branch, user, now = () => new Date() }) {
  const { content: raw, baseCommit, images } = body ?? {};
  if (typeof baseCommit !== 'string' || !SHA.test(baseCommit)) {
    throw new HttpError(400, 'Falta la versión de partida del borrador.');
  }

  const content = normalizeContent(raw);
  const { errors } = validateContent(content);
  if (errors.length) throw invalid(errors);
  try {
    renderPage(content);
  } catch (error) {
    throw invalid([{ path: '', message: `No se pudo generar la página: ${error.message}` }]);
  }

  const head = await github.getBranchHead(branch);
  const file = await github.getFile(CONTENT_PATH, head);
  const current = file ? normalizeContent(JSON.parse(file.text)) : null;
  if (head !== baseCommit) {
    if (current && same(current, content)) return { status: 'alreadyPublished', commit: head };
    // La rama avanzó: solo es conflicto si site.json cambió desde la versión de partida.
    const base = await github.getFile(CONTENT_PATH, baseCommit);
    if (!base || !file || base.sha !== file.sha) throw conflict();
  }
  if (current && same(current, content)) return { status: 'unchanged', commit: head };

  const { tree: baseTree } = await github.getCommit(head);
  const imageFiles = await imageEntries(content, images, { github, redis, treeSha: baseTree });
  const summary = changeSummary(current, content);
  const tree = await github.createTree(baseTree, [
    { path: CONTENT_PATH, content: serializeContent(content) },
    ...imageFiles
  ]);
  const commit = await github.createCommit({
    message: `Actualiza el contenido desde el panel\n\nCambios: ${summary.join(', ')}`,
    tree,
    parent: head,
    author: COMMIT_AUTHOR
  });
  try {
    await github.updateBranch(branch, commit);
  } catch (error) {
    if (error.status === 409 || error.status === 422) throw conflict();
    throw error;
  }

  const entry = { commit, username: user.username, name: user.name, date: now().toISOString(), summary };
  try {
    await redis.pipeline([
      ['LPUSH', publishLog(branch), JSON.stringify(entry)],
      ['LTRIM', publishLog(branch), 0, PUBLISH_LOG_SIZE - 1]
    ]);
  } catch (error) {
    console.error('[api] no se pudo registrar la publicación', commit, error);
  }
  return { status: 'published', commit, summary };
}

export async function listPublishes(redis, branch) {
  const raws = await redis.command(['LRANGE', publishLog(branch), 0, PUBLISH_LOG_SIZE - 1]);
  return raws.map((raw) => JSON.parse(raw));
}
