/*
  Publicación desde el panel:
    1. sube cada imagen pendiente que usa el borrador, una petición por
       imagen, por el límite de 4,5 MB del cuerpo en Vercel;
    2. envía el contenido con la versión de partida y las imágenes;
    3. consulta el estado del despliegue cada 5 s, durante 5 minutos como máximo.
  describePublishError traduce un error a lo que el panel debe mostrar.
*/
import { collectImages } from '../../../src/content/schema.js';

export const POLL_INTERVAL_MS = 5000;
export const POLL_TIMEOUT_MS = 5 * 60 * 1000;
export const PUBLISH_FAILED = 'No se pudo publicar, inténtalo en unos minutos.';

/** Rutas de imagen que usa el contenido, sin repetir. */
export const imagePaths = (content) => new Set(collectImages(content).map(({ value }) => value));

export async function uploadPendingImages({ api, imageStore, content }) {
  const pending = new Set(await imageStore.keys());
  const uploaded = [];
  for (const path of imagePaths(content)) {
    if (!pending.has(path)) continue;
    const result = await api.uploadImage(await imageStore.get(path));
    if (result.path !== path) throw new Error(`La imagen ${path} llegó al servidor como ${result.path}.`);
    uploaded.push({ path: result.path, sha: result.sha });
  }
  return uploaded;
}

export async function publishDraft({ api, imageStore, content, baseCommit, onStep = () => {} }) {
  onStep('uploading');
  const images = await uploadPendingImages({ api, imageStore, content });
  onStep('publishing');
  return api.publish({ content, baseCommit, images });
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Espera el despliegue: 'ready', 'failed' o 'timeout'. Un fallo pasajero no corta la espera. */
export async function waitForDeploy({
  api, commit, onState = () => {}, interval = POLL_INTERVAL_MS, timeout = POLL_TIMEOUT_MS, sleep = wait, now = Date.now
}) {
  const deadline = now() + timeout;
  while (now() < deadline) {
    await sleep(interval);
    let state;
    try {
      ({ state } = await api.deployStatus(commit));
    } catch (error) {
      if (error?.status === 401) throw error;
      continue;
    }
    onState(state);
    if (state === 'ready' || state === 'failed') return state;
  }
  return 'timeout';
}

/** Qué mostrar ante un error al publicar. */
export function describePublishError(error) {
  if (error?.code === 'conflict') return { kind: 'conflict' };
  if (error?.status === 422 && error.errors?.length) return { kind: 'invalid', errors: error.errors, message: error.message };
  const status = error?.status;
  if (status === 0 || (status >= 400 && status < 500 && error.code !== 'notJson')) {
    return { kind: 'message', message: error.message };
  }
  return { kind: 'message', message: PUBLISH_FAILED };
}
