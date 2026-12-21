/*
  Archivos pendientes de publicar, guardados en IndexedDB por su ruta
  (/uploads/<hash>.<ext>). Sobreviven a cerrar la pestaña, igual que el
  borrador. Se borran cuando ya están publicadas o cuando se descarta.
*/
const DB_NAME = 'aquaswim-panel';
const STORE = 'imagenes';

// Lectura: basta con el resultado. Escritura: se espera a que la transacción se confirme.
const settle = (request, tx, mode) => new Promise((resolve, reject) => {
  if (mode === 'readwrite') {
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error ?? request.error);
    tx.onerror = () => reject(tx.error ?? request.error);
  } else {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }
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
  const run = async (mode, work) => {
    const tx = (await open()).transaction(STORE, mode);
    return settle(work(tx.objectStore(STORE)), tx, mode);
  };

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
