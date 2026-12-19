/*
  Bloqueo del inicio de sesión: 5 fallos en 15 minutos bloquean ese usuario
  y, por separado, esa IP. Cada fallo suma uno (INCR) y EXPIRE NX pone la
  ventana solo si la clave no tiene vencimiento: empieza con el primer fallo
  y no se reinicia, y una clave que quedara sin vencimiento lo recibe. Un inicio exitoso
  limpia el contador del usuario; el de la IP sigue, para frenar a quien
  prueba muchos usuarios desde el mismo lugar.
*/

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_SECONDS = 15 * 60;

export function createLoginLimiter(redis, { max = LOGIN_MAX_FAILURES, windowSeconds = LOGIN_WINDOW_SECONDS } = {}) {
  const userKey = (username) => `ratelimit:user:${username}`;
  const ipKey = (ip) => `ratelimit:ip:${ip}`;

  return {
    async isBlocked(username, ip) {
      const counts = await redis.pipeline([['GET', userKey(username)], ['GET', ipKey(ip)]]);
      return counts.some((count) => Number(count ?? 0) >= max);
    },

    async recordFailure(username, ip) {
      await redis.pipeline([userKey(username), ipKey(ip)].flatMap((key) => [
        ['INCR', key],
        ['EXPIRE', key, windowSeconds, 'NX']
      ]));
    },

    async reset(username) {
      await redis.command(['DEL', userKey(username)]);
    }
  };
}
