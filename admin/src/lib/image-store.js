/*
  Imágenes pendientes de publicar, guardadas en IndexedDB por su ruta
  (/uploads/<hash>.webp). Sobreviven a cerrar la pestaña, igual que el
  borrador. Se borran cuando ya están publicadas o cuando se descarta.
*/
const DB_NAME = 'aquaswim-panel';
const STORE = 'imagenes';

const settle = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export function createImageStore(indexedDB = globalThis.indexedDB) {
  let database;
  const open = () => {
    database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return database;
  };
  const run = async (mode, work) => settle(work((await open()).transaction(STORE, mode).objectStore(STORE)));

  const keys = () => run('readonly', (store) => store.getAllKeys());
  const remove = (path) => run('readwrite', (store) => store.delete(path));

  return {
    put: (path, blob) => run('readwrite', (store) => store.put(blob, path)),
    get: (path) => run('readonly', (store) => store.get(path)),
    keys,
    delete: remove,
    async prune(keep) {
      for (const path of await keys()) {
        if (!keep.has(path)) await remove(path);
      }
    }
  };
}
