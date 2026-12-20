/* Almacén de imágenes pendientes en memoria, con la interfaz de admin/src/lib/image-store.js. */
export function createMemoryImageStore(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    put: async (path, blob) => { map.set(path, blob); },
    get: async (path) => map.get(path),
    keys: async () => [...map.keys()],
    delete: async (path) => { map.delete(path); },
    prune: async (keep) => {
      for (const path of [...map.keys()]) if (!keep.has(path)) map.delete(path);
    }
  };
}
