import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp, routeOf } from '../../server/app.js';
import { createUserStore } from '../../server/users.js';
import { RedisError } from '../../server/redis.js';
import { createFakeRedis, createClock } from '../fakes/redis.js';
import { createSiteRepo } from '../fakes/github.js';
import { serializeContent, normalizeContent } from '../../src/content/schema.js';
import { loadSite, section } from '../helpers.js';

const SITE = 'https://www.corporacionaquaswim.com';
const PASSWORD = 'clave-segura-123';
const WEBP = new Uint8Array([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBPVP8 '), ...new Array(16).fill(0)]);

async function setup() {
  const clock = createClock();
  const redis = createFakeRedis(clock);
  const github = createSiteRepo();
  const users = createUserStore(redis);
  for (const [username, name, role] of [['giorgio', 'Giorgio', 'admin'], ['ana', 'Ana', 'editor']]) {
    await users.create({ username, name, role });
    await users.setPassword(username, PASSWORD);
  }
  const app = createApp({ redis, github, branch: 'main', siteOrigin: SITE, now: () => new Date('2026-12-18T15:00:00Z') });

  async function call(method, path, { body, cookie, origin = SITE, headers = {}, raw } = {}) {
    const init = { method, headers: { ...headers } };
    if (cookie) init.headers.cookie = cookie;
    if (origin && method !== 'GET') init.headers.origin = origin;
    if (raw) init.body = raw;
    else if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers['content-type'] = 'application/json';
    }
    const response = await app(new Request(`${SITE}/api/${path}`, init));
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
  }

  const cookieOf = (response) => response.headers.get('set-cookie').split(';')[0];

  async function login(username = 'giorgio', password = PASSWORD) {
    const response = await call('POST', 'session', { body: { username, password } });
    assert.equal(response.status, 200, `login de ${username}`);
    return cookieOf(response);
  }

  return { clock, redis, github, users, app, call, login, cookieOf };
}

test('iniciar sesión entrega la cookie y el usuario sin hash', async () => {
  const { call } = await setup();
  const response = await call('POST', 'session', { body: { username: ' Giorgio ', password: PASSWORD } });
  assert.equal(response.status, 200);
  assert.equal(response.body.user.username, 'giorgio');
  assert.equal(response.body.user.role, 'admin');
  assert.equal('passwordHash' in response.body.user, false);
  const cookie = response.headers.get('set-cookie');
  for (const part of ['aq_session=', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(cookie.includes(part), part);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('usuario inexistente y contraseña errada dan el mismo error', async () => {
  const { call } = await setup();
  const wrong = await call('POST', 'session', { body: { username: 'giorgio', password: 'otra-clave-123' } });
  const unknown = await call('POST', 'session', { body: { username: 'nadie', password: 'otra-clave-123' } });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.deepEqual(wrong.body, unknown.body);
  assert.equal(wrong.body.code, 'invalidCredentials');
  assert.equal((await call('POST', 'session', { body: { username: '', password: '' } })).status, 400);
});

test('tras 5 intentos fallidos bloquea el inicio de sesión 15 minutos', async () => {
  const { call, clock } = await setup();
  for (let index = 0; index < 5; index += 1) {
    assert.equal((await call('POST', 'session', { body: { username: 'giorgio', password: 'mala-clave-00' } })).status, 401);
  }
  const blocked = await call('POST', 'session', { body: { username: 'giorgio', password: PASSWORD } });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.code, 'rateLimited');
  clock.advance(15 * 60);
  assert.equal((await call('POST', 'session', { body: { username: 'giorgio', password: PASSWORD } })).status, 200);
});

test('GET session devuelve el usuario con cookie y 401 sin ella', async () => {
  const { call, login } = await setup();
  const anonymous = await call('GET', 'session');
  assert.equal(anonymous.status, 401);
  assert.equal(anonymous.body.code, 'unauthenticated');
  const me = await call('GET', 'session', { cookie: await login('ana') });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.username, 'ana');
});

test('cerrar sesión vence la cookie y el token', async () => {
  const { call, login } = await setup();
  const cookie = await login();
  const out = await call('DELETE', 'session', { cookie });
  assert.equal(out.status, 200);
  assert.ok(out.headers.get('set-cookie').includes('Max-Age=0'));
  assert.equal((await call('GET', 'session', { cookie })).status, 401);
});

test('las peticiones que modifican exigen el origen del sitio', async () => {
  const { call } = await setup();
  const body = { username: 'giorgio', password: PASSWORD };
  assert.equal((await call('POST', 'session', { body, origin: null })).status, 403);
  const evil = await call('POST', 'session', { body, origin: 'https://evil.com' });
  assert.equal(evil.status, 403);
  assert.equal(evil.body.code, 'badOrigin');
});

test('quien debe cambiar la contraseña solo puede cambiarla', async () => {
  const { call, users, cookieOf } = await setup();
  const { temporaryPassword } = await users.create({ username: 'nuevo', name: 'Nuevo', role: 'editor' });
  const login = await call('POST', 'session', { body: { username: 'nuevo', password: temporaryPassword } });
  assert.equal(login.body.user.mustChangePassword, true);
  const cookie = cookieOf(login);
  const blocked = await call('GET', 'content', { cookie });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'mustChangePassword');
  assert.equal((await call('GET', 'session', { cookie })).status, 200);
  const changed = await call('POST', 'password', { cookie, body: { currentPassword: temporaryPassword, newPassword: 'mi-clave-nueva-1' } });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.user.mustChangePassword, false);
  assert.equal((await call('GET', 'session', { cookie })).status, 401, 'la sesión anterior se cierra');
  assert.equal((await call('GET', 'content', { cookie: cookieOf(changed) })).status, 200);
});

test('cambiar la contraseña exige la actual y una nueva válida y distinta', async () => {
  const { call, login } = await setup();
  const cookie = await login();
  const wrong = await call('POST', 'password', { cookie, body: { currentPassword: 'no-es-esta-1', newPassword: 'otra-clave-123' } });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.body.code, 'wrongPassword');
  const weak = await call('POST', 'password', { cookie, body: { currentPassword: PASSWORD, newPassword: 'corta' } });
  assert.equal(weak.status, 422);
  assert.equal(weak.body.code, 'weakPassword');
  assert.equal((await call('POST', 'password', { cookie, body: { currentPassword: PASSWORD, newPassword: PASSWORD } })).status, 422);
});

test('solo un administrador gestiona usuarios', async () => {
  const { call, login } = await setup();
  const editor = await call('GET', 'users', { cookie: await login('ana') });
  assert.equal(editor.status, 403);
  assert.equal(editor.body.code, 'forbidden');
  const admin = await login();
  const list = await call('GET', 'users', { cookie: admin });
  assert.deepEqual(list.body.users.map((user) => user.username), ['ana', 'giorgio']);
  const created = await call('POST', 'users', { cookie: admin, body: { username: 'luis', name: 'Luis', role: 'editor' } });
  assert.equal(created.status, 201);
  assert.equal(created.body.user.mustChangePassword, true);
  assert.equal((await call('POST', 'session', { body: { username: 'luis', password: created.body.temporaryPassword } })).status, 200);
  assert.equal((await call('POST', 'users', { cookie: admin, body: { username: 'luis', name: 'Luis', role: 'editor' } })).status, 409);
});

test('eliminar un usuario cierra sus sesiones; nadie se elimina a sí mismo', async () => {
  const { call, login } = await setup();
  const admin = await login();
  const editor = await login('ana');
  assert.equal((await call('DELETE', 'users/giorgio', { cookie: admin })).status, 422);
  assert.equal((await call('DELETE', 'users/ana', { cookie: admin })).status, 200);
  assert.equal((await call('GET', 'session', { cookie: editor })).status, 401);
  assert.equal((await call('DELETE', 'users/ana', { cookie: admin })).status, 404);
});

test('la cookie de un usuario eliminado da 401 y su sesión ya no está en Redis', async () => {
  const { call, login, redis } = await setup();
  const admin = await login();
  const editor = await login('ana');
  assert.ok(redis.keys().some((key) => key.startsWith('session:')));
  await call('DELETE', 'users/ana', { cookie: admin });
  assert.equal((await call('GET', 'session', { cookie: editor })).status, 401);
  assert.deepEqual(redis.keys().filter((key) => key.startsWith('session:')).length, 1, 'solo queda la del administrador');
  assert.ok(!redis.keys().includes('user-sessions:ana'));
});

test('autenticar con una sesión huérfana la destruye', async () => {
  const { call, login, redis, users } = await setup();
  const editor = await login('ana');
  await users.remove('ana');
  assert.ok(redis.keys().some((key) => key.startsWith('session:')));
  assert.equal((await call('GET', 'session', { cookie: editor })).status, 401);
  assert.equal(redis.keys().filter((key) => key.startsWith('session:')).length, 0);
});

test('al recrear un nombre eliminado, la cookie vieja no autentica', async () => {
  const { call, login, redis, users } = await setup();
  const admin = await login();
  const old = await login('ana');
  await users.remove('ana');
  const created = await call('POST', 'users', { cookie: admin, body: { username: 'ana', name: 'Ana', role: 'editor' } });
  assert.equal(created.status, 201);
  assert.equal((await call('GET', 'session', { cookie: old })).status, 401);
  assert.ok(!redis.keys().includes('user-sessions:ana'));
});

test('eliminar cierra las sesiones antes de borrar: si falla, el usuario sigue y se puede reintentar', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { call, login, redis, github, users } = await setup();
  const admin = await login();
  const editor = await login('ana');
  let failing = true;
  const flaky = {
    ...redis,
    command: async (args) => {
      if (failing && args[0] === 'SMEMBERS') throw new RedisError('caído');
      return redis.command(args);
    }
  };
  const app = createApp({ redis: flaky, github, branch: 'main', siteOrigin: SITE });
  const request = () => app(new Request(`${SITE}/api/users/ana`, { method: 'DELETE', headers: { cookie: admin, origin: SITE } }));
  assert.equal((await request()).status, 503);
  assert.ok(await users.get('ana'), 'el usuario sigue existiendo');
  failing = false;
  assert.equal((await request()).status, 200);
  assert.equal(await users.get('ana'), null);
  assert.equal((await call('GET', 'session', { cookie: editor })).status, 401);
});

test('restablecer la contraseña da una temporal y cierra las sesiones', async () => {
  const { call, login } = await setup();
  const admin = await login();
  const editor = await login('ana');
  const reset = await call('POST', 'users/ana', { cookie: admin, body: { action: 'resetPassword' } });
  assert.equal(reset.status, 200);
  assert.equal((await call('GET', 'session', { cookie: editor })).status, 401);
  const again = await call('POST', 'session', { body: { username: 'ana', password: reset.body.temporaryPassword } });
  assert.equal(again.body.user.mustChangePassword, true);
  assert.equal((await call('POST', 'users/ana', { cookie: admin, body: { action: 'otra' } })).status, 400);
  assert.equal((await call('POST', 'users/giorgio', { cookie: admin, body: { action: 'resetPassword' } })).status, 422);
});

test('GET content devuelve el site.json y el commit de la rama', async () => {
  const { call, login, github } = await setup();
  const response = await call('GET', 'content', { cookie: await login('ana') });
  assert.equal(response.status, 200);
  assert.equal(response.body.commit, github.head());
  assert.deepEqual(response.body.content, loadSite());
});

test('subir una imagen valida tipo y tamaño', async () => {
  const { call, login } = await setup();
  const cookie = await login('ana');
  const ok = await call('POST', 'images', { cookie, raw: WEBP, headers: { 'content-type': 'image/webp' } });
  assert.equal(ok.status, 201);
  assert.match(ok.body.path, /^\/uploads\/[0-9a-f]{32}\.webp$/);
  assert.match(ok.body.sha, /^[0-9a-f]{40}$/);
  assert.equal((await call('POST', 'images', { cookie, raw: new TextEncoder().encode('<svg></svg>') })).status, 415);
  assert.equal((await call('POST', 'images', { cookie, raw: new Uint8Array(2 * 1024 * 1024 + 1) })).status, 413);
});

test('flujo completo: editar, subir imagen, publicar, historial y estado', async () => {
  const { call, login, github } = await setup();
  const cookie = await login('ana');
  const { body: current } = await call('GET', 'content', { cookie });
  const upload = await call('POST', 'images', { cookie, raw: WEBP });
  const { content } = current;
  section(content, 'hero').titleLine1 = 'Nuevo título';
  section(content, 'programs').items[0].image = upload.body.path;
  const published = await call('POST', 'publish', { cookie, body: { content, baseCommit: current.commit, images: [upload.body] } });
  assert.equal(published.status, 200);
  assert.equal(published.body.status, 'published');
  assert.deepEqual(published.body.summary, ['Portada', 'Programas']);
  assert.equal(github.head(), published.body.commit);

  const history = await call('GET', 'history', { cookie });
  assert.equal(history.body.publishes[0].commit, published.body.commit);
  assert.equal(history.body.publishes[0].username, 'ana');
  const version = await call('GET', `history/${published.body.commit}`, { cookie });
  assert.equal(section(version.body.content, 'hero').titleLine1, 'Nuevo título');

  assert.deepEqual((await call('GET', `publish/${published.body.commit}`, { cookie })).body, { state: 'waiting', url: null });
  github.setStatuses(published.body.commit, [{ context: 'Vercel', state: 'success', targetUrl: 'https://vercel.com/x' }]);
  assert.deepEqual((await call('GET', `publish/${published.body.commit}`, { cookie })).body, { state: 'ready', url: 'https://vercel.com/x' });
  assert.equal((await call('GET', 'publish/no-es-un-sha', { cookie })).status, 400);
});

test('publicar sobre una versión vieja responde 409 y uno inválido 422', async () => {
  const { call, login, github } = await setup();
  const cookie = await login();
  const { body: current } = await call('GET', 'content', { cookie });
  const invalid = structuredClone(current.content);
  section(invalid, 'hero').titleLine1 = '';
  const rejected = await call('POST', 'publish', { cookie, body: { content: invalid, baseCommit: current.commit } });
  assert.equal(rejected.status, 422);
  assert.equal(rejected.body.errors[0].path, 'sections.0.titleLine1');
  const external = structuredClone(current.content);
  section(external, 'hero').titleLine1 = 'Cambio de otra persona';
  github.pushExternal({ 'content/site.json': serializeContent(normalizeContent(external)) });
  section(current.content, 'hero').titleLine1 = 'Otro título';
  const conflict = await call('POST', 'publish', { cookie, body: { content: current.content, baseCommit: current.commit } });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.code, 'conflict');
});

test('rutas: 404, 405 y la forma reescrita por Vercel', async () => {
  const { app, login } = await setup();
  const cookie = await login();
  const get = (path) => app(new Request(`${SITE}${path}`, { headers: { cookie } }));
  assert.equal((await get('/api/nada')).status, 404);
  assert.equal((await get('/api/constructor')).status, 404);
  assert.equal((await get('/api/users/ana/extra')).status, 404);
  assert.equal((await get('/api')).status, 404);
  assert.equal((await get('/api/publish')).status, 405);
  assert.equal((await get('/api?route=users')).status, 200);
  const missing = await get(`/api?route=history&id=${'a'.repeat(40)}`);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error, 'No se encontró esa versión.');
});

test('una plantilla de ruta no se acepta como segmento literal', async () => {
  const { app, login } = await setup();
  const cookie = await login();
  const get = (path) => app(new Request(`${SITE}${path}`, { headers: { cookie } }));
  assert.equal((await get('/api/users%2F%3Aid')).status, 404);
  assert.equal((await get('/api?route=users/:id')).status, 404);
  assert.equal((await get('/api/users/:id')).status, 404);
  assert.equal((await get('/api?route=users&id=a%2Fb')).status, 404);
  assert.equal((await get('/api/history/a%2Fb')).status, 404);
});

test('routeOf entiende la ruta directa y la reescrita', () => {
  const of = (path) => routeOf(new URL(`${SITE}${path}`));
  assert.deepEqual(of('/api/session'), ['session']);
  assert.deepEqual(of('/api/users/ana.perez'), ['users', 'ana.perez']);
  assert.deepEqual(of('/api?route=users&id=ana'), ['users', 'ana']);
  assert.deepEqual(of('/api/index?route=session'), ['session']);
  assert.deepEqual(of('/api'), []);
  assert.equal(of('/api/%E0'), null);
});

test('si Redis no responde, la API responde 503 sin detalles internos', async (t) => {
  t.mock.method(console, 'error', () => {});
  const failing = {
    command: async () => { throw new RedisError('conexión rechazada'); },
    pipeline: async () => { throw new RedisError('conexión rechazada'); }
  };
  const app = createApp({ redis: failing, github: createSiteRepo(), branch: 'main', siteOrigin: SITE });
  const response = await app(new Request(`${SITE}/api/session`, {
    method: 'POST',
    headers: { origin: SITE, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'giorgio', password: PASSWORD })
  }));
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.code, 'unavailable');
  assert.ok(!JSON.stringify(body).includes('conexión rechazada'));
});
