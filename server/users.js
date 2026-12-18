/*
  Usuarios del panel en Redis.
    user:<usuario>  JSON { username, name, role, passwordHash, mustChangePassword, createdAt }
    users           conjunto con todos los nombres de usuario
  El hash nunca sale de este módulo hacia el navegador: publicUser() lo quita.
*/
import { hashPassword, verifyPassword, rejectPassword, temporaryPassword, passwordProblem } from './passwords.js';
import { HttpError } from './http.js';

export const ROLES = ['admin', 'editor'];
const USERNAME = /^[a-z0-9._-]{3,32}$/;
const NAME_MAX = 60;

export const normalizeUsername = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

export const publicUser = ({ username, name, role, mustChangePassword, createdAt }) =>
  ({ username, name, role, mustChangePassword, createdAt });

const notFound = () => new HttpError(404, 'Ese usuario no existe.');

export function createUserStore(redis, { now = () => new Date() } = {}) {
  const key = (username) => `user:${username}`;

  async function get(username) {
    const clean = normalizeUsername(username);
    if (!USERNAME.test(clean)) return null;
    const raw = await redis.command(['GET', key(clean)]);
    return raw ? JSON.parse(raw) : null;
  }

  async function save(user, { onlyIfNew = false } = {}) {
    const args = ['SET', key(user.username), JSON.stringify(user)];
    if (onlyIfNew) args.push('NX');
    return (await redis.command(args)) === 'OK';
  }

  return {
    get,

    async list() {
      const names = (await redis.command(['SMEMBERS', 'users'])).sort();
      const raws = await redis.pipeline(names.map((name) => ['GET', key(name)]));
      return raws.filter(Boolean).map((raw) => publicUser(JSON.parse(raw)));
    },

    async create({ username, name, role }) {
      const clean = normalizeUsername(username);
      if (!USERNAME.test(clean)) {
        throw new HttpError(422, 'El usuario debe tener de 3 a 32 caracteres: letras minúsculas, números, punto, guion o guion bajo.');
      }
      const displayName = typeof name === 'string' ? name.trim() : '';
      if (!displayName || displayName.length > NAME_MAX) {
        throw new HttpError(422, `Escribe un nombre de hasta ${NAME_MAX} caracteres.`);
      }
      if (!ROLES.includes(role)) throw new HttpError(422, 'El rol debe ser administrador o editor.');
      const password = temporaryPassword();
      const user = {
        username: clean,
        name: displayName,
        role,
        passwordHash: await hashPassword(password),
        mustChangePassword: true,
        createdAt: now().toISOString()
      };
      if (!(await save(user, { onlyIfNew: true }))) throw new HttpError(409, 'Ese usuario ya existe.');
      await redis.command(['SADD', 'users', clean]);
      return { user: publicUser(user), temporaryPassword: password };
    },

    async remove(username) {
      const user = await get(username);
      if (!user) throw notFound();
      await redis.pipeline([['DEL', key(user.username)], ['SREM', 'users', user.username]]);
    },

    async resetPassword(username) {
      const user = await get(username);
      if (!user) throw notFound();
      const password = temporaryPassword();
      await save({ ...user, passwordHash: await hashPassword(password), mustChangePassword: true });
      return password;
    },

    async setPassword(username, password) {
      const problem = passwordProblem(password);
      if (problem) throw new HttpError(422, problem, { code: 'weakPassword' });
      const user = await get(username);
      if (!user) throw notFound();
      await save({ ...user, passwordHash: await hashPassword(password), mustChangePassword: false });
    },

    /** Usuario si la clave es correcta; null si no. Tarda lo mismo exista o no el usuario. */
    async verify(username, password) {
      const user = await get(username);
      if (!user) {
        await rejectPassword(password);
        return null;
      }
      return (await verifyPassword(password, user.passwordHash)) ? user : null;
    }
  };
}
