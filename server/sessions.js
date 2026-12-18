/*
  Sesiones del panel en Redis. El navegador guarda el token en la cookie
  aq_session; Redis guarda solo su sha256, así una copia de la base no sirve
  para entrar.
    session:<hash>          usuario, vence tras 12 horas sin uso
    user-sessions:<usuario> conjunto de hashes, para cerrar todas sus sesiones
  El conjunto se renueva con cada uso, así nunca vence antes que sus sesiones.
*/
import { randomBytes, createHash } from 'node:crypto';

export const SESSION_TTL_SECONDS = 12 * 60 * 60;

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const digest = (token) => createHash('sha256').update(token).digest('hex');
const valid = (token) => typeof token === 'string' && TOKEN.test(token);

export function createSessionStore(redis, { ttlSeconds = SESSION_TTL_SECONDS } = {}) {
  const sessionKey = (hash) => `session:${hash}`;
  const userKey = (username) => `user-sessions:${username}`;

  return {
    async create(username) {
      const token = randomBytes(32).toString('base64url');
      const hash = digest(token);
      await redis.pipeline([
        ['SET', sessionKey(hash), username, 'EX', ttlSeconds],
        ['SADD', userKey(username), hash],
        ['EXPIRE', userKey(username), ttlSeconds]
      ]);
      return token;
    },

    async get(token) {
      if (!valid(token)) return null;
      const hash = digest(token);
      const username = await redis.command(['GET', sessionKey(hash)]);
      if (!username) return null;
      await redis.pipeline([
        ['EXPIRE', sessionKey(hash), ttlSeconds],
        ['EXPIRE', userKey(username), ttlSeconds]
      ]);
      return username;
    },

    async destroy(token) {
      if (!valid(token)) return;
      const hash = digest(token);
      const username = await redis.command(['GET', sessionKey(hash)]);
      const commands = [['DEL', sessionKey(hash)]];
      if (username) commands.push(['SREM', userKey(username), hash]);
      await redis.pipeline(commands);
    },

    async destroyAll(username) {
      const hashes = await redis.command(['SMEMBERS', userKey(username)]);
      await redis.pipeline([...hashes.map((hash) => ['DEL', sessionKey(hash)]), ['DEL', userKey(username)]]);
    }
  };
}
