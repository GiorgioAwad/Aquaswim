import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withSession } from '../../admin/src/lib/session.js';
import { ApiError } from '../../admin/src/lib/api.js';

const expired = () => new ApiError(401, 'Tu sesión venció. Vuelve a iniciar sesión.', { code: 'unauthenticated' });

test('repite la acción después de volver a entrar', async () => {
  let calls = 0;
  let logins = 0;
  const action = async () => {
    calls += 1;
    if (calls === 1) throw expired();
    return 'listo';
  };
  assert.equal(await withSession(action, async () => { logins += 1; }), 'listo');
  assert.equal(calls, 2);
  assert.equal(logins, 1);
});

test('otros errores no piden entrar', async () => {
  let logins = 0;
  const failure = new ApiError(403, 'Debes cambiar tu contraseña antes de continuar.', { code: 'mustChangePassword' });
  await assert.rejects(withSession(async () => { throw failure; }, async () => { logins += 1; }), failure);
  await assert.rejects(withSession(async () => { throw new ApiError(401, 'x', { code: 'invalidCredentials' }); }, async () => { logins += 1; }));
  assert.equal(logins, 0);
});

test('si la persona no vuelve a entrar, sale ese error', async () => {
  const cancelled = new ApiError(401, 'Inicia sesión para continuar.', { code: 'loginCancelled' });
  await assert.rejects(withSession(async () => { throw expired(); }, async () => { throw cancelled; }), cancelled);
});
