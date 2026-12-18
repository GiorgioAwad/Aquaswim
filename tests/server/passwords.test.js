import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword, verifyPassword, rejectPassword, temporaryPassword, passwordProblem, PASSWORD_MIN, PASSWORD_MAX
} from '../../server/passwords.js';

test('hashPassword usa scrypt con sal aleatoria y el formato esperado', async () => {
  const first = await hashPassword('clave-segura-123');
  const second = await hashPassword('clave-segura-123');
  assert.match(first, /^scrypt\$16384\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  assert.notEqual(first, second);
  assert.equal(Buffer.from(first.split('$')[4], 'base64').length, 16);
  assert.equal(Buffer.from(first.split('$')[5], 'base64').length, 64);
});

test('verifyPassword acepta la clave correcta y rechaza las demás', async () => {
  const stored = await hashPassword('clave-segura-123');
  assert.equal(await verifyPassword('clave-segura-123', stored), true);
  assert.equal(await verifyPassword('clave-segura-124', stored), false);
  assert.equal(await verifyPassword('', stored), false);
});

test('verifyPassword normaliza Unicode: ñ compuesta y descompuesta son iguales', async () => {
  const stored = await hashPassword('contrase\u00f1a-larga');
  assert.equal(await verifyPassword('contrase\u006e\u0303a-larga', stored), true);
});

test('verifyPassword devuelve false si el valor guardado está mal formado', async () => {
  for (const bad of [null, '', 'texto', 'bcrypt$1$2$3$4$5', 'scrypt$16384$8$1$c2Fs$']) {
    assert.equal(await verifyPassword('clave-segura-123', bad), false, String(bad));
  }
  const stored = await hashPassword('clave-segura-123');
  const [, N, r, p, salt, hash] = stored.split('$');
  for (const bad of [
    ['scrypt', 'abc', r, p, salt, hash],
    ['scrypt', '1', r, p, salt, hash],
    ['scrypt', N, r, p, '', hash]
  ]) {
    const value = bad.join('$');
    assert.equal(await verifyPassword('clave-segura-123', value), false, value);
  }
});

test('rejectPassword siempre devuelve false', async () => {
  assert.equal(await rejectPassword('clave-segura-123'), false);
});

test('la contraseña temporal tiene 14 caracteres sin ambiguos y cumple las reglas', () => {
  const password = temporaryPassword();
  assert.equal(password.length, 14);
  assert.match(password, /^[a-km-zA-HJ-NP-Z2-9]+$/);
  assert.equal(passwordProblem(password), null);
  assert.notEqual(temporaryPassword(), password);
});

test('passwordProblem explica qué falta', () => {
  assert.equal(PASSWORD_MIN, 10);
  assert.equal(PASSWORD_MAX, 200);
  assert.match(passwordProblem('corta'), /al menos 10/);
  assert.match(passwordProblem('x'.repeat(201)), /como máximo 200/);
  assert.match(passwordProblem(undefined), /Escribe/);
  assert.equal(passwordProblem('x'.repeat(10)), null);
});
