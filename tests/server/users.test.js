import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUserStore, normalizeUsername, publicUser, ROLES } from '../../server/users.js';
import { passwordProblem } from '../../server/passwords.js';
import { createFakeRedis } from '../fakes/redis.js';

const NOW = () => new Date('2026-12-18T15:00:00Z');
const setup = () => {
  const redis = createFakeRedis();
  return { redis, users: createUserStore(redis, { now: NOW }) };
};

test('crear un usuario devuelve una contraseña temporal y no expone el hash', async () => {
  const { redis, users } = setup();
  const { user, temporaryPassword } = await users.create({ username: ' Ana.Perez ', name: ' Ana Pérez ', role: 'editor' });
  assert.deepEqual(user, {
    username: 'ana.perez', name: 'Ana Pérez', role: 'editor', mustChangePassword: true, createdAt: '2026-12-18T15:00:00.000Z'
  });
  assert.equal(passwordProblem(temporaryPassword), null);
  const stored = JSON.parse(await redis.command(['GET', 'user:ana.perez']));
  assert.match(stored.passwordHash, /^scrypt\$/);
  assert.deepEqual(await redis.command(['SMEMBERS', 'users']), ['ana.perez']);
  assert.equal((await users.verify('ana.perez', temporaryPassword)).username, 'ana.perez');
});

test('rechaza usuarios repetidos y datos inválidos', async () => {
  const { users } = setup();
  await users.create({ username: 'ana', name: 'Ana', role: 'editor' });
  await assert.rejects(users.create({ username: 'ANA', name: 'Otra', role: 'editor' }), { status: 409 });
  const bad = [
    { username: 'a', name: 'A', role: 'editor' },
    { username: 'con espacio', name: 'A', role: 'editor' },
    { username: 'x'.repeat(33), name: 'A', role: 'editor' },
    { username: 'ana2', name: '  ', role: 'editor' },
    { username: 'ana3', name: 'x'.repeat(61), role: 'editor' },
    { username: 'ana4', name: 'Ana', role: 'root' },
    { username: 42, name: 'Ana', role: 'editor' }
  ];
  for (const data of bad) await assert.rejects(users.create(data), { status: 422 }, JSON.stringify(data));
});

test('verify devuelve el usuario con la clave correcta y null en otro caso', async () => {
  const { users } = setup();
  await users.create({ username: 'ana', name: 'Ana', role: 'editor' });
  await users.setPassword('ana', 'clave-segura-123');
  assert.equal((await users.verify('ANA', 'clave-segura-123')).username, 'ana');
  assert.equal(await users.verify('ana', 'otra-clave-123'), null);
  assert.equal(await users.verify('nadie', 'clave-segura-123'), null);
  assert.equal(await users.verify('no válido!', 'clave-segura-123'), null);
});

test('list ordena por usuario y no incluye hashes', async () => {
  const { users } = setup();
  await users.create({ username: 'luis', name: 'Luis', role: 'editor' });
  await users.create({ username: 'ana', name: 'Ana', role: 'admin' });
  const list = await users.list();
  assert.deepEqual(list.map((user) => user.username), ['ana', 'luis']);
  assert.ok(list.every((user) => !('passwordHash' in user)));
});

test('resetPassword cambia la clave y obliga a cambiarla', async () => {
  const { users } = setup();
  await users.create({ username: 'ana', name: 'Ana', role: 'editor' });
  await users.setPassword('ana', 'clave-segura-123');
  const temporary = await users.resetPassword('ana');
  assert.equal(await users.verify('ana', 'clave-segura-123'), null);
  const user = await users.verify('ana', temporary);
  assert.equal(user.mustChangePassword, true);
  await assert.rejects(users.resetPassword('nadie'), { status: 404 });
});

test('setPassword valida la clave y quita la obligación de cambiarla', async () => {
  const { users } = setup();
  await users.create({ username: 'ana', name: 'Ana', role: 'editor' });
  await assert.rejects(users.setPassword('ana', 'corta'), { status: 422 });
  await users.setPassword('ana', 'clave-segura-123');
  assert.equal((await users.get('ana')).mustChangePassword, false);
  await assert.rejects(users.setPassword('nadie', 'clave-segura-123'), { status: 404 });
});

test('remove borra el usuario y lo saca del conjunto', async () => {
  const { redis, users } = setup();
  await users.create({ username: 'ana', name: 'Ana', role: 'editor' });
  await users.remove('ana');
  assert.equal(await users.get('ana'), null);
  assert.deepEqual(await redis.command(['SMEMBERS', 'users']), []);
  await assert.rejects(users.remove('ana'), { status: 404 });
});

test('normalizeUsername, publicUser y ROLES', () => {
  assert.equal(normalizeUsername('  Ana '), 'ana');
  assert.equal(normalizeUsername(undefined), '');
  assert.deepEqual(ROLES, ['admin', 'editor']);
  assert.deepEqual(
    publicUser({ username: 'a', name: 'A', role: 'editor', mustChangePassword: false, createdAt: 'x', passwordHash: 'h' }),
    { username: 'a', name: 'A', role: 'editor', mustChangePassword: false, createdAt: 'x' }
  );
});
