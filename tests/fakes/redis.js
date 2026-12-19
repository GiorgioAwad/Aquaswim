/*
  Redis falso en memoria para las pruebas. Tiene la misma interfaz que
  server/redis.js (command, pipeline) y solo los comandos que usa el servidor.
  El reloj se inyecta para probar vencimientos sin esperar.
*/

export function createClock(start = Date.UTC(2026, 11, 18, 12)) {
  let time = start;
  return {
    now: () => time,
    advance: (seconds) => {
      time += seconds * 1000;
    }
  };
}

export function createFakeRedis({ now = () => Date.now() } = {}) {
  const store = new Map();

  const entry = (key) => {
    const item = store.get(key);
    if (item && item.expiresAt !== null && item.expiresAt <= now()) {
      store.delete(key);
      return undefined;
    }
    return item;
  };
  const put = (key, value, expiresAt = null) => store.set(key, { value, expiresAt });
  const container = (key, create) => {
    const item = entry(key);
    if (item) return item.value;
    const value = create();
    put(key, value);
    return value;
  };
  const range = (list, start, stop) => {
    const from = start < 0 ? Math.max(list.length + start, 0) : start;
    const to = stop < 0 ? list.length + stop : Math.min(stop, list.length - 1);
    return from > to ? [] : list.slice(from, to + 1);
  };

  const commands = {
    GET: (key) => entry(key)?.value ?? null,
    SET: (key, value, ...options) => {
      const upper = options.map((option) => String(option).toUpperCase());
      if (upper.includes('NX') && entry(key)) return null;
      const ex = upper.indexOf('EX');
      put(key, String(value), ex === -1 ? null : now() + Number(options[ex + 1]) * 1000);
      return 'OK';
    },
    DEL: (...keys) => keys.filter((key) => entry(key) && store.delete(key)).length,
    EXPIRE: (key, seconds, ...options) => {
      const item = entry(key);
      if (!item) return 0;
      if (options.some((option) => String(option).toUpperCase() === 'NX') && item.expiresAt !== null) return 0;
      item.expiresAt = now() + Number(seconds) * 1000;
      return 1;
    },
    TTL: (key) => {
      const item = entry(key);
      if (!item) return -2;
      return item.expiresAt === null ? -1 : Math.ceil((item.expiresAt - now()) / 1000);
    },
    INCR: (key) => {
      const item = entry(key);
      const value = Number(item?.value ?? 0) + 1;
      if (item) item.value = String(value);
      else put(key, String(value));
      return value;
    },
    SADD: (key, ...members) => {
      const set = container(key, () => new Set());
      const before = set.size;
      members.forEach((member) => set.add(String(member)));
      return set.size - before;
    },
    SREM: (key, ...members) => {
      const set = entry(key)?.value;
      if (!set) return 0;
      const removed = members.filter((member) => set.delete(String(member))).length;
      if (set.size === 0) store.delete(key);
      return removed;
    },
    SMEMBERS: (key) => [...(entry(key)?.value ?? [])],
    LPUSH: (key, ...values) => {
      const list = container(key, () => []);
      values.forEach((value) => list.unshift(String(value)));
      return list.length;
    },
    LTRIM: (key, start, stop) => {
      const item = entry(key);
      if (item) item.value = range(item.value, Number(start), Number(stop));
      return 'OK';
    },
    LRANGE: (key, start, stop) => range(entry(key)?.value ?? [], Number(start), Number(stop))
  };

  const run = ([name, ...args]) => {
    const handler = commands[String(name).toUpperCase()];
    if (!handler) throw new Error(`Comando no soportado por el Redis falso: ${name}`);
    return handler(...args);
  };

  return {
    async command(args) {
      return run(args);
    },
    async pipeline(list) {
      return list.map(run);
    },
    /** Claves vigentes, para inspeccionar en las pruebas. */
    keys: () => [...store.keys()].filter((key) => entry(key))
  };
}
