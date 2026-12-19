import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publish, changeSummary, listPublishes, CONTENT_PATH, publishLog, COMMIT_AUTHOR } from '../../server/publish.js';
import { storeImage } from '../../server/images.js';
import { RedisError } from '../../server/redis.js';
import { normalizeContent, serializeContent } from '../../src/content/schema.js';
import { createFakeRedis } from '../fakes/redis.js';
import { createSiteRepo, createFakeGitHub } from '../fakes/github.js';
import { loadSite, section, sectionIndex } from '../helpers.js';

const USER = { username: 'ana', name: 'Ana' };
const NOW = () => new Date('2026-12-18T15:00:00Z');
const WEBP = new Uint8Array([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBPVP8 '), ...new Array(16).fill(0)]);
const UNKNOWN_UPLOAD = '/uploads/0123456789abcdef0123456789abcdef.webp';

function setup() {
  const github = createSiteRepo();
  const redis = createFakeRedis();
  return { github, redis, base: github.head(), deps: { github, redis, branch: 'main', user: USER, now: NOW } };
}

const edited = () => {
  const content = loadSite();
  section(content, 'hero').titleLine1 = 'Nuevo título';
  return content;
};

test('publica: commit con site.json, autor genérico y registro en Redis', async () => {
  const { github, redis, deps, base } = setup();
  const content = edited();
  const result = await publish({ content, baseCommit: base, images: [] }, deps);
  assert.equal(result.status, 'published');
  assert.deepEqual(result.summary, ['Portada']);
  assert.equal(github.head(), result.commit);
  assert.equal((await github.getFile(CONTENT_PATH, result.commit)).text, serializeContent(normalizeContent(content)));
  const commit = github.commitInfo(result.commit);
  assert.deepEqual(commit.author, { name: 'Panel Aquaswim', email: 'panel@corporacionaquaswim.com' });
  assert.deepEqual(COMMIT_AUTHOR, commit.author);
  assert.deepEqual(commit.parents, [base]);
  assert.match(commit.message, /Portada/);
  assert.ok(!commit.message.includes(USER.name), 'el nombre de quien publica no va al repositorio público');
  assert.deepEqual(await listPublishes(redis, 'main'), [
    { commit: result.commit, username: 'ana', name: 'Ana', date: '2026-12-18T15:00:00.000Z', summary: ['Portada'] }
  ]);
});

test('publica el contenido normalizado: sin claves extra ni espacios sobrantes', async () => {
  const { github, deps, base } = setup();
  const content = edited();
  section(content, 'hero').titleLine1 = '  Nuevo título  ';
  section(content, 'hero').script = '<script>';
  const result = await publish({ content, baseCommit: base }, deps);
  const saved = JSON.parse((await github.getFile(CONTENT_PATH, result.commit)).text);
  assert.equal(section(saved, 'hero').titleLine1, 'Nuevo título');
  assert.equal('script' in section(saved, 'hero'), false);
});

test('contenido inválido: 422 con los errores y sin commit', async () => {
  const { github, deps, base } = setup();
  const content = loadSite();
  section(content, 'hero').titleLine1 = '';
  await assert.rejects(publish({ content, baseCommit: base }, deps), (error) =>
    error.status === 422 && error.details.errors.some((item) => item.path === 'sections.0.titleLine1'));
  assert.equal(github.head(), base);
});

test('sin versión de partida responde 400', async () => {
  const { deps } = setup();
  await assert.rejects(publish({ content: edited() }, deps), { status: 400 });
  await assert.rejects(publish(null, deps), { status: 400 });
});

test('si la rama avanzó sin tocar site.json, publica sobre la nueva cabeza', async () => {
  const { github, deps, base } = setup();
  const external = github.pushExternal({ 'styles.css': 'body {}' });
  const result = await publish({ content: edited(), baseCommit: base }, deps);
  assert.equal(result.status, 'published');
  assert.equal(github.head(), result.commit);
  assert.deepEqual(github.commitInfo(result.commit).parents, [external]);
  const paths = await github.getTreePaths((await github.getCommit(result.commit)).tree);
  assert.ok(paths.has('styles.css'), 'conserva el cambio externo');
});

test('si la rama avanzó cambiando site.json, sigue dando 409', async () => {
  const { github, deps, base } = setup();
  const other = loadSite();
  section(other, 'hero').titleLine1 = 'Otro título';
  const external = github.pushExternal({ [CONTENT_PATH]: serializeContent(normalizeContent(other)) });
  await assert.rejects(publish({ content: edited(), baseCommit: base }, deps), (error) =>
    error.status === 409 && error.details.code === 'conflict');
  assert.equal(github.head(), external);
});

test('si baseCommit no existe o no tiene site.json, responde 409', async () => {
  const { github, deps } = setup();
  github.pushExternal({ 'styles.css': 'body {}' });
  const unknown = 'a'.repeat(40);
  await assert.rejects(publish({ content: edited(), baseCommit: unknown }, deps), { status: 409 });
  const bare = createFakeGitHub({ files: { 'README.md': 'x' } });
  const bareBase = bare.head();
  bare.pushExternal({ [CONTENT_PATH]: serializeContent(loadSite()) });
  await assert.rejects(
    publish({ content: edited(), baseCommit: bareBase }, { ...deps, github: bare }),
    { status: 409 }
  );
});

test('si la respuesta anterior se perdió, responde alreadyPublished', async () => {
  const { github, deps, base } = setup();
  const first = await publish({ content: edited(), baseCommit: base }, deps);
  assert.deepEqual(await publish({ content: edited(), baseCommit: base }, deps), { status: 'alreadyPublished', commit: first.commit });
  assert.equal(github.head(), first.commit);
});

test('sin cambios no crea commit', async () => {
  const { github, deps, base } = setup();
  assert.deepEqual(await publish({ content: loadSite(), baseCommit: base }, deps), { status: 'unchanged', commit: base });
  assert.equal(github.head(), base);
});

test('si la rama avanza durante el commit, responde 409 sin pisarla', async () => {
  const { github, deps, base } = setup();
  let external;
  github.beforeUpdateBranch = () => {
    external = github.pushExternal({ 'README.md': 'carrera' });
  };
  await assert.rejects(publish({ content: edited(), baseCommit: base }, deps), { status: 409 });
  assert.equal(github.head(), external);
});

test('incluye las imágenes nuevas que usa el contenido y solo esas', async () => {
  const { github, redis, deps, base } = setup();
  const used = await storeImage(WEBP, { github, redis });
  const unused = await storeImage(new Uint8Array([...WEBP, 1]), { github, redis });
  const content = loadSite();
  section(content, 'programs').items[0].image = used.path;
  const result = await publish({ content, baseCommit: base, images: [used, unused] }, deps);
  const paths = await github.getTreePaths((await github.getCommit(result.commit)).tree);
  assert.ok(paths.has(`public${used.path}`));
  assert.ok(!paths.has(`public${unused.path}`));
  assert.deepEqual(result.summary, ['Programas']);
});

test('una imagen que no está en el repositorio ni se subió es un error de su campo', async () => {
  const { deps, base } = setup();
  const content = loadSite();
  section(content, 'programs').items[0].image = UNKNOWN_UPLOAD;
  const index = sectionIndex(content, 'programs');
  await assert.rejects(publish({ content, baseCommit: base, images: [] }, deps), (error) =>
    error.status === 422 && error.details.errors[0].path === `sections.${index}.items.0.image`);
});

test('no acepta un blob que no pasó por la subida de imágenes', async () => {
  const { github, deps, base } = setup();
  const sha = await github.createBlob(WEBP);
  const content = loadSite();
  section(content, 'programs').items[0].image = UNKNOWN_UPLOAD;
  await assert.rejects(publish({ content, baseCommit: base, images: [{ path: UNKNOWN_UPLOAD, sha }] }, deps), { status: 422 });
});

test('el registro guarda solo las últimas 50 publicaciones', async () => {
  const { redis, deps, base } = setup();
  for (let index = 0; index < 50; index += 1) {
    await redis.command(['LPUSH', publishLog('main'), JSON.stringify({ commit: `viejo-${index}` })]);
  }
  const result = await publish({ content: edited(), baseCommit: base }, deps);
  const log = await listPublishes(redis, 'main');
  assert.equal(log.length, 50);
  assert.equal(log[0].commit, result.commit);
});

test('dos ramas no mezclan su historial', async () => {
  const { github, redis, deps, base } = setup();
  const result = await publish({ content: edited(), baseCommit: base }, deps);
  assert.equal((await listPublishes(redis, 'main'))[0].commit, result.commit);
  assert.deepEqual(await listPublishes(redis, 'preview'), []);
  assert.ok(redis.keys().includes('publishes:main'));
  assert.ok(!redis.keys().includes('publishes'));
});

test('si falla el registro en Redis, la publicación cuenta igual', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { deps, base } = setup();
  const redis = { command: deps.redis.command, pipeline: async () => { throw new RedisError('caído'); } };
  const result = await publish({ content: edited(), baseCommit: base }, { ...deps, redis });
  assert.equal(result.status, 'published');
});

test('changeSummary nombra ajustes, secciones cambiadas y orden', () => {
  const before = loadSite();
  const after = loadSite();
  after.settings.contact.phoneDisplay = '+57 300 000 0000';
  section(after, 'team').visible = false;
  const [method, team] = [sectionIndex(after, 'method'), sectionIndex(after, 'team')];
  [after.sections[method], after.sections[team]] = [after.sections[team], after.sections[method]];
  assert.deepEqual(changeSummary(before, after), ['Ajustes generales', 'Equipo', 'Orden de las secciones']);
  assert.deepEqual(changeSummary(before, loadSite()), []);
});
