/*
  API del panel: un solo manejador fetch que enruta por ruta y método.
  En Vercel, vercel.json reescribe /api/<ruta> y /api/<ruta>/<id> hacia
  api/index.js como /api?route=<ruta>&id=<id>; routeOf entiende las dos formas.
  Las dependencias (Redis, GitHub, reloj) llegan por parámetro: en las
  pruebas son falsas y en desarrollo pueden montarse en Vite.
*/
import {
  HttpError, json, readJson, readBytes, readCookie, sessionCookie, clearedSessionCookie,
  checkOrigin, clientIp, SESSION_COOKIE
} from './http.js';
import { createUserStore, publicUser, normalizeUsername } from './users.js';
import { createSessionStore } from './sessions.js';
import { createLoginLimiter } from './ratelimit.js';
import { passwordProblem } from './passwords.js';
import { storeImage, storePdf, MAX_IMAGE_BYTES } from './images.js';
import { MAX_PDF_BYTES, PDF_TOO_LARGE } from '../src/content/pdf.js';
import { publish, listPublishes, CONTENT_PATH } from './publish.js';
import { deployStatus } from './deploy-status.js';
import { RedisError } from './redis.js';
import { GitHubError } from './github.js';
import { reelCover } from './reel-cover.js';

const JSON_LIMIT = 1024 * 1024;
const SHA = /^[0-9a-f]{40}$/;
const USERNAME_INPUT_MAX = 64;

const rateLimited = () =>
  new HttpError(429, 'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.', { code: 'rateLimited' });

/* ---------- Endpoints ---------- */

async function login({ request, users, sessions, limiter }) {
  const body = await readJson(request, JSON_LIMIT);
  const username = normalizeUsername(body?.username).slice(0, USERNAME_INPUT_MAX);
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!username || !password) throw new HttpError(400, 'Escribe tu usuario y tu contraseña.');
  const ip = clientIp(request);
  if (await limiter.isBlocked(username, ip)) throw rateLimited();
  const user = await users.verify(username, password);
  if (!user) {
    await limiter.recordFailure(username, ip);
    throw new HttpError(401, 'Usuario o contraseña incorrectos.', { code: 'invalidCredentials' });
  }
  await limiter.reset(user.username);
  const token = await sessions.create(user.username);
  return json(200, { user: publicUser(user) }, { 'set-cookie': sessionCookie(token) });
}

const currentUser = ({ user }) => json(200, { user: publicUser(user) });

async function logout({ request, sessions }) {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) await sessions.destroy(token);
  return json(200, { ok: true }, { 'set-cookie': clearedSessionCookie() });
}

async function changePassword({ request, user, users, sessions, limiter }) {
  const body = await readJson(request, JSON_LIMIT);
  const current = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
  const next = body?.newPassword;
  const ip = clientIp(request);
  if (await limiter.isBlocked(user.username, ip)) throw rateLimited();
  if (!current || !(await users.verify(user.username, current))) {
    await limiter.recordFailure(user.username, ip);
    throw new HttpError(400, 'La contraseña actual no es correcta.', { code: 'wrongPassword' });
  }
  const problem = passwordProblem(next);
  if (problem) throw new HttpError(422, problem, { code: 'weakPassword' });
  if (next === current) throw new HttpError(422, 'La nueva contraseña debe ser distinta de la actual.', { code: 'weakPassword' });
  await users.setPassword(user.username, next);
  await sessions.destroyAll(user.username);
  const token = await sessions.create(user.username);
  return json(200, { user: publicUser({ ...user, mustChangePassword: false }) }, { 'set-cookie': sessionCookie(token) });
}

const listUsers = async ({ users }) => json(200, { users: await users.list() });

async function createUser({ request, users, sessions }) {
  const body = await readJson(request, JSON_LIMIT);
  const created = await users.create({ username: body?.username, name: body?.name, role: body?.role });
  // Si el nombre se recicla, ninguna sesión vieja puede quedar asociada a él.
  await sessions.destroyAll(created.user.username);
  return json(201, created);
}

function otherUser({ id, user }, message) {
  const target = normalizeUsername(id);
  if (target === user.username) throw new HttpError(422, message);
  return target;
}

async function deleteUser(ctx) {
  const target = otherUser(ctx, 'No puedes eliminar tu propio usuario.');
  // Primero las sesiones: si esto falla, el usuario sigue y se puede reintentar.
  await ctx.sessions.destroyAll(target);
  await ctx.users.remove(target);
  return json(200, { ok: true });
}

async function resetUserPassword(ctx) {
  const body = await readJson(ctx.request, JSON_LIMIT);
  if (body?.action !== 'resetPassword') throw new HttpError(400, 'Acción desconocida.');
  const target = otherUser(ctx, 'Para cambiar tu propia contraseña usa «Cambiar contraseña».');
  const temporaryPassword = await ctx.users.resetPassword(target);
  await ctx.sessions.destroyAll(target);
  return json(200, { temporaryPassword });
}

async function getContent({ github, branch }) {
  const commit = await github.getBranchHead(branch);
  const file = await github.getFile(CONTENT_PATH, commit);
  if (!file) throw new Error(`No existe ${CONTENT_PATH} en la rama ${branch}.`);
  return json(200, { commit, content: JSON.parse(file.text) });
}

async function uploadImage({ request, github, redis }) {
  const bytes = await readBytes(request, MAX_IMAGE_BYTES, 'La imagen pesa más de 2 MB.');
  return json(201, await storeImage(bytes, { github, redis }));
}

async function uploadPdf({ request, github, redis }) {
  const bytes = await readBytes(request, MAX_PDF_BYTES, PDF_TOO_LARGE);
  return json(201, await storePdf(bytes, { github, redis }));
}

async function publishContent({ request, github, redis, branch, user, now }) {
  const body = await readJson(request, JSON_LIMIT);
  return json(200, await publish(body, { github, redis, branch, user, now }));
}

function requireSha(id) {
  if (!SHA.test(id)) throw new HttpError(400, 'Versión no válida.');
  return id;
}

const getDeployStatus = async ({ id, github }) => json(200, await deployStatus(github, requireSha(id)));

const getHistory = async ({ redis, branch }) => json(200, { publishes: await listPublishes(redis, branch) });

async function getHistoryContent({ id, github }) {
  const file = await github.getFile(CONTENT_PATH, requireSha(id));
  if (!file) throw new HttpError(404, 'No se encontró esa versión.');
  return json(200, { commit: id, content: JSON.parse(file.text) });
}

/* ---------- Enrutado ---------- */

const ROUTES = {
  session: {
    POST: { auth: 'none', handler: login },
    GET: { auth: 'session', allowPending: true, handler: currentUser },
    DELETE: { auth: 'none', handler: logout }
  },
  password: { POST: { auth: 'session', allowPending: true, handler: changePassword } },
  users: {
    GET: { auth: 'admin', handler: listUsers },
    POST: { auth: 'admin', handler: createUser }
  },
  'users/:id': {
    DELETE: { auth: 'admin', handler: deleteUser },
    POST: { auth: 'admin', handler: resetUserPassword }
  },
  content: { GET: { auth: 'session', handler: getContent } },
  images: { POST: { auth: 'session', handler: uploadImage } },
  documents: { POST: { auth: 'session', handler: uploadPdf } },
  'reel-cover': { POST: { auth: 'session', handler: reelCover } },
  publish: { POST: { auth: 'session', handler: publishContent } },
  'publish/:id': { GET: { auth: 'session', handler: getDeployStatus } },
  history: { GET: { auth: 'session', handler: getHistory } },
  'history/:id': { GET: { auth: 'session', handler: getHistoryContent } }
};

/** Segmentos de la ruta después de /api, en la forma directa o en la reescrita por Vercel. */
export function routeOf(url) {
  let segments;
  try {
    segments = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
  if (segments.length && segments[0] !== 'index') return segments;
  return [url.searchParams.get('route'), url.searchParams.get('id')].filter(Boolean);
}

function matchRoute(segments) {
  // Un segmento con «/» o «:» imitaría la plantilla de una ruta (users/:id).
  if (segments?.some((segment) => segment.includes('/') || segment.includes(':'))) return null;
  if (segments?.length === 1 && Object.hasOwn(ROUTES, segments[0])) return { methods: ROUTES[segments[0]], id: null };
  const key = `${segments?.[0]}/:id`;
  if (segments?.length === 2 && Object.hasOwn(ROUTES, key)) return { methods: ROUTES[key], id: segments[1] };
  return null;
}

async function authenticate(ctx, endpoint) {
  const token = readCookie(ctx.request, SESSION_COOKIE);
  const username = token ? await ctx.sessions.get(token) : null;
  const user = username ? await ctx.users.get(username) : null;
  if (username && !user) await ctx.sessions.destroy(token);
  if (!user) throw new HttpError(401, 'Tu sesión venció. Vuelve a iniciar sesión.', { code: 'unauthenticated' });
  if (user.mustChangePassword && !endpoint.allowPending) {
    throw new HttpError(403, 'Debes cambiar tu contraseña antes de continuar.', { code: 'mustChangePassword' });
  }
  if (endpoint.auth === 'admin' && user.role !== 'admin') {
    throw new HttpError(403, 'Solo un administrador puede hacer esto.', { code: 'forbidden' });
  }
  ctx.user = user;
}

function errorResponse(error) {
  if (error instanceof HttpError) return json(error.status, { error: error.message, ...error.details });
  if (error instanceof RedisError || error instanceof GitHubError) {
    console.error('[api] servicio externo', error);
    return json(503, { error: 'No se pudo completar. Inténtalo en unos minutos.', code: 'unavailable' });
  }
  console.error('[api] error inesperado', error);
  return json(500, { error: 'Ocurrió un error inesperado.', code: 'internal' });
}

export function createApp({ redis, github, branch, siteOrigin = null, now = () => new Date() }) {
  const deps = {
    redis,
    github,
    branch,
    now,
    users: createUserStore(redis, { now }),
    sessions: createSessionStore(redis),
    limiter: createLoginLimiter(redis)
  };

  return async function handle(request) {
    try {
      const route = matchRoute(routeOf(new URL(request.url)));
      if (!route) throw new HttpError(404, 'Ruta no encontrada.');
      if (!Object.hasOwn(route.methods, request.method)) throw new HttpError(405, 'Método no permitido.');
      const endpoint = route.methods[request.method];
      checkOrigin(request, siteOrigin);
      const ctx = { ...deps, request, id: route.id };
      if (endpoint.auth !== 'none') await authenticate(ctx, endpoint);
      return await endpoint.handler(ctx);
    } catch (error) {
      return errorResponse(error);
    }
  };
}
