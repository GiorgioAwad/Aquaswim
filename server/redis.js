/*
  Cliente mínimo de Upstash Redis por su API REST, sin dependencias.
    command(['SET', 'clave', 'valor'])     → resultado
    pipeline([['INCR', 'a'], ['GET', 'b']]) → [resultado, resultado]
  Cada petición vence a los 10 s (timeoutMs). Cualquier falla (sin respuesta,
  vencimiento, error HTTP o error de un comando) lanza RedisError, que la API convierte en "inténtalo en unos minutos".
*/

export class RedisError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RedisError';
  }
}

export const DEFAULT_TIMEOUT_MS = 10_000;

export function createRedis({ url, token, fetch = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const base = url.replace(/\/+$/, '');

  async function post(path, body) {
    let response;
    try {
      response = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (error) {
      throw new RedisError(`Redis no responde: ${error.message}`);
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || data === null) throw new RedisError(data?.error ?? `Redis respondió ${response.status}.`);
    return data;
  }

  const strings = (args) => args.map(String);

  return {
    async command(args) {
      const data = await post('', strings(args));
      if (data.error) throw new RedisError(data.error);
      return data.result;
    },
    async pipeline(commands) {
      if (commands.length === 0) return [];
      const data = await post('/pipeline', commands.map(strings));
      if (!Array.isArray(data)) throw new RedisError('Respuesta inesperada de Redis.');
      return data.map((item) => {
        if (item.error) throw new RedisError(item.error);
        return item.result;
      });
    }
  };
}
