/*
  Borrador guardado en este navegador (localStorage): el contenido editado y
  la versión de partida. Sobrevive a cerrar la pestaña. El editor lo borra
  cuando ya no quedan cambios sin publicar.
*/
export const DRAFT_KEY = 'aquaswim-panel-borrador';

export function createDraftStore(storage, key = DRAFT_KEY) {
  return {
    load() {
      try {
        const stored = JSON.parse(storage.getItem(key));
        return stored && typeof stored.baseCommit === 'string' && Array.isArray(stored.content?.sections) ? stored : null;
      } catch {
        return null;
      }
    },
    save({ content, baseCommit }) {
      storage.setItem(key, JSON.stringify({ content, baseCommit, savedAt: new Date().toISOString() }));
    },
    clear() {
      storage.removeItem(key);
    }
  };
}
